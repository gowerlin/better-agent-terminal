// T1159: a small glob for tools/api-prep (no dependencies). Supports `**`, `*`, `?`; paths are
// repo-relative with forward slashes. `node_modules` and `.git` are never walked.
// T1162: the implementation lives in scripts/_bat-batches.mjs (shared with scripts/bat-batch.mjs).

export { globFiles, globToRegExp, hasWildcard } from '../../../scripts/_bat-batches.mjs'
