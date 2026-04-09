import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import { ALL } from '../data'
import { supabase } from '../lib/supabase'
import { callGemini } from '../lib/gemini'
import { speak, shuffle } from '../lib/utils'

export default function Flashcards() {
  const navigate = useNavigate()
  const { activeProfile, getLessonStars } = useProfile()
  const [customVocab, setCustomVocab] = useState([])
  const [masteryMap, setMasteryMap] = useState({})
  const [weakWords, setWeakWords] = useState([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [hint, setHint] = useState('')
  const [loadingHint, setLoadingHint] = useState(false)
  const [sessionStats, setSessionStats] = useState({ seen: 0, ratings: [] })
  const [showSummary, setShowSummary] = useState(false)

  useEffect(() => {
    loadData()
  }, [activeProfile])

  async function loadData() {
    const [{ data: cv }, { data: vm }, { data: ww }] = await Promise.all([
      supabase.from('custom_vocab').select('*').eq('profile_id', activeProfile.id),
      supabase.from('vocab_mastery').select('term, mastery').eq('profile_id', activeProfile.id),
      supabase.from('weak_words').select('term, mistake_count').eq('profile_id', activeProfile.id),
    ])
    setCustomVocab(cv || [])
    const mm = {}
    ;(vm || []).forEach(r => { mm[r.term] = r.mastery })
    setMasteryMap(mm)
    setWeakWords(ww || [])
  }

  const cards = useMemo(() => {
    const learnedTerms = ALL
      .filter(l => getLessonStars(l.id) > 0)
      .flatMap(l => l.w.map(w => ({ term: w.t, definition: w.d, example: w.x })))

    const customTerms = customVocab.map(c => ({
      term: c.term, definition: c.definition, example: c.example || '', grammar: c.grammar_note || '',
    }))

    const all = [...learnedTerms, ...customTerms]

    // Deduplicate by term
    const seen = new Set()
    const unique = all.filter(c => {
      if (seen.has(c.term.toLowerCase())) return false
      seen.add(c.term.toLowerCase())
      return true
    })

    // Sort: weak words first, then low mastery, then shuffle the rest
    const weakSet = new Set(weakWords.map(w => w.term.toLowerCase()))
    return unique.sort((a, b) => {
      const aWeak = weakSet.has(a.term.toLowerCase()) ? 0 : 1
      const bWeak = weakSet.has(b.term.toLowerCase()) ? 0 : 1
      if (aWeak !== bWeak) return aWeak - bWeak
      const aM = masteryMap[a.term] || 0
      const bM = masteryMap[b.term] || 0
      if (aM !== bM) return aM - bM
      return Math.random() - 0.5
    })
  }, [customVocab, masteryMap, weakWords, getLessonStars])

  const card = cards[index]

  async function getHint() {
    if (loadingHint || hint) return
    setLoadingHint(true)
    try {
      const text = await callGemini(
        `Give a one-sentence hint for the English term "${card.term}" without using the word itself. C1 level. Just the hint, no extra text.`,
        100
      )
      setHint(text)
    } catch {
      setHint('Hint unavailable')
    }
    setLoadingHint(false)
  }

  async function rate(confidence) {
    // confidence: 1 = hard, 2 = okay, 3 = easy
    const currentMastery = masteryMap[card.term] || 0
    const delta = confidence === 1 ? -1 : confidence === 2 ? 1 : 2
    const newMastery = Math.max(0, Math.min(10, currentMastery + delta))

    await supabase.from('vocab_mastery').upsert(
      { profile_id: activeProfile.id, term: card.term, mastery: newMastery },
      { onConflict: 'profile_id,term' }
    )

    setMasteryMap(prev => ({ ...prev, [card.term]: newMastery }))
    setSessionStats(prev => ({
      seen: prev.seen + 1,
      ratings: [...prev.ratings, { term: card.term, confidence, mastery: newMastery }],
    }))

    // Next card
    setFlipped(false)
    setHint('')
    if (index + 1 >= cards.length) {
      setShowSummary(true)
    } else {
      setIndex(prev => prev + 1)
    }
  }

  if (cards.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[var(--color-dark-bg)]">
        <div className="text-5xl mb-4">🃏</div>
        <div className="text-lg font-bold text-white mb-2">No cards yet</div>
        <div className="text-sm text-[#888] text-center mb-4">Complete lessons or add custom words to start flashcards</div>
        <button onClick={() => navigate('/library')}
          className="py-3 px-6 rounded-2xl bg-[var(--color-accent)] text-[var(--color-dark-deep)] font-bold border-none cursor-pointer">
          Back to Library
        </button>
      </div>
    )
  }

  if (showSummary) {
    const hard = sessionStats.ratings.filter(r => r.confidence === 1).length
    const okay = sessionStats.ratings.filter(r => r.confidence === 2).length
    const easy = sessionStats.ratings.filter(r => r.confidence === 3).length
    const weakest = sessionStats.ratings
      .filter(r => r.confidence === 1)
      .map(r => r.term)
      .slice(0, 5)

    return (
      <div className="flex-1 flex flex-col bg-[var(--color-dark-bg)]">
        <div className="bg-[#0a2440] text-white px-4 py-3.5 flex items-center gap-2.5">
          <button onClick={() => navigate('/library')} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-lg cursor-pointer flex items-center justify-center text-[#888]">←</button>
          <div className="flex-1 text-[17px] font-bold">Session Complete!</div>
        </div>
        <div className="flex-1 p-5 flex flex-col gap-4 items-center justify-center">
          <div className="text-5xl">🎉</div>
          <div className="text-2xl font-black text-white">{sessionStats.seen} Cards Reviewed</div>
          <div className="flex gap-4 mt-2">
            <div className="bg-red-900/30 rounded-2xl p-4 text-center">
              <div className="text-2xl font-bold text-red-400">{hard}</div>
              <div className="text-xs text-red-300">Hard</div>
            </div>
            <div className="bg-yellow-900/30 rounded-2xl p-4 text-center">
              <div className="text-2xl font-bold text-yellow-400">{okay}</div>
              <div className="text-xs text-yellow-300">Okay</div>
            </div>
            <div className="bg-green-900/30 rounded-2xl p-4 text-center">
              <div className="text-2xl font-bold text-green-400">{easy}</div>
              <div className="text-xs text-green-300">Easy</div>
            </div>
          </div>
          {weakest.length > 0 && (
            <div className="mt-4 bg-[var(--color-dark-card)] rounded-2xl p-4 w-full max-w-xs border border-[var(--color-dark-border)]">
              <div className="text-sm font-bold text-red-400 mb-2">Focus on these:</div>
              {weakest.map(w => (
                <div key={w} className="text-sm text-white py-1">{w}</div>
              ))}
            </div>
          )}
          <button onClick={() => { setIndex(0); setFlipped(false); setHint(''); setSessionStats({ seen: 0, ratings: [] }); setShowSummary(false) }}
            className="mt-4 py-3 px-8 rounded-2xl bg-[var(--color-accent)] text-[var(--color-dark-deep)] font-bold border-none cursor-pointer text-base">
            Start Again
          </button>
          <button onClick={() => navigate('/library')}
            className="py-3 px-8 rounded-2xl bg-[var(--color-dark-card)] text-[#888] font-bold border-none cursor-pointer text-base">
            Back to Library
          </button>
        </div>
      </div>
    )
  }

  const currentMastery = masteryMap[card.term] || 0

  return (
    <div className="flex-1 flex flex-col bg-[var(--color-dark-bg)]">
      {/* Header */}
      <div className="bg-[#0a2440] text-white px-4 py-3.5 flex items-center gap-2.5">
        <button onClick={() => navigate('/library')} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-lg cursor-pointer flex items-center justify-center text-[#888]">←</button>
        <div className="flex-1 text-[17px] font-bold">🃏 Flashcards</div>
        <div className="text-sm text-[#888]">{index + 1}/{cards.length}</div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-[var(--color-dark-border)]">
        <div className="h-full bg-[var(--color-accent)] transition-all duration-300" style={{ width: `${((index + 1) / cards.length) * 100}%` }} />
      </div>

      {/* Card */}
      <div className="flex-1 flex flex-col items-center justify-center p-5 gap-4">
        <div onClick={() => { if (!flipped) setFlipped(true) }}
          className="w-full max-w-xs aspect-[3/4] perspective-[800px] cursor-pointer">
          <AnimatePresence mode="wait">
            {!flipped ? (
              <motion.div key="front" initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} exit={{ rotateY: -90 }}
                transition={{ duration: 0.3 }}
                className="w-full h-full bg-gradient-to-br from-[#1a1a3e] to-[#0d0d2b] rounded-3xl border-2 border-[var(--color-accent)]/30 flex flex-col items-center justify-center p-6 shadow-lg">
                <div className="text-sm text-[var(--color-accent)]/60 mb-4 font-bold">TAP TO REVEAL</div>
                <div className="text-2xl font-black text-white text-center">{card.term}</div>
                <div className="mt-3 flex items-center gap-1">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className={`w-2 h-2 rounded-full ${i < currentMastery ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-dark-border)]'}`} />
                  ))}
                </div>
                <button onClick={(e) => { e.stopPropagation(); speak(card.term) }}
                  className="mt-4 text-2xl bg-transparent border-none cursor-pointer">🔊</button>
              </motion.div>
            ) : (
              <motion.div key="back" initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} exit={{ rotateY: -90 }}
                transition={{ duration: 0.3 }}
                className="w-full h-full bg-gradient-to-br from-[#0d2440] to-[#0a1a30] rounded-3xl border-2 border-[var(--color-accent-blue)]/30 flex flex-col items-center justify-center p-6 shadow-lg overflow-y-auto">
                <div className="text-lg font-black text-[var(--color-accent-light)] mb-2 text-center">{card.term}</div>
                <div className="text-sm text-white text-center leading-relaxed">{card.definition}</div>
                {card.example && (
                  <div className="text-xs text-[#888] text-center mt-3 italic">"{card.example}"</div>
                )}
                {card.grammar && (
                  <div className="text-[11px] text-[var(--color-accent)]/70 text-center mt-2">{card.grammar}</div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Hint */}
        {!flipped && (
          <button onClick={getHint} disabled={loadingHint}
            className="py-2 px-5 rounded-xl bg-[var(--color-dark-card)] text-[var(--color-accent)] border border-[var(--color-accent)]/20 text-sm font-bold cursor-pointer disabled:opacity-50">
            {loadingHint ? 'Thinking...' : hint ? hint : '💡 AI Hint'}
          </button>
        )}

        {/* Rating buttons */}
        {flipped && (
          <div className="flex gap-3 w-full max-w-xs">
            <button onClick={() => rate(1)}
              className="flex-1 py-3 rounded-2xl bg-red-900/40 text-red-300 font-bold border border-red-800/40 cursor-pointer text-sm">
              Hard
            </button>
            <button onClick={() => rate(2)}
              className="flex-1 py-3 rounded-2xl bg-yellow-900/40 text-yellow-300 font-bold border border-yellow-800/40 cursor-pointer text-sm">
              Okay
            </button>
            <button onClick={() => rate(3)}
              className="flex-1 py-3 rounded-2xl bg-green-900/40 text-green-300 font-bold border border-green-800/40 cursor-pointer text-sm">
              Easy
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
