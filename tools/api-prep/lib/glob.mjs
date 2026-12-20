// T1159: a small glob for tools/api-prep (no dependencies). Supports `**`, `*`, `?`; paths are
// repo-relative with forward slashes. `node_modules` and `.git` are never walked.

import fs from 'node:fs'
import path from 'node:path'

const SKIP_DIRS = new Set(['node_modules', '.git'])

export function hasWildcard(pattern) {
  return /[*?[]/.test(pattern)
}

/** RegExp matching a whole repo-relative path for `pattern`. */
export function globToRegExp(pattern) {
  const p = pattern.replace(/\\/g, '/').replace(/^\.\//, '')
  let re = ''
  for (let i = 0; i < p.length; i++) {
    const c = p[i]
    if (c === '*') {
      if (p[i + 1] === '*') {
        if (p[i + 2] === '/') {
          re += '(?:.*/)?'
          i += 2
        } else {
          re += '.*'
          i += 1
        }
      } else {
        re += '[^/]*'
      }
    } else if (c === '?') {
      re += '[^/]'
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${re}$`)
}

function walk(root, rel, out, limit) {
  let entries
  try {
    entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    if (out.length >= limit) return
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) walk(root, r, out, limit)
    } else if (e.isFile()) {
      out.push(r)
    }
  }
}

/**
 * Repo-relative files under `root` matching `pattern`, sorted. A pattern without a wildcard names
 * one file (returned when it exists) or a directory (every file under it).
 */
export function globFiles(root, pattern, { limit = 5000 } = {}) {
  const p = pattern.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '')
  if (!hasWildcard(p)) {
    const abs = path.join(root, p)
    let st
    try {
      st = fs.statSync(abs)
    } catch {
      return []
    }
    if (st.isFile()) return [p]
    if (!st.isDirectory()) return []
    const out = []
    walk(root, p, out, limit)
    return out.sort()
  }
  const segs = p.split('/')
  const firstWild = segs.findIndex((s) => hasWildcard(s))
  const base = segs.slice(0, firstWild).join('/')
  const re = globToRegExp(p)
  const out = []
  walk(root, base, out, limit * 4)
  return out.filter((f) => re.test(f)).sort().slice(0, limit)
}
