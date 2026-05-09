import 'dotenv/config'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { mkdirSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))

export let ENABLED = true

export function setEnabled(value) {
  ENABLED = value
}

export const PORT = 3001

export const PATHS = {
  tmp: join(__dirname, 'tmp'),
  campaigns: join(__dirname, '../campaigns'),
  history: join(__dirname, '../data/history.json'),
  data: join(__dirname, '../data'),
}

export const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY

mkdirSync(PATHS.tmp, { recursive: true })
mkdirSync(PATHS.data, { recursive: true })

if (!ANTHROPIC_API_KEY) {
  console.warn('⚠ ANTHROPIC_API_KEY is not set — analysis will fail until it is configured')
}
