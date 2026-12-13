import { GuidanceError, reason } from './model.js'

function paint(stream, code, text) {
  if (!stream.isTTY || process.env.TERM === 'dumb' || 'NO_COLOR' in process.env) return text
  return `\x1b[${code}m${text}\x1b[0m`
}

function color(rgb, indexed, basic) {
  const depth = process.stdout.getColorDepth?.() ?? 1
  const code = depth >= 24 ? `38;2;${rgb}` : depth >= 8 ? `38;5;${indexed}` : basic
  return (text) => paint(process.stdout, code, text)
}

export const mint = color('133;226;185', 121, '92')
export const gold = color('232;184;77', 179, '93')
export const magenta = color('231;178;242', 225, '95')
export const purple = color('192;158;255', 141, '95')
export const yellow = color('246;221;149', 222, '93')
export const blue = color('165;209;255', 153, '94')
export const white = (text) => paint(process.stdout, '97', text)
export const dim = (text) => paint(process.stdout, '2', text)
export const bold = (text) => paint(process.stdout, '1', text)
export const italic = (text) => paint(process.stdout, '3', text)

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

export function formatError(error, stream = process.stderr) {
  const strong = (value) => paint(stream, '1;91', value)
  const red = (value) => paint(stream, '31', value)
  const lines = [
    strong('Oops, something went wrong.'),
    ...clean(reason(error))
      .split('\n')
      .map((line) => paint(stream, '3;31', line.trim())),
    paint(stream, '2;31', rule(stream))
  ]
  const hints = error instanceof GuidanceError ? error.hints : ['bonsai help']
  for (const hint of hints) {
    const [command, ...args] = clean(hint).replaceAll('\n', ' ').split(' ')
    lines.push(`${strong('(?)')} ${strong(command)} ${red(args.join(' '))}`)
  }
  return lines.join('\n')
}
