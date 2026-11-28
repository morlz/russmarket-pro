import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

const dev = 'refs/heads/dev'
const upstreamDev = 'refs/remotes/origin/dev'
const sourceTrailer = 'Feature-Head'
const activeGitOperations = [
  'MERGE_HEAD',
  'CHERRY_PICK_HEAD',
  'REVERT_HEAD',
  'rebase-merge',
  'rebase-apply',
  'sequencer',
  'BISECT_START'
]

function git(args: readonly string[], cwd?: string, allowedStatuses = [0]) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' })
  if (result.error) throw result.error
  if (result.status === null || !allowedStatuses.includes(result.status)) {
    const detail = result.stderr.trim() || result.stdout.trim()
    throw new Error(detail || `git ${args[0]} failed.`)
  }
  return result
}

function ancestor(older: string, newer: string): boolean {
  return git(['merge-base', '--is-ancestor', older, newer], undefined, [0, 1]).status === 0
}

function isClean(cwd?: string): boolean {
  return !git(['status', '--porcelain=v1', '--untracked-files=normal', '--ignore-submodules=none'], cwd).stdout
}

function hasActiveOperation(cwd?: string): boolean {
  const gitDir = git(['rev-parse', '--absolute-git-dir'], cwd).stdout.trimEnd()
  return activeGitOperations.some((operation) => existsSync(join(gitDir, operation)))
}

function verify(): void {
  const pnpm = process.env['npm_execpath']
  if (!pnpm) throw new Error('Run pnpm worktree:merge from a completed feature worktree.')

  const isScript = /\.[cm]?js$/i.test(pnpm)
  const command = isScript ? process.execPath : pnpm
  const args = isScript ? [pnpm, 'verify'] : ['verify']
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error('Workspace verification failed.')
}

function syncDev(): void {
  try {
    const records = git(['worktree', 'list', '--porcelain', '-z']).stdout.split('\0\0')
    const fields = records.map((record) => record.split('\0')).find((record) => record.includes(`branch ${dev}`))
    const directory = fields?.[0]?.slice('worktree '.length)
    if (!directory) return

    if (!isClean(directory) || hasActiveOperation(directory) || !ancestor(dev, upstreamDev)) {
      console.warn('Local dev needs to be synchronized after its local changes are resolved.')
      return
    }
    if (git(['symbolic-ref', 'HEAD'], directory).stdout.trim() === dev) {
      git(['pull', '--ff-only', '--no-autostash', 'origin', 'dev'], directory)
    }
  } catch (error) {
    console.warn('Local dev could not be synchronized.', error)
  }
}

function syncSquashedFeature(ref: string, original: string, squashed: string): void {
  try {
    if (!isClean() || hasActiveOperation() || git(['symbolic-ref', 'HEAD']).stdout.trim() !== ref) {
      console.warn('The remote feature is squashed. Its local worktree has changed and needs to be synchronized.')
      return
    }
    git(['update-ref', '-m', 'Squash published feature', ref, squashed, original])
  } catch (error) {
    console.warn('The remote feature is squashed. Its local branch could not be synchronized.', error)
  }
}

function recoverSquashedFeature(branch: string, ref: string, head: string, tree: string, base: string): void {
  const remote = git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}`], undefined, [0, 1])
  const tip = remote.stdout.trim()
  if (!tip || tip === head) return

  const from = git(['show', '-s', `--format=%(trailers:key=${sourceTrailer},valueonly)`, tip]).stdout.trim()
  if (from === head && git(['rev-parse', `${tip}^{tree}`]).stdout.trim() === tree && ancestor(tip, base)) {
    syncSquashedFeature(ref, head, tip)
  }
}

function integrate(): void {
  const branch = git(['branch', '--show-current']).stdout.trim()
  if (!branch.startsWith('feature/')) throw new Error('Run this command from a feature branch.')
  if (!isClean()) throw new Error('Commit the feature and leave a clean worktree before integrating.')
  if (hasActiveOperation()) throw new Error('Finish the active Git operation before integrating.')

  const feature = `refs/heads/${branch}`
  const head = git(['rev-parse', 'HEAD']).stdout.trim()
  git(['fetch', 'origin'])
  const base = git(['rev-parse', upstreamDev]).stdout.trim()
  const tree = git(['rev-parse', `${head}^{tree}`]).stdout.trim()
  const baseTree = git(['rev-parse', `${base}^{tree}`]).stdout.trim()
  const trailer = `${sourceTrailer}: ${head}`
  const recorded = git([
    'log',
    '--fixed-strings',
    `--grep=${trailer}`,
    `--format=%(trailers:key=${sourceTrailer},valueonly)`,
    base
  ]).stdout

  if (tree === baseTree || ancestor(head, base) || recorded.split('\n').some((value) => value.trim() === head)) {
    console.log(`${branch} is already represented in origin/dev.`)
    recoverSquashedFeature(branch, feature, head, tree, base)
    syncDev()
    return
  }
  if (!ancestor(base, head)) throw new Error('Integrate current origin/dev into the feature and retry.')

  verify()
  git(['fetch', 'origin'])
  if (git(['rev-parse', upstreamDev]).stdout.trim() !== base) {
    throw new Error('Origin/dev advanced during verification. Integrate its changes and retry.')
  }
  if (
    !isClean() ||
    hasActiveOperation() ||
    git(['symbolic-ref', 'HEAD']).stdout.trim() !== feature ||
    git(['rev-parse', 'HEAD']).stdout.trim() !== head
  ) {
    throw new Error('The feature worktree changed during verification.')
  }

  const parents = git(['show', '-s', '--format=%P', head]).stdout.trim()
  const integrated =
    parents === base
      ? head
      : git(['commit-tree', tree, '-p', base, '-m', `Integrate ${branch}`, '-m', trailer]).stdout.trim()
  const firstPublication = integrated !== head && !git(['ls-remote', '--refs', 'origin', feature]).stdout
  const publishedHead = firstPublication ? integrated : head

  git(['push', '--atomic', '--no-follow-tags', 'origin', `${publishedHead}:${feature}`, `${integrated}:${dev}`])
  console.log(`Integrated ${branch} into origin/dev at ${integrated}.`)
  if (firstPublication) syncSquashedFeature(feature, head, integrated)
  syncDev()
}

try {
  integrate()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
