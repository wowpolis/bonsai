export function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function reason(error) {
  return error instanceof Error ? error.message : 'Unexpected error.'
}
