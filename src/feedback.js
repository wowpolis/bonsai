import { GuidanceError, reason } from './model.js'

function paint(stream, code, text) {
  if (!stream.isTTY || process.env.TERM === 'dumb' || 'NO_COLOR' in process.env) return text
  return `\x1b[${code}m${text}\x1b[0m`
}

function color(rgb, indexed, basic) {
  const depth = process.stdout.getColorDepth?.() ?? 1
  return depth >= 24 ? `38;2;${rgb}` : depth >= 8 ? `38;5;${indexed}` : basic
}

const success = {
  title: 'Good to go.',
  accent: color('133;226;185', 121, '92'),
  detail: color('104;197;156', 78, '32')
}
const failure = { title: 'Oops, something went wrong.', accent: '91', detail: '31' }

const ink = (code) => (text) => paint(process.stdout, code, text)
export const mint = ink(success.accent)
export const gold = ink(color('232;184;77', 179, '93'))
export const magenta = ink(color('231;178;242', 225, '95'))
export const purple = ink(color('192;158;255', 141, '95'))
export const yellow = ink(color('246;221;149', 222, '93'))
export const blue = ink(color('165;209;255', 153, '94'))
export const white = ink('97')
export const dim = ink('2')
export const bold = ink('1')
export const italic = ink('3')

export function rule(stream = process.stdout) {
  const width = Math.max(1, Math.min(48, (stream.columns || 80) - 2))
  return '─'.repeat(width)
}

export function cancelled(error) {
  return ['ExitPromptError', 'AbortPromptError'].includes(error?.name)
}

function clean(text) {
  return text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
}

function panel(stream, { title, accent, detail }, message, hints) {
  const strong = (text) => paint(stream, `1;${accent}`, text)
  const lines = [strong(title)]
  for (const line of clean(message).split('\n'))
    lines.push(paint(stream, `3;${detail}`, line.trim()))
  if (hints.length) lines.push(paint(stream, `2;${detail}`, rule(stream)))
  for (const hint of hints) {
    const [command, ...args] = clean(hint).replaceAll('\n', ' ').split(' ')
    const suffix = args.length ? ' ' + paint(stream, detail, args.join(' ')) : ''
    lines.push(`${strong('(?)')} ${strong(command)}${suffix}`)
  }
  return lines.join('\n')
}

export function formatError(error, stream = process.stderr) {
  const hints = error instanceof GuidanceError ? error.hints : ['bonsai help']
  return panel(stream, failure, reason(error), hints)
}

export function done(message, ...hints) {
  console.log(message ? panel(process.stdout, success, message, hints) : mint('✓ Done'))
}
