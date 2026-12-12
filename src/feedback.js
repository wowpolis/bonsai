import { GuidanceError, reason } from './model.js'

function paint(stream, code, text) {
  if (!stream.isTTY || process.env.TERM === 'dumb' || 'NO_COLOR' in process.env) return text
  return `\x1b[${code}m${text}\x1b[0m`
}

const trueColor = process.stdout.hasColors?.(1 << 24)
export const mint = (text) => paint(process.stdout, trueColor ? '38;2;133;226;185' : '92', text)
export const gold = (text) => paint(process.stdout, trueColor ? '38;2;232;184;77' : '93', text)
export const dim = (text) => paint(process.stdout, '2', text)

export function cancelled(error) {
  return ['ExitPromptError', 'AbortPromptError'].includes(error?.name)
}

export function formatError(error, stream = process.stderr) {
  const clean = (text) =>
    text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
  const width = Math.max(12, Math.min(48, (stream.columns || 80) - 2))
  const lines = [
    paint(stream, '1;91', 'Oops, something went wrong.'),
    ...clean(reason(error))
      .split('\n')
      .map((line) => paint(stream, '31', line.trim())),
    paint(stream, '2', '─'.repeat(width)),
    'Try this'
  ]
  const hints = error instanceof GuidanceError ? error.hints : ['bonsai help']
  for (const hint of hints) lines.push('  ' + clean(hint))
  return lines.join('\n')
}
