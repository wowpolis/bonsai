import { randomUUID } from 'node:crypto'
import { message } from './changes.js'
import { GuidanceError, projectArgument, record } from './model.js'

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/

export class ConnectionError extends Error {}

export function originOf(value) {
  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw new Error('Provide the Supabase project URL.')
  }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    !/^https?:\/\/[^/\\?#\s@]+\/?$/i.test(value.trim())
  )
    throw new Error('Use the HTTPS project origin without credentials, a path or a query.')
  return url.origin
}

function headersFor(key) {
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' })
  if (!key || !/^[\w.-]+$/.test(key) || key.length > 8192)
    throw new Error('Invalid API key format.')
  if (/^eyJ/.test(key)) {
    const parts = key.split('.')
    if (parts.length !== 3 || !parts[1] || !parts[2]) throw new Error('Invalid Supabase JWT.')
    let data
    try {
      data = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    } catch {
      throw new Error('Invalid Supabase JWT.')
    }
    if (!record(data) || data.role !== 'service_role')
      throw new Error('Bonsai requires a service_role JWT or a secret key.')
    if (typeof data.exp === 'number' && data.exp <= Date.now() / 1000)
      throw new Error('This Supabase service key has expired.')
    headers.set('Authorization', `Bearer ${key}`)
  } else if (!/^sb_secret_[\w.-]+$/.test(key)) {
    throw new Error('Bonsai requires a secret or service_role key.')
  }
  headers.set('apikey', key)
  return headers
}

function validEntry(value, index) {
  if (
    !record(value) ||
    value.number !== index + 1 ||
    (value.kind !== 'info' && value.kind !== 'warn') ||
    typeof value.message !== 'string'
  )
    return false
  try {
    return value.message === message(value.message)
  } catch {
    return false
  }
}

function lookup(value, name, log) {
  if (value === null) return null
  if (
    !record(value) ||
    typeof value.revision !== 'string' ||
    !uuid.test(value.revision) ||
    typeof value.name !== 'string' ||
    value.name.toLowerCase() !== name.toLowerCase() ||
    typeof value.total !== 'number' ||
    !Number.isInteger(value.total) ||
    value.total < 0 ||
    value.total > 10000
  )
    throw new Error('Invalid project lookup. Check the database setup.')
  const changes = log ? value.changes : []
  if (
    !Array.isArray(changes) ||
    (log && changes.length !== value.total) ||
    !changes.every(validEntry)
  )
    throw new Error('Incomplete or malformed changelog response.')
  return { name: value.name, total: value.total, revision: value.revision, changes }
}

export function failure(status, name, folder = projectArgument(name)) {
  const arg = projectArgument(name)
  switch (status) {
    case 'duplicate':
      return new GuidanceError(`${name} is already published.`, `bonsai update ${folder}`)
    case 'missing':
      return new GuidanceError(
        `Couldn’t find ${name}. Check the name or publish its folder.`,
        `bonsai project ${arg}`
      )
    case 'conflict':
      return new GuidanceError(
        `${name} changed while you were working. Review it before trying again.`,
        `bonsai log ${arg}`
      )
    case 'range':
      return new GuidanceError('That post no longer exists.', `bonsai log ${arg}`)
    case 'full':
      return new Error('This project already has 10,000 posts.')
    case 'diverged':
      return new GuidanceError(
        'Both logs changed. Use --keep for published posts or --lack to replace them with change.json.',
        `bonsai log ${arg}`,
        `bonsai update ${folder} --keep`,
        `bonsai update ${folder} --lack`
      )
    default:
      return new Error('Unexpected database receipt. Verify the project before retrying.')
  }
}

export function client(url, key) {
  const origin = originOf(url)
  const headers = headersFor(key)
  async function rpc(name, args) {
    const writing = name !== 'bonsai_read'
    const caution = writing ? ' Check the published version before retrying.' : ''
    const signal = AbortSignal.timeout(writing ? 45000 : 10000)
    let response
    try {
      response = await fetch(`${origin}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(args),
        redirect: 'error',
        signal
      })
    } catch {
      const problem = signal.aborted
        ? 'Request timed out.'
        : 'Connection failed. Check the Supabase URL and network.'
      throw new ConnectionError(problem + caution)
    }
    if (!response.ok) {
      const status = response.status
      await response.body?.cancel().catch(() => undefined)
      if (status === 401 || status === 403)
        throw new ConnectionError('Access denied. Check your API key and database permissions.')
      if (status === 404)
        throw new ConnectionError(
          'Database function unavailable. Check the project URL and the Wowpolis database setup.'
        )
      if (status === 413) throw new Error('Upload too large. Reduce the sprite or text files.')
      if (status === 429) throw new Error('Rate limited. Wait before retrying.')
      throw new Error(
        `Supabase returned HTTP ${status}.${status >= 500 || status === 408 ? caution : ''}`
      )
    }
    try {
      return await response.json()
    } catch {
      throw new Error(`Invalid Supabase response.${caution}`)
    }
  }
  return {
    origin,
    async read(name, include = false) {
      const data = await rpc('bonsai_read', { project_name: name, include_log: include })
      return lookup(data, name, include)
    },
    async post(cmd, current, n) {
      const revision = randomUUID()
      const result = await rpc('bonsai_post', {
        project_name: cmd.name,
        expected: current.revision,
        next_id: revision,
        action: cmd.action,
        entry_no: n,
        category: 'kind' in cmd ? cmd.kind : null,
        body: 'text' in cmd ? cmd.text : null
      })
      if (!record(result)) throw failure(null, cmd.name)
      if (
        result.status !== 'saved' ||
        result.revision !== revision ||
        result.number !== (n ?? current.total + 1)
      )
        throw failure(result.status, cmd.name)
      return result.number
    },
    async publish(name, current, spec) {
      const revision = randomUUID()
      const result = await rpc('bonsai_publish', {
        project_name: name,
        expected: current?.revision ?? null,
        next_id: revision,
        operation: spec.operation,
        payload: 'payload' in spec ? spec.payload : null,
        log_mode: 'mode' in spec ? spec.mode : 'auto'
      })
      if (!record(result)) throw failure(null, name)
      if (spec.operation === 'delete') {
        if (result.status !== 'deleted') throw failure(result.status, name)
        return 'deleted'
      }
      if (result.status === 'diverged' && spec.operation === 'update' && spec.mode === 'auto')
        return 'diverged'
      if (
        result.status !== 'published' ||
        result.revision !== revision ||
        typeof result.kept !== 'boolean'
      )
        throw failure(result.status, name)
      return result.kept ? 'retained' : 'published'
    }
  }
}
