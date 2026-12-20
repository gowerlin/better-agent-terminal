// T1159 test helper (not a test file): a fake `claude -p` for tools/api-prep tests. Reads stdin,
// records the call (argv, cwd, whether the cwd was empty, stdin length, prompt head) as one JSON
// line in FAKE_CLAUDE_LOG, then answers in stream-json according to FAKE_CLAUDE_MODE:
//   ok (default)  init apiKeySource=ANTHROPIC_API_KEY, assistant, result success
//   wrong-source  init apiKeySource="/login managed key", then waits (the tool must kill it)
//   no-result     init only, exit 0
//   error         init, result is_error=true
// It never reads or prints ANTHROPIC_API_KEY; it only records whether the variable is set.

import fs from 'node:fs'

const mode = process.env.FAKE_CLAUDE_MODE ?? 'ok'
const chunks = []
process.stdin.on('data', (d) => chunks.push(d))
process.stdin.on('end', () => {
  const stdin = Buffer.concat(chunks).toString('utf8')
  if (process.env.FAKE_CLAUDE_LOG) {
    const entry = {
      argv: process.argv.slice(2),
      cwd: process.cwd(),
      cwdEntries: fs.readdirSync(process.cwd()),
      stdinLength: stdin.length,
      stdinHead: stdin.slice(0, 4000),
      stdinTail: stdin.slice(-2000),
      hasKey: Boolean(process.env.ANTHROPIC_API_KEY),
    }
    fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, `${JSON.stringify(entry)}\n`)
  }
  const model = process.argv[process.argv.indexOf('--model') + 1]
  const line = (o) => process.stdout.write(`${JSON.stringify(o)}\n`)
  const source = mode === 'wrong-source' ? '/login managed key' : 'ANTHROPIC_API_KEY'
  line({ type: 'system', subtype: 'init', model, apiKeySource: source, tools: [], claude_code_version: '9.9.9-fake' })
  if (mode === 'wrong-source') {
    setTimeout(() => {
      line({ type: 'result', subtype: 'success', is_error: false, result: 'SHOULD NOT BE WRITTEN', total_cost_usd: 0.5, usage: {} })
      process.exit(0)
    }, 20_000)
    return
  }
  if (mode === 'no-result') process.exit(0)
  if (mode === 'error') {
    line({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in', total_cost_usd: 0, usage: {} })
    process.exit(1)
  }
  line({ type: 'assistant', message: { content: [{ type: 'text', text: 'fake summary' }] } })
  line({
    type: 'result',
    subtype: 'success',
    is_error: false,
    result: `# 假摘要\n\n收到 ${stdin.length} 字。`,
    total_cost_usd: 0.0123,
    duration_ms: 42,
    usage: { input_tokens: 1000, output_tokens: 200, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  })
  process.exit(0)
})
