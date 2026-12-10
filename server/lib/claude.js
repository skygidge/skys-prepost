import Anthropic from '@anthropic-ai/sdk'
import { ANTHROPIC_API_KEY, CLAUDE_MODEL } from '../config.js'
import { logApiUsage } from './usage.js'
import { providerError } from './creditError.js'

export function parseClaudeMessage(msg) {
  if (msg.stop_reason === 'refusal') throw new Error('Claude declined to analyze this video')
  if (msg.stop_reason === 'max_tokens') throw new Error('Response truncated')
  return JSON.parse(msg.content.filter(b => b.type === 'text').map(b => b.text).join(''))
}

export async function structuredClaude({ content, schema, signal, type = 'deep-integration' }, client = new Anthropic({ apiKey: ANTHROPIC_API_KEY })) {
  let msg
  try {
    const stream = client.beta.messages.stream({
      model: CLAUDE_MODEL, max_tokens: 32000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content }],
    }, { signal })
    msg = await stream.finalMessage()
  } catch (err) { throw providerError(err) }
  logApiUsage({ type, usage: msg.usage })
  return { data: parseClaudeMessage(msg), usage: msg.usage }
}
