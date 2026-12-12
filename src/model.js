export function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function reason(error) {
  return error instanceof Error ? error.message : 'Unexpected error.'
}

export class GuidanceError extends Error {
  constructor(message, ...hints) {
    super(message)
    this.hints = hints
  }
}

export function projectArgument(name) {
  return name.includes(' ') ? JSON.stringify(name) : name
}
