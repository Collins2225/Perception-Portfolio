// Bundles main.tsx (React + react-three-fiber + the CompanionRobot) into ../companion-robot.js.
// `three` stays external: the page's import map already provides the same r160 build the flying robot uses.
import { build } from 'esbuild'

await build({
  entryPoints: ['main.tsx'],
  outfile: '../companion-robot.js',
  bundle: true,
  format: 'esm',
  target: 'es2020',
  minify: true,
  jsx: 'automatic',
  external: ['three'],
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  logLevel: 'info'
})
