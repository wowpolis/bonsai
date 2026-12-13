#!/usr/bin/env node
import { cancelled, formatError } from './feedback.js'
import { GuidanceError } from './model.js'

try {
  const { checkRuntime } = await import('./runtime.js')
  checkRuntime()
  const { main } = await import('./main.js')
  await main(process.argv.slice(2))
} catch (error) {
  if (cancelled(error)) {
    console.error('Cancelled.')
    process.exitCode = 130
  } else {
    const problem =
      error?.code === 'ERR_MODULE_NOT_FOUND'
        ? new GuidanceError('A dependency is missing. Install it from the Bonsai folder.', 'npm ci')
        : error
    console.error(formatError(problem))
    process.exitCode = 1
  }
}
