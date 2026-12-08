import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { mkdirSync, existsSync } from 'fs'
import { readFileSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))

try {
  const envFile = readFileSync(join(__dirname, '../.env'), 'utf8')
  for (const line of envFile.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = trimmed.match(/^([^=]+)=(.*)$/)
    if (match && !process.env[match[1]]) {
      let val = match[2].trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      process.env[match[1]] = val
    }
  }
} catch { /* no .env file */ }

export let ENABLED = true

export function setEnabled(value) {
  ENABLED = value
}

export const PORT = Number(process.env.PORT) || 3001

export const PATHS = {
  tmp: join(__dirname, 'tmp'),
  campaigns: join(__dirname, '../campaigns'),
  history: join(__dirname, '../data/history.json'),
  apiUsage: join(__dirname, '../data/api-usage.json'),
  data: join(__dirname, '../data'),
}

// Release model pricing (per million tokens)
export const API_PRICING = {
  inputPerMTok: 4,
  outputPerMTok: 20,
}

export const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY
export const CLAUDE_MODEL = 'claude-opus-5-5'
const projectWhisperModel = join(__dirname, '../models/ggml-medium.en.bin')
export const WHISPER_MODEL_PATH = process.env.WHISPER_MODEL_PATH || (existsSync(projectWhisperModel) ? projectWhisperModel : '/opt/homebrew/share/whisper-cpp/models/ggml-medium.en.bin')

mkdirSync(PATHS.tmp, { recursive: true })
mkdirSync(PATHS.data, { recursive: true })

if (!ANTHROPIC_API_KEY) {
  console.warn('⚠ ANTHROPIC_API_KEY is not set — analysis will fail until it is configured')
}
