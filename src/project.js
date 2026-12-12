import { constants } from 'node:fs'
import { lstat, open } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseChanges } from './changes.js'
import { reason, record } from './model.js'

const files = {
  'sprite.png': 16384,
  'change.json': 1024,
  'resume.txt': 80,
  'github.txt': 2,
  'pindex.txt': 2,
  'foo.py': 128,
  'bar.py': 128,
  'baz.py': 128
}

export function repository(text) {
  const match =
    /^https:\/\/github\.com\/([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/([a-z0-9_.-]{1,104})\/?$/i.exec(
      text.trim()
    )
  const name = match?.[2]?.replace(/\.git$/i, '')
  if (
    !name ||
    name === '.' ||
    name === '..' ||
    name.length > 100 ||
    !match?.[1] ||
    match[1].includes('--')
  )
    throw new Error('Expected https://github.com/owner/repository')
  return `${match[1]}/${name}`
}

export function packageName(text) {
  const match =
    /^https:\/\/pypi\.org\/project\/([a-z0-9](?:[a-z0-9._-]{0,198}[a-z0-9])?)\/?$/i.exec(
      text.trim()
    )
  if (!match?.[1]) throw new Error('Expected https://pypi.org/project/package-name/')
  return match[1]
}

function sameFile(a, b) {
  return (
    a.dev === b.dev &&
    a.ino === b.ino &&
    a.size === b.size &&
    a.mtimeNs === b.mtimeNs &&
    a.ctimeNs === b.ctimeNs
  )
}

async function bytes(path, limit, before) {
  if (!before.isFile()) throw new Error('Expected a regular file without a symlink.')
  if (!before.size) throw new Error('File is empty.')
  if (before.size > BigInt(limit * 1024)) throw new Error(`Maximum size is ${limit} KiB.`)
  const handle = await open(
    path,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)
  )
  try {
    const stat = await handle.stat({ bigint: true })
    if (!stat.isFile() || !sameFile(before, stat))
      throw new Error('File changed during import. Try again.')
    const size = Number(stat.size)
    const buffer = Buffer.alloc(size + 1)
    let offset = 0
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset)
      if (!bytesRead) break
      offset += bytesRead
    }
    if (offset !== size || !sameFile(stat, await handle.stat({ bigint: true })))
      throw new Error('File changed during import. Try again.')
    return buffer.subarray(0, offset)
  } finally {
    await handle.close()
  }
}

function text(content) {
  const value = new TextDecoder('utf-8', { fatal: true }).decode(content)
  if (
    !value.trim() ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value)
  )
    throw new Error('Expected non-empty UTF-8 text without control codes.')
  return value
}

async function image(content) {
  const { sprite } = await import('./image.js').catch(() => {
    throw new Error(
      'PNG processor unavailable. Run npm ci --include=optional in the Bonsai directory.'
    )
  })
  return sprite(content)
}

function summary(content) {
  const value = text(content).trim()
  if ([...value].length > 20000) throw new Error('Maximum length is 20,000 characters.')
  return value
}

export async function readProject(path) {
  const folder = resolve(path)
  const root = await lstat(folder, { bigint: true }).catch((error) => {
    throw new Error(
      record(error) && error.code === 'ENOENT'
        ? 'Project folder does not exist.'
        : 'Cannot access the project folder.'
    )
  })
  if (!root.isDirectory()) throw new Error('Provide a project directory without a symlink.')
  const errors = new Map()
  const snapshots = new Map([[folder, root]])
  async function load(file, decode) {
    try {
      const path = join(folder, file)
      const before = await lstat(path, { bigint: true })
      snapshots.set(path, before)
      return await decode(await bytes(path, files[file], before))
    } catch (error) {
      const code = record(error) ? error.code : null
      const why =
        code === 'ENOENT'
          ? 'File missing.'
          : code === 'EACCES' || code === 'EPERM'
            ? 'Permission denied.'
            : code === 'ERR_ENCODING_INVALID_ENCODED_DATA'
              ? 'Save as UTF-8 text.'
              : reason(error)
      errors.set(file, why)
      return undefined
    }
  }
  const [images, changes, resume, repo, pkg, foo, bar, baz] = await Promise.all([
    load('sprite.png', image),
    load('change.json', (data) => parseChanges(text(data))),
    load('resume.txt', summary),
    load('github.txt', (data) => repository(text(data))),
    load('pindex.txt', (data) => packageName(text(data))),
    load('foo.py', text),
    load('bar.py', text),
    load('baz.py', text)
  ])
  if (!images || !changes || !resume || !repo || !pkg || !foo || !bar || !baz) {
    const names = Object.keys(files)
    throw new Error(
      names
        .filter((f) => errors.has(f))
        .map((f) => `${f} — ${errors.get(f)}`)
        .join('\n  ')
    )
  }
  await Promise.all(
    [...snapshots].map(async ([path, before]) => {
      const current = await lstat(path, { bigint: true }).catch(() => null)
      if (!current || !sameFile(before, current))
        throw new Error('Project changed during import. Save your files and retry.')
    })
  )
  return {
    ...images,
    changes,
    summary: resume,
    repo,
    package: pkg,
    snippets: { 'foo.py': foo, 'bar.py': bar, 'baz.py': baz }
  }
}
