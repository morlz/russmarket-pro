import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import process from 'node:process'

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
  encoding: 'utf8'
})
const generated = /(?:^|\/)(?:generated|__generated__|vendor)\/|^apps\/backend\/prisma\/migrations\//
const exempt = new Set(['pnpm-lock.yaml', 'libs/shared/graphql/schema.graphql'])
let exceeded = false

for (const file of new Set(files.split('\0'))) {
  if (!file || exempt.has(file) || generated.test(file) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    continue
  }

  const contents = readFileSync(file)

  if (contents.includes(0)) {
    continue
  }

  const text = contents.toString('utf8')
  const lines = text === '' ? 0 : text.split('\n').length - Number(text.endsWith('\n'))

  if (lines > 500) {
    console.error(`${file} has ${lines} lines and exceeds the 500-line limit.`)
    exceeded = true
  } else if (lines >= 350) {
    console.info(`${file} has ${lines} lines. Review its responsibilities before adding behavior.`)
  }
}

if (exceeded) {
  process.exitCode = 1
}
