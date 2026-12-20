// @vitest-environment node
// T1163 (BUG-285) — the bat-batch estimate must not come out below what the API counts, because
// --max-input-tokens and the worst case checked against --max-budget-usd are built on it.
//
// Fixture: a real run (A-57, D1028) of ten archived CT work orders (Markdown, mixed Chinese and
// English) with the default instructions, --max-tokens 2048 and claude-haiku-5-5. Each row is the
// character make-up of the material body as sent (after masking, trailing whitespace trimmed), the
// file label, and the input / output tokens the Batches API reported for it. The texts themselves
// are not copied here: `estimateTokens` only looks at the character classes, so a text with the
// same counts gets the same estimate. Old rule: 39,074 tokens estimated against 61,981 counted.

import { describe, expect, it } from 'vitest'

import { batchCost, estimateTokens } from '../_bat-batches.mjs'
import { DEFAULT_MAX_TOKENS, buildRequests, normalizeOptions } from '../bat-batch.mjs'

const MODEL = 'claude-haiku-5-5'
const ACTUAL_INPUT_TOTAL = 61_981
const ACTUAL_OUTPUT_TOTAL = 18_183
const ACTUAL_COST_USD = 0.0076448

const RUN = [
  { label: 'T0280-impl-plan007-docker-e2e-lifecycle-scenarios.md', alnum: 5617, punct: 1370, space: 1274, newline: 191, cjk: 1021, other: 38, input: 6057, output: 1774 },
  { label: 'T0281-fix-bug060-yolo-shell-preference.md', alnum: 4068, punct: 1196, space: 1065, newline: 207, cjk: 1589, other: 49, input: 5826, output: 1682 },
  { label: 'T0282-impl-plan007-ssh-path-translator-and-config-parser.md', alnum: 5189, punct: 1260, space: 1225, newline: 167, cjk: 971, other: 53, input: 5562, output: 2048 },
  { label: 'T0283-impl-plan007-server-bundle-pipeline-arm64-and-ci-workflow.md', alnum: 5399, punct: 1322, space: 1186, newline: 157, cjk: 1053, other: 29, input: 5733, output: 2048 },
  { label: 'T0284-impl-plan007-ssh-tunnel-and-reconnect.md', alnum: 5417, punct: 1200, space: 1509, newline: 176, cjk: 1102, other: 63, input: 5974, output: 1464 },
  { label: 'T0285-impl-plan007-ssh-setup-wizard.md', alnum: 6855, punct: 1570, space: 1500, newline: 171, cjk: 1179, other: 73, input: 7133, output: 2048 },
  { label: 'T0286-impl-plan007-ssh-systemd-launchd-start-step.md', alnum: 6210, punct: 1409, space: 1517, newline: 187, cjk: 1073, other: 61, input: 6279, output: 1657 },
  { label: 'T0287-impl-plan007-ssh-e2e-and-cross-os-matrix.md', alnum: 8811, punct: 1640, space: 1940, newline: 216, cjk: 1663, other: 101, input: 9043, output: 2048 },
  { label: 'T0288-impl-plan007-profile-panel-ui-refactor-c7.md', alnum: 5372, punct: 1040, space: 1297, newline: 166, cjk: 1060, other: 40, input: 5423, output: 1636 },
  { label: 'T0289-impl-plan007-wizard-rollback-contract-and-cross-deployment-test.md', alnum: 5085, punct: 1065, space: 1218, newline: 165, cjk: 844, other: 27, input: 4951, output: 1778 },
]

/**
 * A text with the same character make-up as a fixture row. It ends with the non-ASCII run (every
 * row has some), so the trimEnd() in buildRequests removes nothing.
 */
function textLike(row) {
  return ['a'.repeat(row.alnum), '-'.repeat(row.punct), ' '.repeat(row.space), '\n'.repeat(row.newline), '中'.repeat(row.cjk), '─'.repeat(row.other)].join('')
}

function buildRun() {
  const o = normalizeOptions({ files: ['_ct-workorders/_archive/workorders/T028?-*.md'], model: MODEL })
  const items = RUN.map((r, i) => ({
    id: `file-${String(i + 1).padStart(3, '0')}`,
    label: `_ct-workorders/_archive/workorders/${r.label}`,
    kind: 'material',
    text: textLike(r),
  }))
  return buildRequests(items, null, o, { home: 'Z:/no-such-home-for-tests' }).built
}

describe('estimateTokens errs high (T1163 / BUG-285)', () => {
  it('fixture texts keep their character counts', () => {
    for (const r of RUN) {
      const t = textLike(r)
      expect(t.trimEnd()).toBe(t)
      expect([...t].length).toBe(r.alnum + r.punct + r.space + r.newline + r.cjk + r.other)
    }
  })

  it('estimates every request of the real run at or above the input tokens the API counted', () => {
    const built = buildRun()
    built.forEach((b, i) => {
      expect(b.tokens, RUN[i].label).toBeGreaterThanOrEqual(RUN[i].input)
    })
    const total = built.reduce((s, b) => s + b.tokens, 0)
    expect(total).toBeGreaterThanOrEqual(ACTUAL_INPUT_TOTAL)
  })

  it('makes the worst case (every request writes --max-tokens) an upper bound of the real cost', () => {
    const tokens = buildRun().map((b) => b.tokens)
    expect(RUN.every((r) => r.output <= DEFAULT_MAX_TOKENS)).toBe(true)
    expect(RUN.reduce((s, r) => s + r.output, 0)).toBe(ACTUAL_OUTPUT_TOTAL)
    const worst = batchCost(MODEL, tokens, DEFAULT_MAX_TOKENS)
    expect(worst).toBeGreaterThanOrEqual(ACTUAL_COST_USD)
    // The real cost, priced per request the way meta.json does it.
    const real = RUN.reduce((s, r) => s + batchCost(MODEL, [r.input], r.output), 0)
    expect(real).toBeCloseTo(ACTUAL_COST_USD, 7)
    expect(worst).toBeGreaterThanOrEqual(real)
  })

  it('counts everything that is sent: instructions, the label header and the system prompt', () => {
    const [first] = buildRun()
    const message = first.request.params.messages[0].content
    expect(message).toContain('<instructions>')
    expect(message).toContain(`<material label="_ct-workorders/_archive/workorders/${RUN[0].label}">`)
    expect(first.tokens).toBeGreaterThanOrEqual(estimateTokens(message) + estimateTokens(first.request.params.system))
  })

  it('stays above the per-class rates fitted on that run (ASCII ≈ 2.1 chars/token, CJK ≈ 1.5 tokens/char)', () => {
    expect(estimateTokens('a'.repeat(2100))).toBeGreaterThanOrEqual(1000)
    expect(estimateTokens('中'.repeat(1000))).toBeGreaterThanOrEqual(1500)
  })
})
