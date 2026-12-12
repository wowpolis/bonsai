#!/usr/bin/env node
try {
  const { main } = await import('./main.js')
  await main(process.argv.slice(2))
} catch (error) {
  const cancelled = ['ExitPromptError', 'AbortPromptError'].includes(error?.name)
  const reason =
    error?.code === 'ERR_MODULE_NOT_FOUND'
      ? 'Missing dependency. Run npm ci in the Bonsai directory.'
      : String(error?.message ?? 'Unexpected error.').replace(
          /[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,
          ''
        )
  console.error(cancelled ? 'Cancelled.' : `bonsai  ${reason}`)
  process.exitCode = cancelled ? 130 : 1
}
