// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { normalizeClaudeModelId, normalizeCodexModelId } from '../../src/types/agent-runtime'
import { agentRegistry } from '../agent-runtime/agent-registry'

describe('normalizeCodexModelId', () => {
  it('accepts OpenAI/Codex model ids, trimming and lowercasing', () => {
    expect(normalizeCodexModelId('gpt-5.5')).toBe('gpt-5.5')
    expect(normalizeCodexModelId('  GPT-5.4-Mini  ')).toBe('gpt-5.4-mini')
    expect(normalizeCodexModelId('codex-mini-latest')).toBe('codex-mini-latest')
    expect(normalizeCodexModelId('o4-mini')).toBe('o4-mini')
    expect(normalizeCodexModelId('o3')).toBe('o3')
    expect(normalizeCodexModelId('o1-preview')).toBe('o1-preview')
  })

  it('rejects Claude models, empty strings, and unsafe characters', () => {
    expect(normalizeCodexModelId(undefined)).toBeUndefined()
    expect(normalizeCodexModelId('')).toBeUndefined()
    expect(normalizeCodexModelId('   ')).toBeUndefined()
    expect(normalizeCodexModelId('claude-sonnet-4-6')).toBeUndefined()
    expect(normalizeCodexModelId('sonnet')).toBeUndefined()
    expect(normalizeCodexModelId('opus')).toBeUndefined()
    expect(normalizeCodexModelId('gpt-5.5; rm -rf /')).toBeUndefined()
  })
})

describe('normalizeClaudeModelId', () => {
  it('accepts Claude model ids and aliases, trimming and lowercasing', () => {
    expect(normalizeClaudeModelId('claude-opus-4-6')).toBe('claude-opus-4-6')
    expect(normalizeClaudeModelId('claude-opus-4-6[1m]')).toBe('claude-opus-4-6[1m]')
    expect(normalizeClaudeModelId('  Sonnet  ')).toBe('sonnet')
    expect(normalizeClaudeModelId('opus')).toBe('opus')
    expect(normalizeClaudeModelId('haiku')).toBe('haiku')
    expect(normalizeClaudeModelId('default')).toBe('default')
    expect(normalizeClaudeModelId('opusplan')).toBe('opusplan')
  })

  it('rejects OpenAI/Codex models, empty strings, and unsafe characters', () => {
    expect(normalizeClaudeModelId(undefined)).toBeUndefined()
    expect(normalizeClaudeModelId('')).toBeUndefined()
    expect(normalizeClaudeModelId('gpt-5.5')).toBeUndefined()
    expect(normalizeClaudeModelId('codex-mini-latest')).toBeUndefined()
    expect(normalizeClaudeModelId('o4-mini')).toBeUndefined()
    expect(normalizeClaudeModelId('claude-opus-4-6 && echo bad')).toBeUndefined()
  })
})

describe('agentRegistry.buildLaunchCommand codex-cli --model', () => {
  it('appends --model for codex-cli when a valid model id is passed', () => {
    const cmd = agentRegistry.buildLaunchCommand('codex-cli', { model: 'GPT-5.5' })
    expect(cmd).toContain('--model gpt-5.5')
  })

  it('omits --model when model is absent or contains invalid characters', () => {
    const withoutModel = agentRegistry.buildLaunchCommand('codex-cli')
    expect(withoutModel).not.toContain('--model')
    const unsafeModel = agentRegistry.buildLaunchCommand('codex-cli', { model: 'gpt-5.5; echo pwn' })
    expect(unsafeModel).not.toContain('--model')
  })

  it('does not append codex --model flag to non-codex CLI definitions', () => {
    const cmd = agentRegistry.buildLaunchCommand('gemini-cli', { model: 'gpt-5.5' })
    expect(cmd).toBeTruthy()
    expect(cmd).not.toContain('--model')
  })
})
