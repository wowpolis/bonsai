import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { json } from 'node:stream/consumers'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import sharp from 'sharp'
import { parse } from '../src/commands.js'
import { formatError } from '../src/feedback.js'

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url))
const run = promisify(execFile)
const key = 'sb_secret_test_only'

function bonsai(args, settings = {}) {
  const env = { ...process.env, URL: '', KEY: '', NO_COLOR: '1', ...settings }
  return run(process.execPath, [cli, ...args], { env, timeout: 10000 })
}

async function database(t, reply) {
  const calls = []
  const server = createServer(async (req, res) => {
    const body = await json(req)
    calls.push({ path: req.url, body, key: req.headers.apikey, method: req.method })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(reply(body)))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const settings = { URL: `http://127.0.0.1:${server.address().port}`, KEY: key }
  return { calls, invoke: (...args) => bonsai(args, settings) }
}

const current = { name: 'Cool', revision: randomUUID(), total: 2 }
const snippets = { 'foo.py': 'print(1)', 'bar.py': 'print(2)', 'baz.py': 'print(3)' }

async function project(t) {
  const root = await mkdtemp(join(tmpdir(), 'bonsai-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const folder = join(root, 'Cool')
  await mkdir(folder)
  const files = {
    ...snippets,
    'github.txt': 'https://github.com/Wowpolis/Cool',
    'pindex.txt': 'https://pypi.org/project/wowland-cool/',
    'change.json': '[]',
    'resume.txt': 'Read CSV files.',
    'sprite.png': await sharp({
      create: { width: 864, height: 1156, channels: 4, background: '#008866' }
    })
      .png()
      .toBuffer()
  }
  await Promise.all(
    Object.entries(files).map(([name, data]) => writeFile(join(folder, name), data))
  )
  return folder
}

test('version aliases work offline and print only the installed version and name', async () => {
  for (const flag of ['version', '--version', '-v']) {
    const result = await bonsai([flag])
    assert.equal(result.stdout.trim(), 'Bonsai 1.0.0')
    assert.equal(result.stderr, '')
  }
})

test('help covers both update options and confirmation shortcuts', async () => {
  const { stdout } = await bonsai(['help'])
  assert.match(stdout, /--keep \| --lack/)
  assert.equal(stdout.match(/--yes \| -y/g)?.length, 2)
  assert.match(stdout, /bonsai version/)
})

test('retired commands, conflicting modes and misplaced flags fail closed', () => {
  for (const args of [
    ['about'],
    ['update', 'Cool', '--keep-log'],
    ['update', 'Cool', '--replace-log'],
    ['update', 'Cool', '--keep', '--lack'],
    ['project', 'Cool', '--lack'],
    ['delete', 'Cool', '-y', '--yes'],
    ['post', 'delete', 'Cool:1', '-Y']
  ])
    assert.throws(() => parse(args))
})

test('configuration errors stay on stderr and never print the secret', async () => {
  await assert.rejects(bonsai(['log', 'Cool'], { KEY: key }), (error) => {
    assert.equal(error.code, 1)
    assert.equal(error.stdout, '')
    assert.match(error.stderr, /Set URL .*\n─+\nTry this[\s\S]*bonsai help/)
    assert.ok(!error.stderr.includes(key))
    assert.ok(!error.stderr.includes('\x1b'))
    return true
  })
})

test('untrusted error text cannot inject terminal escapes', () => {
  const output = formatError(new Error('\x1b[2Jbad\r\u202e'), { isTTY: false })
  assert.doesNotMatch(output, /[\x1b\r\u202e]/)
})

test('both delete commands require confirmation without a flag', async () => {
  for (const args of [
    ['delete', 'Cool'],
    ['post', 'delete', 'Cool:1']
  ]) {
    await assert.rejects(bonsai(args), { code: 1, stderr: /confirmation.*--yes or -y/ })
  }
})

test('both confirmation flags preserve project and post deletion requests', async (t) => {
  const { calls, invoke } = await database(t, (body) => {
    if (!body.next_id) return current
    if (body.operation === 'delete') return { status: 'deleted' }
    return { status: 'saved', number: 2, revision: body.next_id }
  })
  for (const flag of ['-y', '--yes']) {
    await invoke('delete', 'Cool', flag)
    const deletion = calls.at(-1)
    assert.equal(deletion.path, '/rest/v1/rpc/bonsai_publish')
    assert.equal(deletion.body.operation, 'delete')
    assert.equal(deletion.body.expected, current.revision)
    assert.equal(deletion.body.payload, null)
    await invoke('post', 'delete', 'Cool:last', flag)
    const post = calls.at(-1)
    assert.equal(post.path, '/rest/v1/rpc/bonsai_post')
    assert.equal(post.body.action, 'delete')
    assert.equal(post.body.expected, current.revision)
    assert.equal(post.body.entry_no, 2)
  }
  assert.equal(calls.length, 8)
})

test('warning filters preserve post numbers without adding labels', async (t) => {
  const { calls, invoke } = await database(t, () => ({
    ...current,
    changes: [
      { number: 1, kind: 'info', message: 'Released.' },
      { number: 2, kind: 'warn', message: 'Back up first.' }
    ]
  }))
  const { stdout } = await invoke('log', 'warn', 'Cool')
  assert.equal(stdout.trim(), '#2 "Back up first."')
  assert.deepEqual(calls, [
    {
      path: '/rest/v1/rpc/bonsai_read',
      body: { project_name: 'Cool', include_log: true },
      method: 'POST',
      key
    }
  ])
})

test('real folder imports preserve the existing RPC modes and snippet keys', async (t) => {
  const folder = await project(t)
  const { calls, invoke } = await database(t, (body) =>
    body.next_id ? { status: 'published', revision: body.next_id, kept: false } : current
  )
  for (const [mode, flags] of [
    ['auto', []],
    ['keep', ['--keep']],
    ['replace', ['--lack']]
  ]) {
    const { stdout } = await invoke('update', folder, ...flags)
    assert.match(stdout, /Cool updated/)
    const { path, body } = calls.at(-1)
    assert.equal(path, '/rest/v1/rpc/bonsai_publish')
    assert.equal(body.operation, 'update')
    assert.equal(body.log_mode, mode)
    assert.equal(body.expected, current.revision)
    assert.deepEqual(body.payload.snippets, snippets)
    assert.deepEqual(body.payload.changes, [])
    assert.ok(body.payload.sprite && body.payload.thumb)
  }
  assert.equal(calls.length, 6)
})

test('a stale post edit stops after one write and suggests reviewing the log', async (t) => {
  const { calls, invoke } = await database(t, (body) =>
    body.next_id ? { status: 'conflict' } : current
  )
  await assert.rejects(invoke('post', 'edit', 'Cool:1', 'A fix.'), {
    code: 1,
    stderr: /bonsai log Cool/
  })
  assert.equal(calls.length, 2)
})

test('diverging logs stop unattended updates and explain both choices', async (t) => {
  const folder = await project(t)
  const { calls, invoke } = await database(t, (body) =>
    body.next_id ? { status: 'diverged' } : current
  )
  await assert.rejects(invoke('update', folder), {
    code: 1,
    stderr: /bonsai log Cool[\s\S]*bonsai update <folder> --keep[\s\S]*--lack/
  })
  assert.equal(calls.length, 2)
})
