import { basename, resolve } from 'node:path'
import { message } from './changes.js'
import { GuidanceError } from './model.js'

const confirmations = new Set(['--yes', '-y'])

const modifiers = new Map([
  ['--warn', 'warn'],
  ['-w', 'warn'],
  ['--info', 'info'],
  ['-i', 'info']
])

export function projectName(value) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._ -]{0,79}$/.test(value) || /[. ]$/.test(value))
    throw new Error(
      'Use 1–80 letters, numbers, spaces, dots, underscores or hyphens. Start with a letter or digit and end without a dot or space.'
    )
  return value
}

export function selector(arg) {
  const match = /^([^:]+):(first|last|[1-9]\d*)$/.exec(arg)
  if (!match?.[1] || !match[2])
    throw new Error('Select a post with Project:1, Project:first or Project:last.')
  if (Number(match[2]) > 10000) throw new Error('Post numbers range from 1 to 10,000.')
  return { name: projectName(match[1]), selector: match[2] }
}

export function position(selector, total) {
  if (!total) throw new Error('This changelog is empty.')
  const n = selector === 'first' ? 1 : selector === 'last' ? total : Number(selector)
  if (!Number.isSafeInteger(n) || n < 1 || n > total)
    throw new Error(`Select a post from 1 to ${total}.`)
  return n
}

function invalid(usage) {
  throw new GuidanceError('Check the arguments and options for this command.', `bonsai ${usage}`)
}

export function parse(args) {
  const [cmd = '', a = '', b = '', c = ''] = args
  const size = args.length
  if (!size) return { cmd: 'menu' }
  if (['help', '-h', '--help'].includes(cmd) && size === 1) return { cmd: 'help' }
  if (['version', '--version', '-v'].includes(cmd) && size === 1) return { cmd: 'version' }
  if (cmd === 'welcome' || cmd === 'doctor') {
    if (size !== 1) throw new GuidanceError(`Run bonsai ${cmd} on its own.`, `bonsai ${cmd}`)
    return { cmd }
  }
  if (cmd === 'project' || cmd === 'update') {
    const mode = b === '--keep' ? 'keep' : b === '--lack' ? 'replace' : 'auto'
    if (
      !a.trim() ||
      a.startsWith('-') ||
      a.includes('\0') ||
      (size !== 2 && !(cmd === 'update' && size === 3 && mode !== 'auto'))
    )
      throw new GuidanceError(
        cmd === 'project'
          ? 'Choose one folder to publish.'
          : 'Choose one folder and at most one of --keep or --lack.',
        `bonsai ${cmd} <folder>`
      )
    const folder = resolve(a)
    return { cmd, name: projectName(basename(folder)), folder, mode }
  }
  if (cmd === 'delete') {
    if (size !== 2 && !(size === 3 && confirmations.has(b))) invalid('delete <project>')
    return { cmd, name: projectName(a), yes: confirmations.has(b) }
  }
  if (cmd === 'log') {
    const kind = modifiers.get(b)
    if (!a || a.startsWith('-') || (size !== 2 && !(size === 3 && kind)))
      throw new GuidanceError(
        'Put one filter after the project name, or leave it off for all posts.',
        'bonsai log Cool',
        'bonsai log Cool --warn',
        'bonsai log Cool --info'
      )
    return { cmd, name: projectName(a), kind }
  }
  if (cmd === 'post') {
    if (a === 'warn' || a === 'info') {
      if (size !== 4) invalid('post <warn | info> <project> "message"')
      return { cmd, action: 'add', kind: a, name: projectName(b), text: message(c) }
    }
    if (a === 'edit') {
      if (size !== 4) invalid('post edit <project:number> "message"')
      return { cmd, action: a, ...selector(b), text: message(c) }
    }
    if (a === 'become') {
      const kind = modifiers.get(c)
      if (size !== 4 || !kind) invalid('post become <project:number> --warn | -w | --info | -i')
      return { cmd, action: a, ...selector(b), kind }
    }
    if (a === 'delete') {
      if (size !== 3 && !(size === 4 && confirmations.has(c)))
        invalid('post delete <project:number>')
      return { cmd, action: a, ...selector(b), yes: confirmations.has(c) }
    }
    invalid('post <warn | info | edit | become | delete> …')
  }
  throw new Error('Unknown command or extra argument.')
}
