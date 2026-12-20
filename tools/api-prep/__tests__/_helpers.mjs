// T1159 test helper (not a test file): temp repos, a fake claude, captured output.

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const FAKE_CLAUDE = path.join(path.dirname(fileURLToPath(import.meta.url)), '_fake-claude.mjs')

// Assembled at run time so the source never holds a key-shaped literal (PLAN-078 principle 5).
export const FAKE_KEY = ['sk', 'ant', 'api03', 'TESTONLY', 'x'.repeat(24)].join('-')

export function tempDir(prefix = 'api-prep-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

export function rm(dir) {
  fs.rmSync(dir, { recursive: true, force: true })
}

export function write(root, rel, text) {
  const p = path.join(root, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text, 'utf8')
  return p
}

export function git(repo, args) {
  return execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], {
    cwd: repo,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/** A git repo with one initial commit on `main`. */
export function initRepo() {
  const repo = tempDir('api-prep-repo-')
  git(repo, ['init', '-q', '-b', 'main'])
  write(repo, 'README.md', '# demo\n')
  git(repo, ['add', '-A'])
  git(repo, ['commit', '-q', '-m', 'init'])
  return repo
}

export function commit(repo, files, message) {
  for (const [rel, text] of Object.entries(files)) write(repo, rel, text)
  git(repo, ['add', '-A'])
  git(repo, ['commit', '-q', '-m', message])
}

/** { out, err, lines(), text() } capturing main()'s output. */
export function capture() {
  const outLines = []
  const errLines = []
  return {
    out: (s) => outLines.push(s),
    err: (s) => errLines.push(s),
    stdout: () => outLines.join('\n'),
    stderr: () => errLines.join('\n'),
  }
}

/** Env for main(): a fake claude logging to `log`, optionally with a (fake) key. */
export function fakeEnv({ log, key = true, mode = 'ok', extra = {} } = {}) {
  const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, API_PREP_CLAUDE: FAKE_CLAUDE, FAKE_CLAUDE_LOG: log, FAKE_CLAUDE_MODE: mode, ...extra }
  if (key) env.ANTHROPIC_API_KEY = FAKE_KEY
  return env
}

export function readCalls(log) {
  if (!fs.existsSync(log)) return []
  return fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
}

export function outputs(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((n) => !n.startsWith('.')).sort()
}

export const WORKORDER_TEXT = `---
id: T9001
title: "demo work order"
status: PENDING
affects_files:
  - src/feature.ts
  - src/new-file.ts
  - docs/**
memory_overrides:
  - "🔴 不得改 \`legacyThing\`"
---

# T9001

## 任務

1. 修改 \`computeWidget()\` 與 \`renderWidget\`，參考 \`docs/guide.md\`（PLAN-001）。

---

## 回報區

（Worker 填寫）SECRET REPORT TEXT
`
