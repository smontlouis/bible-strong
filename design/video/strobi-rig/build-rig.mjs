// Bundle strobi-rig.ts into one script that sets the global StrobiRig, for a HyperFrames project.
// Usage: node design/video/strobi-rig/build-rig.mjs [outfile]   (default: dist/strobi-rig.js here)
// The avatar engine is read from the sibling checkout ~/Projects/bible-strong/bible-strong-avatar-lab.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const HERE = import.meta.dirname
const outfile = resolve(process.argv[2] ?? resolve(HERE, 'dist/strobi-rig.js'))
execFileSync(
  'npx',
  ['--yes', 'esbuild@0.24.2', resolve(HERE, 'strobi-rig.ts'), '--bundle', '--format=iife',
    '--global-name=StrobiRig', '--target=es2020', '--minify', `--outfile=${outfile}`],
  { stdio: 'inherit' },
)
console.log(`StrobiRig -> ${outfile}`)
