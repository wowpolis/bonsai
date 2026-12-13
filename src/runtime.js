import { createRequire } from 'node:module'
import satisfies from 'semver/functions/satisfies.js'
import { GuidanceError } from './model.js'

const pkg = createRequire(import.meta.url)('../package.json')
export const version = pkg.version

export function checkRuntime(node = process.versions.node) {
  if (!satisfies(node, pkg.engines.node))
    throw new GuidanceError(
      `Node.js ${node} can’t run this release. Switch to Node.js 24.15 or a newer 24.x release.`,
      'node --version',
      'bonsai welcome'
    )
}

export async function checkPng() {
  try {
    const { default: sharp } = await import('sharp')
    const png = await sharp({
      create: { width: 1, height: 1, channels: 4, background: '#00000000' }
    })
      .png()
      .toBuffer()
    await sharp(png).raw().toBuffer()
  } catch {
    throw new GuidanceError(
      'Bonsai couldn’t process a PNG. Reinstall the dependencies from the Bonsai folder.',
      'npm ci --include=optional',
      'bonsai welcome'
    )
  }
}
