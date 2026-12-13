import { randomUUID } from 'node:crypto'
import { connection } from './connection.js'
import { message } from './changes.js'
import { GuidanceError, projectArgument, record } from './model.js'

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/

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
  const { origin, rpc } = connection(url, key)
  return {
    origin,
    async check() {
      const result = await rpc('bonsai_read', { project_name: null, include_log: false })
      if (result !== null) throw new Error('Unexpected project lookup. Check the database setup.')
    },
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
