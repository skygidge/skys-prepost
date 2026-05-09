import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

export const ENABLED = true

export const PORT = 3001

export const PATHS = {
  tmp: join(__dirname, 'tmp'),
  campaigns: join(__dirname, '../campaigns'),
  history: join(__dirname, '../data/history.json'),
}

export const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY
