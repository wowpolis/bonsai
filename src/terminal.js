import confirm from '@inquirer/confirm'
import input from '@inquirer/input'
import select from '@inquirer/select'
import search from '@inquirer/search'
import { client } from './rpc.js'
import { parse, projectName } from './commands.js'
import { message } from './changes.js'
import { dim, gold, mint } from './feedback.js'
import { GuidanceError, projectArgument, reason } from './model.js'
import pkg from '../package.json' with { type: 'json' }

export const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY)
export const done = (text) => console.log(`${mint('✓ Done')}  ${text}`)
export const title = `${mint('Bonsai')} ${dim(pkg.version)}`

export function help(versionOnly = false) {
  if (versionOnly) return console.log(title)
  console.log(`
  ${title}
  Run bonsai to open the menu.

  ${mint('Projects')}
    bonsai project <folder>
    bonsai update <folder> [--keep | --lack]
    bonsai delete <project> [--yes | -y]

    --keep   Keep the published posts.
    --lack   Replace them with change.json. An empty list clears the log.

  ${mint('Changelog')}
    bonsai log [warn | info] <project>
    bonsai post info <project> "message"
    bonsai post warn <project> "message"
    bonsai post edit <project:number> "message"
    bonsai post become <project:number> --warn | -w | --info | -i
    bonsai post delete <project:number> [--yes | -y]

    Use Cool:3, Cool:first or Cool:last. Filtering keeps post numbers.
    Both delete commands ask first. --yes or -y skips confirmation.

  ${mint('Try it')}
    bonsai project Cool
    bonsai post info Cool "Version 1.0 is here."
    bonsai post warn Cool "Back up before upgrading."
    bonsai log warn Cool

  ${mint('Project folder')}
    sprite.png   change.json   resume.txt   github.txt
    pindex.txt   foo.py        bar.py       baz.py

    864 × 1156 PNG   ·   UTF-8 text   ·   Empty log []

  ${mint('Environment')}
    URL   Supabase project URL
    KEY   Supabase secret key or legacy service_role key

  ${dim('bonsai help (-h, --help)   ·   bonsai version (-v, --version)')}\n`)
}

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
      ...missing.map((name) =>
        name === 'URL' ? 'URL  Your Supabase project URL' : 'KEY  Your Supabase secret key'
      ),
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
    ['help', 'Help'],
    ['version', 'Version'],
    ['quit', 'Exit']
  ])
  if (['quit', 'help', 'version'].includes(action)) return { cmd: action }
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
