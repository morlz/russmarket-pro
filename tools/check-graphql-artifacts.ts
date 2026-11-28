import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { posix } from 'node:path'
import process from 'node:process'

const shared = ['libs/shared/graphql/schema.graphql', 'libs/shared/graphql/__generated__/types.ts']
const artifacts = [...shared, ':(glob)apps/frontend/src/**/__generated__/*.generated.ts']
const documents = ':(glob)apps/frontend/src/**/*.graphql'

function listedFiles(args: readonly string[]): string[] {
  return execFileSync('git', ['ls-files', '-z', ...args], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
}

const sources = listedFiles(['--cached', '--others', '--exclude-standard', '--', documents]).filter(existsSync)
const expected = new Set([
  ...shared,
  ...sources.map((source) =>
    posix.join(posix.dirname(source), '__generated__', posix.basename(source, '.graphql') + '.generated.ts')
  )
])
const tracked = new Set(listedFiles(['--cached', '--', ...artifacts]))
const missing = [...expected].filter((file) => !tracked.has(file))
const orphaned = [...tracked].filter((file) => !expected.has(file))

if (missing.length) console.error('Stage the missing GraphQL artifacts.\n' + missing.join('\n'))
if (orphaned.length) console.error('Remove GraphQL artifacts whose sources were removed.\n' + orphaned.join('\n'))

if (missing.length || orphaned.length) {
  process.exitCode = 1
} else {
  const diff = spawnSync('git', ['diff', '--exit-code', '--', ...artifacts], { stdio: 'inherit' })
  if (diff.error) throw diff.error
  if (diff.status !== 0) {
    console.error('Regenerate and stage the updated GraphQL artifacts.')
    process.exitCode = 1
  }
}
