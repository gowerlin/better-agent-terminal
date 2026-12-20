// T1159 (PLAN-078): masking for material sent to the model by tools/api-prep.
//
// `redactSecrets` is a plain-JS copy of `redactTerminalSecrets` in src/lib/terminal-output-redaction.ts
// (the app's one implementation): this developer tool runs under plain `node`, which may not load
// TypeScript. tools/api-prep/__tests__/redact.test.mjs runs both on the same samples and fails when
// they differ, so change the TypeScript file first and copy the rule here.
//
// `replaceHomePaths` replaces the user's home directory with `<使用者資料夾>` (D176).

import os from 'node:os'

const KNOWN_SECRET_MIN_LENGTH = 16

function placeholder(kind) {
  return `[REDACTED:${kind}]`
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Same order and patterns as RULES in src/lib/terminal-output-redaction.ts.
const RULES = [
  { kind: 'pem', pattern: /^(?:(?!-----BEGIN )[\s\S])*?-----END [A-Z0-9 ]*PRIVATE KEY-----/ },
  { kind: 'pem', pattern: /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----[\s\S]*?(?:-----END \1-----|$(?![\s\S]))/g },
  { kind: 'authorization', pattern: /(\bAuthorization[ \t]*:[ \t]*)(?![ \t]*\[REDACTED:)[^\r\n]+/gi, keepPrefix: true },
  { kind: 'bearer', pattern: /(\bBearer[ \t]+)(?!\[REDACTED:)[A-Za-z0-9._~+/=-]{8,}/g, keepPrefix: true },
  { kind: 'batcap', pattern: /\bbatcap\.(?:[A-Za-z0-9_-]{16,}|[A-Za-z0-9_-]*$(?![\s\S]))/g },
  {
    kind: 'sk',
    pattern: /\bsk-[A-Za-z0-9_-]*(?:(?:\.\.\.|…)(?:[A-Za-z0-9_-]{4,}|[A-Za-z0-9_-]*$(?![\s\S]))|\.{1,2}$(?![\s\S]))/g,
  },
  { kind: 'sk', pattern: /\bsk-(?:[A-Za-z0-9_-]{20,}|[A-Za-z0-9_-]*$(?![\s\S]))/g },
  { kind: 'github', pattern: /\b(?:gh[pousr]_(?:[A-Za-z0-9]{20,}|[A-Za-z0-9]*$(?![\s\S]))|github_pat_(?:[A-Za-z0-9_]{20,}|[A-Za-z0-9_]*$(?![\s\S])))/g },
  { kind: 'aws', pattern: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g },
  {
    kind: 'secret-env',
    pattern: /(\b[A-Za-z0-9_]*(?:TOKEN|SECRET|PASSWORD|API_KEY|APIKEY|ACCESS_KEY)[ \t]*[=:][ \t]*)(?!["']?\[REDACTED:)["']?[^\s"']+["']?/g,
    keepPrefix: true,
  },
  {
    kind: 'server-token',
    pattern: /(?<![A-Za-z0-9_-])(?=[A-Za-z0-9_-]{0,42}[A-Z])(?=[A-Za-z0-9_-]{0,42}[a-z])(?=[A-Za-z0-9_-]{0,42}[0-9])[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])/g,
  },
]

/** `{ text, count }`: `text` with every secret replaced by `[REDACTED:<kind>]`. */
export function redactSecrets(text, knownSecrets = []) {
  let out = text
  let count = 0
  for (const secret of knownSecrets) {
    if (typeof secret !== 'string' || secret.length < KNOWN_SECRET_MIN_LENGTH) continue
    out = out.replace(new RegExp(escapeRegExp(secret), 'g'), () => {
      count++
      return placeholder('server-token')
    })
  }
  for (const rule of RULES) {
    out = out.replace(rule.pattern, (_match, prefix) => {
      count++
      return rule.keepPrefix && typeof prefix === 'string' ? prefix + placeholder(rule.kind) : placeholder(rule.kind)
    })
  }
  return { text: out, count }
}

export const HOME_PLACEHOLDER = '<使用者資料夾>'

/**
 * Every spelling of `home` (backslashes, forward slashes, Git Bash `/c/...`) replaced by
 * `<使用者資料夾>`. Case-insensitive on Windows paths. A home shorter than 4 characters is ignored.
 */
export function replaceHomePaths(text, home = os.homedir()) {
  if (typeof home !== 'string' || home.length < 4) return { text, count: 0 }
  const variants = new Set()
  const back = home.replace(/\//g, '\\')
  const fwd = home.replace(/\\/g, '/')
  variants.add(back)
  variants.add(fwd)
  variants.add(back.replace(/\\/g, '\\\\')) // JSON-escaped form in log lines
  const drive = /^([A-Za-z]):[\\/]/.exec(home)
  if (drive) variants.add(`/${drive[1].toLowerCase()}/${fwd.slice(3)}`)
  let out = text
  let count = 0
  // Longest first, so the JSON-escaped form is not half-replaced by the plain one.
  for (const v of [...variants].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`${escapeRegExp(v)}(?![A-Za-z0-9_.-])`, drive ? 'gi' : 'g')
    out = out.replace(re, () => {
      count++
      return HOME_PLACEHOLDER
    })
  }
  return { text: out, count }
}

/** Secrets masked, then home paths replaced. */
export function sanitize(text, opts = {}) {
  const a = redactSecrets(text, opts.knownSecrets ?? [])
  const b = replaceHomePaths(a.text, opts.home)
  return { text: b.text, redactions: a.count, homePaths: b.count }
}
