import confirm from '@inquirer/confirm'
import input from '@inquirer/input'
import select from '@inquirer/select'
import search from '@inquirer/search'
import { client } from './rpc.js'
import { parse, projectName } from './commands.js'
import { message } from './changes.js'
import { reason } from './model.js'
import pkg from '../package.json' with { type: 'json' }

export const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY)
const color = process.stdout.isTTY && process.env.TERM !== 'dumb' && !('NO_COLOR' in process.env)
const paint = (code, text) => (color ? `\x1b[${code}m${text}\x1b[0m` : text)
const mint = (text) => paint('38;2;133;226;185', text)
const gold = (text) => paint('38;2;232;184;77', text)
const dim = (text) => paint('2', text)
export const done = (text) => console.log(`${mint('✓')}  ${text}`)
export const title = `${mint('Bonsai')}  ${dim(pkg.version)}`

export function help(about = false) {
  console.log(`\n  ${title}\n  We build stuff.\n`)
  if (about) return
  console.log(`  ${mint('Projects')}
    bonsai project <folder>
    bonsai update <folder> [--keep-log | --replace-log]
    bonsai delete <project> [--yes]

  ${mint('Changelog')}
    bonsai log [warn | info] <project>
    bonsai post warn   <project> "message"
    bonsai post info   <project> "message"
    bonsai post edit   <project:number> "message"
    bonsai post become <project:number> --warn | -w | --info | -i
    bonsai post delete <project:number> [--yes]

    Select a post with CoolLib:3, CoolLib:first or CoolLib:last.
    Example   bonsai post become CoolLib:last -w
    Updates retain Bonsai posts when change.json is unchanged.
    Use --keep-log for the published log or --replace-log for the folder.

  ${mint('Folder')}
    sprite.png   change.json   resume.txt   github.txt
    pindex.txt   foo.py        bar.py       baz.py

    864 × 1156 PNG   ·   UTF-8 text   ·   Empty log []
    change.json   [{"info":"Released"},{"warn":"Update required"}]

  ${mint('Environment')}
    SUPABASE_URL   SUPABASE_SECRET_KEY

  ${dim('bonsai   ·   bonsai help   ·   bonsai about')}\n`)
}

export function printLog(current, filter) {
  const rows = current.changes.filter((x) => !filter || x.kind === filter)
  if (!rows.length) {
    console.log(filter ? `No ${filter} posts.` : 'No posts yet.')
    return
  }
  for (const entry of rows) {
    const row = `#${entry.number} ${JSON.stringify(entry.message)}`
    console.log(entry.kind === 'warn' ? gold(row) : row)
  }
}

const theme = {
  prefix: { idle: mint('›'), done: mint('✓') },
  style: { answer: mint, highlight: mint, help: dim }
}

function validate(fn) {
  return (value) => {
    try {
      fn(value)
      return true
    } catch (error) {
      return reason(error)
    }
  }
}

export function connect() {
  const url = process.env.SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SECRET_KEY?.trim()
  if (!url || !key) {
    const missing = [!url && 'SUPABASE_URL', !key && 'SUPABASE_SECRET_KEY'].filter(Boolean)
    throw new Error(`Set ${missing.join(' and ')} in this terminal before running this command.`)
  }
  return client(url, key)
}


export async function approved(current, origin, entry) {
  if (!interactive) throw new Error('Deletion needs interactive confirmation or --yes.')
  if (entry) console.log(`  ${JSON.stringify(entry.message)}`)
  const target = entry
    ? `post #${entry.number} from ${current.name}`
    : `${current.name}, its files and ${current.total} post${current.total === 1 ? '' : 's'}`
  return confirm({ message: `Delete ${target} on ${origin}?`, default: false, theme })
}

const choose = (label, options) =>
  select({
    message: label,
    choices: options.map(([value, name]) => ({ name, value })),
    loop: false,
    pageSize: Math.max(3, Math.min(10, (process.stdout.rows || 20) - 5)),
    theme
  })

export function resolveLog() {
  return choose('Both changelogs changed', [
    ['cancel', 'Cancel update'],
    ['keep', 'Keep published posts'],
    ['replace', 'Replace published posts with change.json']
  ])
}

const kinds = [
  ['info', 'Information'],
  ['warn', 'Warning']
]
const body = (previous) =>
  input({
    message: 'Message',
    required: true,
    theme,
    validate: validate(message),
    ...(previous && !/[\r\n\t]/.test(previous) ? { default: previous, prefill: 'editable' } : {})
  })

export async function menu() {
  const action = await choose('Choose an action', [
    ['project', 'Publish project'],
    ['update', 'Update project'],
    ['log', 'View changelog'],
    ['add', 'Add post'],
    ['edit', 'Edit post'],
    ['become', 'Change post type'],
    ['remove', 'Delete post'],
    ['delete', 'Delete project'],
    ['help', 'Help'],
    ['quit', 'Exit']
  ])
  if (action === 'quit' || action === 'help') return { cmd: action }
  if (action === 'project' || action === 'update') {
    const folder = await input({ message: 'Project folder', required: true, theme })
    return parse([action, folder.trim().replace(/^(["'])(.*)\1$/, '$2')])
  }
  const name = await input({
    message: 'Project name',
    required: true,
    theme,
    validate: validate(projectName)
  })
  if (action === 'delete') return parse(['delete', name])
  if (action === 'log') {
    const filter = await choose('Show', [['all', 'All posts'], ...kinds])
    return parse(filter === 'all' ? ['log', name] : ['log', filter, name])
  }
  if (action === 'add') return parse(['post', await choose('Post type', kinds), name, await body()])
  return { cmd: 'pick', name, action }
}

export async function pickPost(log, action) {
  if (!log.total) throw new Error('This changelog is empty.')
  const width = Math.max(16, (process.stdout.columns || 80) - 22)
  const entry = await search({
    message: 'Find by number or message',
    theme,
    pageSize: 7,
    source(term) {
      const q = term?.trim().toLowerCase() ?? ''
      const found =
        q === 'first'
          ? log.changes.slice(0, 1)
          : q === 'last'
            ? log.changes.slice(-1)
            : /^#?\d+$/.test(q)
              ? log.changes.filter((e) => e.number === Number(q.replace('#', '')))
              : log.changes.filter((e) => e.message.toLowerCase().includes(q))
      return [
        ...found.map((value) => {
          const text = value.message.replace(/\s+/gu, ' ')
          const preview = text.length > width ? text.slice(0, width - 1).toWellFormed() + '…' : text
          const tag = value.kind === 'warn' ? gold('warn') : dim('info')
          return { value, name: `#${value.number}  ${tag}  ${preview}`, short: `#${value.number}` }
        }),
        { value: null, name: 'Back' }
      ]
    }
  })
  if (!entry) return { cmd: 'menu' }
  const target = `${log.name}:${entry.number}`
  if (action === 'remove') return parse(['post', 'delete', target])
  if (action === 'become')
    return parse(['post', 'become', target, '--' + (await choose('Post type', kinds))])
  return parse(['post', 'edit', target, await body(entry.message)])
}
