import { supabase } from './supabase'

/**
 * Call Gemini via Supabase Edge Function (keeps API key server-side).
 * The edge function handles model fallback internally.
 */
export async function callGemini(prompt, maxTokens = 500) {
  const { data, error } = await supabase.functions.invoke('gemini-proxy', {
    body: { prompt, maxTokens },
  })

  if (error) {
    throw new Error(error.message || 'Edge Function call failed')
  }

  if (data?.error) {
    throw new Error(data.error)
  }

  if (!data?.text) {
    throw new Error('Empty response from Gemini')
  }

  return data.text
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
