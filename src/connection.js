import { GuidanceError } from './model.js'

export class ConnectionError extends GuidanceError {
  constructor(message) {
    super(message, 'bonsai help')
  }
}

function originOf(value) {
  const invalid = 'Set URL to the Supabase project origin, like https://your-project.supabase.co.'
  const url = URL.parse(value)
  if (!url) throw new ConnectionError(invalid)
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    !/^https?:\/\/[^/\\?#\s@]+\/?$/i.test(value)
  )
    throw new ConnectionError(invalid)
  return url.origin
}

async function errorCode(response) {
  if (!response.body) return null
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (text.length + value.length > 16384) return null
      text += decoder.decode(value, { stream: true })
    }
    const code = JSON.parse(text + decoder.decode())?.code
    return typeof code === 'string' && /^(?:PGRST\d{3}|[A-Z0-9]{5})$/.test(code) ? code : null
  } catch {
    return null
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}

function issue(name, status, code, caution) {
  const label = `public.${name} · HTTP ${status}${code ? ' · ' + code : ''}`
  const setup = 'Run Wowpolis/supabase/setup.sql in the Supabase SQL Editor.'
  let detail
  if (code === 'PGRST202' || code === '42883') {
    detail = `Supabase couldn’t find the matching function.\n${setup}`
  } else if (code === 'PGRST106') {
    detail = 'The Data API can’t see public. Check Exposed schemas in Supabase.'
  } else if (code === 'PGRST203') {
    detail =
      'Several functions match this request. Check the signatures against Wowpolis/supabase/setup.sql.'
  } else if (code === 'PGRST002') {
    detail = 'Supabase couldn’t load its schema cache. Check the exposed schemas and database logs.'
  } else if (code === '42P01' || code === '42703' || code === '3F000') {
    detail = `A database object is missing. ${setup}`
  } else if (code === '42501' || status === 403) {
    detail = `Access denied. Check the secret key and function permissions.\n${setup}`
  } else if (status === 401) {
    detail = 'Supabase declined KEY. Use a secret key from the same project as URL.'
  } else if (status === 404) {
    detail =
      'Route not found. Check the project URL and enable the Supabase Data API with public exposed.'
  } else if (status === 413) {
    detail = 'The upload is too large. Reduce the sprite or text files.'
  } else if (status === 429) {
    detail = 'Too many requests. Wait a moment before trying again.'
  } else {
    detail = 'Supabase couldn’t complete the request. Check the project logs.' + caution
  }
  return new ConnectionError(`${label}\n${detail}`)
}

export function connection(url, key) {
  const origin = originOf(url)
  if (typeof key !== 'string' || key.length > 8192 || !/^sb_secret_[\w.-]+$/.test(key))
    throw new ConnectionError('Set KEY to a Supabase secret key starting with sb_secret_.')
  const headers = new Headers({
    apikey: key,
    'Content-Type': 'application/json',
    'Content-Profile': 'public',
    Accept: 'application/json'
  })
  async function rpc(name, args) {
    const writing = name !== 'bonsai_read'
    const caution = writing ? ' Check the published result before retrying.' : ''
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
        ? 'The request timed out.'
        : 'Couldn’t connect. Check URL and your network.'
      throw new ConnectionError(`public.${name} · ${problem}${caution}`)
    }
    if (!response.ok) throw issue(name, response.status, await errorCode(response), caution)
    try {
      return await response.json()
    } catch {
      throw new ConnectionError(`Invalid response from public.${name}.${caution}`)
    }
  }
  return { origin, rpc }
}
