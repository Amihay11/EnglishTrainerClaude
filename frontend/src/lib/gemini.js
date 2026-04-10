const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
]

const KEY_STORAGE = 'gemini_api_key'

export function getApiKey() {
  return localStorage.getItem(KEY_STORAGE) || ''
}

export function saveApiKey(key) {
  localStorage.setItem(KEY_STORAGE, key)
}

/**
 * Call Gemini API directly using the user's stored API key.
 */
export async function callGemini(prompt, maxTokens = 500) {
  const key = getApiKey()
  if (!key) throw new Error('No Gemini API key. Add it in Settings → AI Settings.')

  let lastErr

  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 },
          }),
        }
      )

      if (!r.ok) {
        const t = await r.text()
        const is404 = r.status === 404 || t.includes('not found')
        if (is404) continue
        throw new Error(`API ${r.status}: ${t.slice(0, 200)}`)
      }

      const d = await r.json()
      const txt = d?.candidates?.[0]?.content?.parts?.[0]?.text

      if (txt) return txt
      throw new Error('Empty response')
    } catch (e) {
      lastErr = e
      if (e.message?.includes('API')) continue
      throw e
    }
  }

  throw lastErr || new Error('All models failed')
}

/**
 * Test a Gemini API key and return the working model name.
 */
export async function testGeminiKey(key) {
  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Say OK' }] }],
            generationConfig: { maxOutputTokens: 10 },
          }),
        }
      )
      if (r.ok) {
        const d = await r.json()
        if (d?.candidates?.[0]) return model
      }
    } catch (e) {}
  }
  throw new Error('No working model found. Check your API key.')
}

/**
 * Call Gemini expecting a JSON response. Parses and returns the object.
 */
export async function callGeminiJSON(prompt, maxTokens = 800) {
  const text = await callGemini(
    prompt + '\n\nRespond with valid JSON only, no markdown fences or extra text.',
    maxTokens
  )

  const cleaned = text.replace(/^```json?\s*/i, '').replace(/```\s*$/, '').trim()

  try {
    return JSON.parse(cleaned)
  } catch {
    throw new Error('Failed to parse AI response as JSON')
  }
}
