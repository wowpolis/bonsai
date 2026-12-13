import confirm from '@inquirer/confirm'
import input from '@inquirer/input'
import select from '@inquirer/select'
import search from '@inquirer/search'
import { client } from './rpc.js'
import { parse, projectName } from './commands.js'
import { message } from './changes.js'
import { dim, gold, mint } from './feedback.js'
import { GuidanceError, projectArgument, reason } from './model.js'

export const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY)
export const done = (text) => console.log(`${mint('✓ Done')}  ${text}`)

export function printLog(current, filter) {
  const rows = current.changes.filter((x) => !filter || x.kind === filter)
  if (!rows.length) {
    console.log(filter === 'warn' ? 'No warnings.' : filter ? 'No info posts.' : 'No posts yet.')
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

export function missingSettings() {
  return ['URL', 'KEY'].filter((name) => !process.env[name]?.trim())
}

export function connect() {
  const missing = missingSettings()
  if (missing.length)
    throw new GuidanceError(
      `Set ${missing.join(' and ')} in this terminal to connect to Supabase.`,
      'bonsai help'
    )
  return client(process.env.URL.trim(), process.env.KEY.trim())
}

export function confirmationRequired(name) {
  return new GuidanceError(
    'Deletion needs confirmation. Run in a terminal or use --yes or -y to skip the prompt.',
    `bonsai log ${projectArgument(name)}`
  )
}

export async function approved(current, origin, entry) {
  if (!interactive) throw confirmationRequired(current.name)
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
    ['doctor', 'Check connection'],
    ['help', 'Help'],
    ['version', 'Version'],
    ['quit', 'Exit']
  ])
  if (['quit', 'help', 'version', 'doctor'].includes(action)) return { cmd: action }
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
    return parse(filter === 'all' ? ['log', name] : ['log', name, `--${filter}`])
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
          const short = `#${value.number}`
          const row = `${short}  ${preview}`
          return { value, name: value.kind === 'warn' ? gold(row) : row, short }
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
