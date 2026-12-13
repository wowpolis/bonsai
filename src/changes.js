import { reason } from './model.js'

export function message(text) {
  const value = text.trim()
  if (
    !value ||
    !value.isWellFormed() ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(
      value
    ) ||
    value.length > 4000 ||
    [...value].length > 2000
  ) {
    throw new Error('Use 1–2,000 characters without control codes.')
  }
  return value
}

export function parseChanges(text) {
  let cursor = 0
  const entries = []
  function fail(reason) {
    const line = text.slice(0, cursor).split(/\r\n?|\n/).length
    throw new Error(`Line ${line}: ${reason}`)
  }
  function peek() {
    while (cursor < text.length && /[\t\n\r ]/.test(text.charAt(cursor))) cursor++
    return text[cursor]
  }
  function take(symbol) {
    if (peek() !== symbol) fail(`expected ${symbol}`)
    cursor++
  }
  function string() {
    take('"')
    const start = cursor - 1
    while (cursor < text.length) {
      const char = text[cursor++]
      if (char === '\\') cursor++
      else if (char === '"') {
        try {
          return JSON.parse(text.slice(start, cursor))
        } catch {
          fail('invalid JSON string or escape')
        }
      }
    }
    fail('unterminated string')
  }
  function object() {
    take('{')
    while (peek() !== '}') {
      const kind = string()
      if (kind !== 'info' && kind !== 'warn') fail('use "info" or "warn"')
      take(':')
      const body = string()
      try {
        entries.push({ kind, message: message(body) })
      } catch (error) {
        fail(reason(error))
      }
      if (entries.length > 10000) fail('maximum 10,000 entries')
      if (peek() !== '}') {
        take(',')
        if (peek() === '}') fail('remove the trailing comma')
      }
    }
    take('}')
  }
  if (peek() === '[') {
    take('[')
    while (peek() !== ']') {
      const before = entries.length
      object()
      if (before === entries.length) fail('empty changelog entry')
      if (peek() !== ']') {
        take(',')
        if (peek() === ']') fail('remove the trailing comma')
      }
    }
    take(']')
  } else object()
  if (peek() !== undefined) fail('unexpected trailing content')
  return entries
}
