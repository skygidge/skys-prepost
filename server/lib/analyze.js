import Anthropic from '@anthropic-ai/sdk'
import { providerError } from './creditError.js'
import { readFile } from 'fs/promises'
import { ANTHROPIC_API_KEY, CLAUDE_MODEL } from '../config.js'

const MAX_FRAMES = 20

function buildPrompt(campaign, transcript) {
  const checklistText = (campaign.checklist || campaign.items || [])
    .map((item, i) => `  ${item.id || i + 1}. [${item.required ? 'REQUIRED' : 'OPTIONAL'}] ${item.point || item.item} (suggested: ${item.suggested_placement || 'any'})`)
    .join('\n')

  return `You are a sponsorship video compliance analyst for Insta360. Analyze this video against the campaign checklist and return a structured JSON report.

## Campaign: ${campaign.name}
${campaign.description}

## Checklist
${checklistText}

## Transcript
${transcript.full || '(no transcript available)'}

## Feedback Style

All feedback fields are copy-paste messages sent directly to the creator. Write them as a friendly colleague giving notes, NOT a compliance checklist. Rules:

- Lead with specific, genuine praise based on what you actually see in the video — reference real details like steady camera work, great lighting, good energy, smooth transitions, nice color grading, etc. Never use generic filler praise.
- Frame requests as collaborative asks ("Can we add...", "Would it be possible to...", "One thing that would really help is...")
- Be specific about what's needed but keep it conversational
- Never sound robotic, legalistic, or like a form letter
- Vary your phrasing — don't start every message the same way
- Keep each message 1-2 sentences max
- For combined_feedback: open with a genuine compliment about the video overall (cite something specific you noticed), then naturally roll into the asks as one flowing paragraph — not a bulleted list of demands

## Instructions

Analyze the video frames and transcript against the checklist. For each item, determine if it PASSES or FAILS. Also perform these universal checks:

1. **Sponsorship Disclosure (LEGAL)**: Scan for FTC-required disclosure — "Sponsored by Insta360", "#ad", "paid partnership", "sponsored", or similar. This is ALWAYS required regardless of campaign. If missing, flag as a legal warning.

2. **Tone & Sentiment**: Assess the creator's overall tone toward the product. Is it enthusiastic, neutral, forced, or negative?

3. **Bonus Positives**: Note any extra positive moments not in the checklist (genuine excitement, creative demos, etc.)

4. **Negative Product Mentions**: Flag any negative comments about the product, competitor comparisons, complaints, or quality concerns.

5. **Products Inventory**: List every Insta360 product mentioned or shown, with whether it was verbal, visual, or both, and the approximate timecode.

## Response Format

Return ONLY valid JSON with this exact structure (no markdown, no code fences):
{
  "sponsorship_disclosure": {
    "found": true/false,
    "type": "verbal|on-screen|both|none",
    "timecode": "0:05" or null,
    "details": "description of what was found or missing",
    "feedback": "friendly note to creator (see Feedback Style)"
  },
  "score": 0-100,
  "checklist": [
    {
      "id": 1,
      "point": "checklist item text",
      "required": true/false,
      "status": "pass|fail",
      "confidence": 0-100,
      "timecode": "0:03" or null,
      "evidence": "what was seen/heard",
      "feedback": "friendly note to creator (see Feedback Style)"
    }
  ],
  "tone": {
    "overall": "enthusiastic|positive|neutral|forced|negative",
    "summary": "2-3 sentence assessment",
    "highlights": ["specific positive moment 1", "specific positive moment 2"]
  },
  "bonus_positives": [
    {
      "description": "what happened",
      "timecode": "0:12"
    }
  ],
  "negative_mentions": [
    {
      "description": "what was said/shown",
      "timecode": "0:18",
      "severity": "minor|moderate|major",
      "feedback": "friendly note to creator (see Feedback Style)"
    }
  ],
  "products": [
    {
      "name": "product name",
      "type": "verbal|visual|both",
      "timecode": "0:05"
    }
  ],
  "combined_feedback": "single friendly message covering all issues (see Feedback Style)"
}`
}

function selectFrames(frames) {
  if (frames.length <= MAX_FRAMES) return frames
  const step = Math.ceil(frames.length / MAX_FRAMES)
  return frames.filter((_, i) => i % step === 0).slice(0, MAX_FRAMES)
}

async function buildImageContent(frames) {
  const content = []
  for (const frame of frames) {
    const data = await readFile(frame.path)
    const minutes = Math.floor(frame.timecode / 60)
    const seconds = frame.timecode % 60
    content.push({
      type: 'text',
      text: `[Frame at ${minutes}:${String(seconds).padStart(2, '0')}]`,
    })
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: 'image/jpeg',
        data: data.toString('base64'),
      },
    })
  }
  return content
}

export async function analyzeWithClaude({ frames, transcript, campaign }) {
  if (!ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured')
  }

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY })
  const selectedFrames = selectFrames(frames)
  const imageContent = await buildImageContent(selectedFrames)
  const prompt = buildPrompt(campaign, transcript)

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 600000)

  let response
  try {
    response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 8192,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `I'm sending ${selectedFrames.length} frames extracted from a ${Math.round(transcript.duration || 0)}s video. Each frame is labeled with its timecode. Analyze these frames along with the transcript.\n\n${prompt}`,
            },
            ...imageContent,
          ],
        },
      ],
    }, { signal: controller.signal })
  } catch (err) {
    throw providerError(err)
  } finally {
    clearTimeout(timeout)
  }

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Claude response was truncated — try a shorter checklist')
  }

  const text = response.content
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('')

  const cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Claude did not return valid JSON')
  }

  const analysis = JSON.parse(cleaned.slice(start, end + 1))
  return {
    analysis,
    usage: response.usage || null,
  }
}
