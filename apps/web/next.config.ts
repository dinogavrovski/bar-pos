import path from 'node:path'
import type { NextConfig } from 'next'

// Where the Fastify API runs. Dev: localhost:3001. Docker: http://api:3001 (set in the Dockerfile).
const API_URL = process.env.API_URL ?? 'http://localhost:3001'

const config: NextConfig = {
  // Compile the raw TypeScript in packages/shared as part of the Next build.
  transpilePackages: ['@barpos/shared'],

  // `next build` also writes .next/standalone: a minimal server.js plus only the
  // node_modules files it actually uses. That folder is all the Docker image needs.
  output: 'standalone',
  // In a monorepo, trace files from the repo root so packages/shared and hoisted deps are found.
  outputFileTracingRoot: path.join(__dirname, '../../'),

  // Linting runs from the repo root (and later in CI), not inside `next build`.
  eslint: { ignoreDuringBuilds: true },

  // packages/shared imports its own files as './tabs.js' (what Node needs at runtime), but the
  // files on disk are .ts. Tell webpack to try .ts first when an import says .js.
  webpack(webpackConfig) {
    webpackConfig.resolve.extensionAlias = {
      ...webpackConfig.resolve.extensionAlias,
      '.js': ['.ts', '.tsx', '.js'],
    }
    return webpackConfig
  },

  // The browser calls /api/... on the SAME origin as the page, and Next forwards it to the API.
  // That's what Caddy does in production, so there's no CORS and cookies (Phase 4) just work.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }]
  },
}

export default config
