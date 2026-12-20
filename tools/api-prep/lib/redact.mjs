// T1159 (PLAN-078): masking for material sent to the model by tools/api-prep.
//
// T1162: the rules live in scripts/_bat-batches.mjs (one copy, shared with the installer helper
// scripts/bat-batch.mjs). `redactSecrets` there is a plain-JS copy of `redactTerminalSecrets` in
// src/lib/terminal-output-redaction.ts; tools/api-prep/__tests__/redact.test.mjs runs both on the
// same samples and fails when they differ, so change the TypeScript file first and copy the rule
// into scripts/_bat-batches.mjs.
//
// `replaceHomePaths` replaces the user's home directory with `<使用者資料夾>` (D176).

export { HOME_PLACEHOLDER, redactSecrets, replaceHomePaths, sanitize } from '../../../scripts/_bat-batches.mjs'
