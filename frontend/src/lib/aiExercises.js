import { callGeminiJSON } from './gemini'
import { supabase } from './supabase'
import { ALL } from '../data'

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
