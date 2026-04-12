import { callGeminiJSON } from './gemini'
import { supabase } from './supabase'
import { ALL } from '../data'
import { shuffle } from './utils'

/**
 * Generate AI-curated exercises based on weak words and completed lessons.
 * Returns an array of step objects compatible with the Lesson engine.
 */
export async function generateAIExercises(profileId, getLessonStars, count = 5) {
  // Gather weak words
  const { data: weakWords } = await supabase
    .from('weak_words')
    .select('term, mistake_count')
    .eq('profile_id', profileId)
    .order('mistake_count', { ascending: false })
    .limit(20)

  // Gather recently completed units
  const completedLessons = ALL.filter(l => getLessonStars(l.id) > 0)
  const recentTerms = completedLessons
    .slice(-10)
    .flatMap(l => l.w.map(w => w.t))

  const weakTerms = (weakWords || []).map(w => w.term)
  const level = completedLessons.length < 10 ? 'beginner C1' : completedLessons.length < 30 ? 'intermediate C1' : 'advanced C1'

  const prompt = `You are an English C1-level exercise generator. Based on these weak areas: [${weakTerms.join(', ')}] and recently learned terms: [${recentTerms.join(', ')}]. Student level: ${level}.

Generate ${count} exercises (mix of MCQ, fill-in, sentence-build) as a JSON array. Each exercise must have:
- "type": one of "mcq", "fill", "sentence"
- "question": the question text (for fill-in, use ___ for the blank)
- "options": array of 4 strings (for MCQ only, omit for fill/sentence)
- "correct": the correct answer string
- "explanation": brief explanation of why this is correct

For MCQ: test vocabulary meaning, collocations, or usage.
For fill-in: provide a sentence with ___ blank to fill.
For sentence: provide words to arrange into a correct sentence.

Prioritize testing weak words. Make questions challenging but fair for C1 level.`

  const exercises = await callGeminiJSON(prompt, 1500)

  if (!Array.isArray(exercises)) throw new Error('Invalid AI response')

  // Convert to step objects for the Lesson engine
  return exercises.map(ex => {
    if (ex.type === 'mcq' && ex.options?.length >= 2) {
      const correctIdx = ex.options.indexOf(ex.correct)
      const a = correctIdx >= 0 ? correctIdx : 0
      return {
        tp: 'mcq',
        q: { q: ex.question, o: ex.options, a },
        aiExplanation: ex.explanation,
        isAI: true,
      }
    }
    if (ex.type === 'fill') {
      return {
        tp: 'fill',
        f: { s: ex.question, a: ex.correct },
        l: { w: [] },
        aiExplanation: ex.explanation,
        isAI: true,
      }
    }
    if (ex.type === 'sentence') {
      return {
        tp: 'sentence',
        sentence: ex.correct,
        aiExplanation: ex.explanation,
        isAI: true,
      }
    }
    // Fallback to MCQ
    return {
      tp: 'mcq',
      q: { q: ex.question, o: ex.options || [ex.correct, 'N/A', 'N/A', 'N/A'], a: 0 },
      aiExplanation: ex.explanation,
      isAI: true,
    }
  })
}

/**
 * Generate AI exercises for specific selected words.
 * Creates brand-new, varied questions each time — testing words in different
 * contexts, with synonyms, antonyms, collocations, and real-world usage.
 */
export async function generateSelectedExercises(selectedTerms, count = 6) {
  // Gather definitions for context
  const termData = []
  for (const term of selectedTerms) {
    const lesson = ALL.find(l => l.w.some(w => w.t.toLowerCase() === term.toLowerCase()))
    const word = lesson?.w.find(w => w.t.toLowerCase() === term.toLowerCase())
    termData.push({
      term,
      definition: word?.d || '',
      example: word?.x || '',
    })
  }

  const termList = termData.map(t =>
    `"${t.term}" (${t.definition}${t.example ? `, e.g. "${t.example}"` : ''})`
  ).join('\n- ')

  const prompt = `You are a creative C1 English exercise generator. Generate ${count} BRAND NEW, UNIQUE exercises for these specific words/idioms:
- ${termList}

IMPORTANT: Create diverse, creative questions. Each exercise must test the word in a DIFFERENT way:
1. Test meaning in a new context (not the textbook definition)
2. Test collocations and word partnerships
3. Test synonyms or near-synonyms in context
4. Test the word in a real-world scenario (email, conversation, news)
5. Test common mistakes or confusing pairs
6. Test idiom variations or related expressions

Return a JSON array. Each exercise:
- "type": one of "mcq", "fill", "sentence"
- "question": the question (for fill-in use ___ for blank)
- "options": array of 4 strings (MCQ only)
- "correct": the correct answer
- "explanation": brief explanation with usage tip
- "testedTerm": which term this tests

Mix all 3 types. Make distractors plausible. Never repeat the same question pattern twice.`

  const exercises = await callGeminiJSON(prompt, 2000)
  if (!Array.isArray(exercises)) throw new Error('Invalid AI response')

  return exercises.map(ex => {
    if (ex.type === 'mcq' && ex.options?.length >= 2) {
      const correctIdx = ex.options.indexOf(ex.correct)
      const a = correctIdx >= 0 ? correctIdx : 0
      return {
        tp: 'mcq',
        q: { q: ex.question, o: ex.options, a },
        aiExplanation: ex.explanation,
        isAI: true,
      }
    }
    if (ex.type === 'fill') {
      return {
        tp: 'fill',
        f: { s: ex.question, a: ex.correct },
        l: { w: [] },
        aiExplanation: ex.explanation,
        isAI: true,
      }
    }
    if (ex.type === 'sentence') {
      return {
        tp: 'sentence',
        sentence: ex.correct,
        aiExplanation: ex.explanation,
        isAI: true,
      }
    }
    return {
      tp: 'mcq',
      q: { q: ex.question, o: ex.options || [ex.correct, 'N/A', 'N/A', 'N/A'], a: 0 },
      aiExplanation: ex.explanation,
      isAI: true,
    }
  })
}

/**
 * Generate random quiz exercises from completed lessons (no AI needed).
 */
export function generateQuizExercises(getLessonStars, type) {
  const completedLessons = ALL.filter(l => getLessonStars(l.id) > 0)
  if (completedLessons.length === 0) return []

  const pool = shuffle(completedLessons)
  const steps = []

  for (const l of pool) {
    if (type === 'fill') {
      if (l.fi) l.fi.forEach(f => steps.push({ tp: 'fill', f, l }))
    } else if (type === 'sentence') {
      if (l.w.length > 0) steps.push({ tp: 'sentence', sentence: l.w[~~(Math.random() * l.w.length)].x, l })
    } else {
      // Default: mix of mcq + fill
      l.mc.forEach(q => steps.push({ tp: 'mcq', q, l }))
      if (l.fi) l.fi.forEach(f => steps.push({ tp: 'fill', f, l }))
    }
  }
  return shuffle(steps).slice(0, 8)
}
