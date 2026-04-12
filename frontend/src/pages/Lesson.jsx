import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import { ALL, UNITS, PATH } from '../data'
import { shuffle, speak, confetti, xpFloat, SFX, similarity, tryCreateSR } from '../lib/utils'
import { callGemini } from '../lib/gemini'
import { generateAIExercises, generateSelectedExercises, generateQuizExercises } from '../lib/aiExercises'
import { useSearchParams } from 'react-router-dom'

// Step generators
function genDefToTerm(l) {
  const w = l.w[~~(Math.random() * l.w.length)]
  const others = ALL.filter(x => x.id !== l.id).flatMap(x => x.w).filter(x => x.t !== w.t)
  const wrong = shuffle(others).slice(0, 3).map(x => x.t)
  const opts = shuffle([w.t, ...wrong])
  return { tp: 'mcq', q: { q: `Which term means: "${w.d}"?`, o: opts, a: opts.indexOf(w.t) }, l }
}
function genTermToDef(l) {
  const w = l.w[~~(Math.random() * l.w.length)]
  const others = ALL.filter(x => x.id !== l.id).flatMap(x => x.w)
  const wrong = shuffle(others).slice(0, 3).map(x => x.d)
  const opts = shuffle([w.d, ...wrong])
  return { tp: 'mcq', q: { q: `What does "${w.t}" mean?`, o: opts, a: opts.indexOf(w.d) }, l }
}

function getSteps(i, exSet) {
  const l = ALL[i]
  let s = []
  if (exSet.intro) s.push({ tp: 'intro', l })
  if (exSet.listen) s.push({ tp: 'listen', l })
  if (exSet.mcq) l.mc.forEach(q => s.push({ tp: 'mcq', q, l }))
  if (exSet.fill && l.fi) l.fi.forEach(f => s.push({ tp: 'fill', f, l }))
  if (exSet.mcq) {
    shuffle([genDefToTerm, genTermToDef]).slice(0, 2).forEach(fn => {
      const st = fn(l)
      if (st) s.push(st)
    })
  }
  if (exSet.sentence && l.w.length > 0) s.push({ tp: 'sentence', sentence: l.w[~~(Math.random() * l.w.length)].x, l })
  if (exSet.match && l.w.length >= 2) s.push({ tp: 'match', l })
  if (s.length < 2) s = [{ tp: 'intro', l }, { tp: 'mcq', q: l.mc[0], l }]
  return s
}

export default function Lesson({ isReview, isDaily, isQuiz, isAIPractice, isSelectedPractice }) {
  const { index } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const {
    activeProfile, progress, exerciseSettings, completeLessonDB, completeReviewDB,
    updateProgress, addXP, trackWeakWord, getLessonStars,
  } = useProfile()

  const maxHearts = progress?.max_hearts || 3
  const [step, setStep] = useState(0)
  const [hearts, setHearts] = useState(maxHearts)
  const [mistakes, setMistakes] = useState([])
  const [steps, setSteps] = useState([])
  const [gameOver, setGameOver] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState(null)

  useEffect(() => {
    SFX.init()
    if (isSelectedPractice) {
      loadSelectedExercises()
      return
    }
    if (isAIPractice) {
      loadAIExercises()
      return
    }
    if (isQuiz) {
      loadQuizExercises()
      return
    }
    let s = []
    if (isReview) {
      // Review mode handled by parent routing
    } else if (isDaily) {
      loadDailyChallenge()
      return
    } else {
      const i = parseInt(index)
      s = getSteps(i, exerciseSettings)
    }
    setSteps(s)
  }, [index, isReview, isDaily, isQuiz, isAIPractice, isSelectedPractice])

  async function loadAIExercises() {
    setAiLoading(true)
    setAiError(null)
    try {
      const aiSteps = await generateAIExercises(activeProfile.id, getLessonStars, 5)
      setSteps(aiSteps)
    } catch (e) {
      setAiError(e.message)
      // Fallback to random exercises
      const pool = shuffle(ALL.filter(l => l.mc.length > 0))
      const s = []
      pool.slice(0, 5).forEach(l => l.mc.forEach(q => s.push({ tp: 'mcq', q, l })))
      setSteps(shuffle(s).slice(0, 5))
    }
    setAiLoading(false)
  }

  async function loadDailyChallenge() {
    setAiLoading(true)
    setAiError(null)
    try {
      const aiSteps = await generateAIExercises(activeProfile.id, getLessonStars, 5)
      setSteps(aiSteps)
    } catch {
      // Fallback to random exercises
      const pool = shuffle(ALL.filter(l => l.mc.length > 0))
      const s = []
      pool.slice(0, 5).forEach(l => l.mc.forEach(q => s.push({ tp: 'mcq', q, l })))
      setSteps(shuffle(s).slice(0, 6))
    }
    setAiLoading(false)
  }

  function loadQuizExercises() {
    const type = searchParams.get('type') // 'weak', 'fill', 'sentence', or null
    if (type === 'weak') {
      // Use AI for weak areas
      setAiLoading(true)
      generateAIExercises(activeProfile.id, getLessonStars, 6)
        .then(aiSteps => setSteps(aiSteps))
        .catch(() => {
          setSteps(generateQuizExercises(getLessonStars, null))
        })
        .finally(() => setAiLoading(false))
      return
    }
    const s = generateQuizExercises(getLessonStars, type)
    if (s.length === 0) {
      setAiError('Complete some lessons first to unlock quiz mode!')
    }
    setSteps(s)
  }

  async function loadSelectedExercises() {
    const key = `selected_words_${activeProfile.id}`
    let selectedTerms = []
    try {
      selectedTerms = JSON.parse(localStorage.getItem(key) || '[]')
    } catch { /* ignore */ }
    if (selectedTerms.length === 0) {
      setAiError('No words selected. Go to Library and select words to practice.')
      return
    }
    setAiLoading(true)
    setAiError(null)
    try {
      const aiSteps = await generateSelectedExercises(selectedTerms, Math.min(selectedTerms.length * 2, 8))
      setSteps(aiSteps)
    } catch (e) {
      setAiError('Could not generate exercises. Check your Gemini API key in Settings.')
    }
    setAiLoading(false)
  }

  const currentStep = steps[step]
  const totalSteps = steps.length
  const lessonTitle = isSelectedPractice ? '🎯 Selected Words' : isAIPractice ? '🤖 AI Practice' : isQuiz ? '🎲 Quiz' : isDaily ? '⚡ Daily Challenge' : isReview ? '🔄 Review' : (ALL[parseInt(index)]?.t || 'Lesson')
  const showAIBadge = (isDaily || isAIPractice || isSelectedPractice) && !aiError && steps.length > 0 && steps[0]?.isAI

  function loseHeart() {
    const h = hearts - 1
    setHearts(h)
    SFX.play('wrong')
    if (h <= 0) setTimeout(() => setGameOver(true), 600)
  }

  async function advance() {
    const nextStep = step + 1
    if (nextStep >= totalSteps) {
      // Complete!
      if (isDaily) {
        await updateProgress({ daily_done: true, daily_date: new Date().toDateString() })
        await addXP(30)
      } else if (!isReview && !isQuiz) {
        const i = parseInt(index)
        const l = ALL[i]
        const s = hearts === maxHearts ? 3 : hearts >= maxHearts - 1 ? 2 : 1
        if (s > getLessonStars(l.id)) await completeLessonDB(l.id, s)
        await addXP(20)
      } else {
        await addXP(25)
      }
      confetti()
      SFX.play('correct')
      navigate('/')
      return
    }
    setStep(nextStep)
  }

  if (gameOver) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 bg-gradient-to-b from-[#1a0000] to-[var(--color-dark-bg)]">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-[64px]">💔</motion.div>
        <div className="text-[22px] font-black text-[var(--color-accent-red)]">Out of hearts!</div>
        <div className="text-sm text-[#888] text-center">Mistakes help you learn!</div>
        {mistakes.length > 0 && (
          <div className="flex flex-col gap-2 w-full max-h-[180px] overflow-y-auto">
            {mistakes.slice(0, 5).map((m, i) => (
              <div key={i} className="bg-white/5 rounded-[14px] p-3 text-sm font-bold text-white">{m}</div>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-3 w-full mt-2">
          <button onClick={() => { setHearts(maxHearts); setStep(0); setMistakes([]); setGameOver(false) }}
            className="py-3.5 rounded-2xl text-[15px] font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] border-none w-full">
            Try Again 🔄
          </button>
          <button onClick={() => navigate('/')}
            className="py-3.5 rounded-2xl text-[15px] font-bold cursor-pointer bg-[var(--color-dark-border)] text-[#aaa] border-none w-full">
            Home 🏠
          </button>
        </div>
      </div>
    )
  }

  if (aiLoading) return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[var(--color-dark-bg)] gap-4">
      <div className="text-5xl animate-pulse">🤖</div>
      <div className="text-lg font-bold text-white">Generating exercises...</div>
      <div className="text-sm text-[#888]">AI is creating a personalized session</div>
    </div>
  )

  if (!currentStep) {
    if (aiError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[var(--color-dark-bg)] gap-4">
          <div className="text-5xl">😕</div>
          <div className="text-lg font-bold text-white text-center">{aiError}</div>
          <button onClick={() => navigate(-1)}
            className="py-3 px-8 rounded-2xl bg-[var(--color-accent)] text-[var(--color-dark-deep)] font-bold border-none cursor-pointer text-base">
            Go Back
          </button>
        </div>
      )
    }
    return null
  }

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <div className="bg-[var(--color-dark-bg)] px-4 py-3.5 flex items-center gap-3 border-b-[1.5px] border-[var(--color-dark-card)]">
        <button onClick={() => { if (confirm('Exit?')) navigate('/') }}
          className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-lg cursor-pointer flex items-center justify-center text-[#888] shrink-0">
          ✕
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-bold text-white">{lessonTitle}</span>
            {showAIBadge && (
              <span className="text-[9px] font-black bg-gradient-to-r from-[#7b1fa2] to-[#4a148c] text-white px-2 py-0.5 rounded-full">AI-Personalized</span>
            )}
          </div>
          <div className="text-[11px] text-[#555] mt-0.5">{step + 1}/{totalSteps}</div>
        </div>
        <div className="text-base tracking-wider">
          {'❤️'.repeat(hearts)}{'🖤'.repeat(maxHearts - hearts)}
        </div>
      </div>

      {/* Progress bar */}
      <div className="bg-[var(--color-dark-bg)] px-0 pb-0.5">
        <div className="h-2 bg-[var(--color-dark-card)] rounded-b overflow-hidden">
          <div className="h-full bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-light)] transition-[width] duration-500 rounded-r"
            style={{ width: `${(step / totalSteps) * 100}%` }} />
        </div>
      </div>

      {/* Step content */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5 pb-8">
        <StepRenderer
          key={step}
          step={currentStep}
          onCorrect={() => { SFX.play('correct'); addXP(5); xpFloat(5) }}
          onWrong={(q) => { mistakes.push(q); trackWeakWord(q); loseHeart() }}
          onAdvance={advance}
          heartsLeft={hearts}
        />
      </div>
    </div>
  )
}

function StepRenderer({ step, onCorrect, onWrong, onAdvance, heartsLeft }) {
  switch (step.tp) {
    case 'intro': return <IntroStep step={step} onAdvance={onAdvance} />
    case 'listen': return <ListenStep step={step} onAdvance={onAdvance} />
    case 'mcq': case 'mcq_rev': return <McqStep step={step} onCorrect={onCorrect} onWrong={onWrong} onAdvance={onAdvance} heartsLeft={heartsLeft} />
    case 'fill': return <FillStep step={step} onCorrect={onCorrect} onWrong={onWrong} onAdvance={onAdvance} heartsLeft={heartsLeft} />
    case 'sentence': return <SentenceStep step={step} onCorrect={onCorrect} onWrong={onWrong} onAdvance={onAdvance} heartsLeft={heartsLeft} />
    case 'match': return <MatchStep step={step} onCorrect={onCorrect} onAdvance={onAdvance} />
    default: return <McqStep step={step} onCorrect={onCorrect} onWrong={onWrong} onAdvance={onAdvance} heartsLeft={heartsLeft} />
  }
}

function IntroStep({ step, onAdvance }) {
  const { l } = step
  useEffect(() => { if (l.w[0]) speak(l.w[0].x) }, [])
  return (
    <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col gap-3">
      <div className="text-base font-bold text-white text-center">{l.em} {l.t}</div>
      {l.w.map((w, i) => (
        <div key={i} onClick={() => { speak(w.x); SFX.play('click') }}
          className="bg-[var(--color-dark-card)] rounded-[22px] p-5 shadow-[0_2px_16px_rgba(0,0,0,.2)] border-[1.5px] border-[var(--color-dark-border)] cursor-pointer">
          <div className="text-lg font-black text-[var(--color-accent-light)] mb-2">{w.t}</div>
          <div className="text-sm text-[#888] mb-2.5">📖 {w.d}</div>
          <div className="bg-[var(--color-dark-input)] rounded-2xl p-3.5 border border-[var(--color-dark-border)]">
            <div className="text-[15px] font-bold text-[#ccc] leading-relaxed">"{w.x}"</div>
          </div>
        </div>
      ))}
      {l.gr && (
        <div className="text-[13px] text-[#ccc] bg-gradient-to-br from-[#1a1a3a] to-[var(--color-dark-input)] border-[1.5px] border-[#3a3a5a] rounded-[14px] p-3.5 leading-[1.8]"
          dangerouslySetInnerHTML={{ __html: `<div class="text-sm font-black text-[var(--color-accent-gold)] mb-1.5">📐 Grammar Note</div>${l.gr}` }} />
      )}
      <button onClick={onAdvance}
        className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] border-none mt-2">
        Continue →
      </button>
    </motion.div>
  )
}

function ListenStep({ step, onAdvance }) {
  const { l } = step
  return (
    <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col gap-3">
      <div className="text-base font-bold text-white text-center">🔊 Tap to listen</div>
      {l.w.map((w, i) => (
        <div key={i} onClick={() => { speak(w.x); SFX.play('click') }}
          className="flex items-center gap-3.5 bg-[var(--color-dark-card)] rounded-2xl p-3.5 cursor-pointer border-2 border-[var(--color-dark-border)] active:border-[var(--color-accent)]">
          <span className="text-[28px] shrink-0">🔊</span>
          <div className="flex-1">
            <div className="text-[15px] font-bold text-white">{w.t}</div>
            <div className="text-xs text-[#888] mt-0.5">{w.d}</div>
          </div>
        </div>
      ))}
      <div onClick={onAdvance}
        className="bg-[var(--color-dark-border)] border-[1.5px] border-[#3a3a5a] rounded-xl p-2 text-xs font-bold text-[var(--color-accent-orange)] cursor-pointer text-center mt-2">
        🔇 Can't listen now — skip
      </div>
      <button onClick={onAdvance}
        className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] border-none">
        Continue →
      </button>
    </motion.div>
  )
}

function AIExplanation({ question, userAnswer, correctAnswer }) {
  const [explanation, setExplanation] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    callGemini(
      `The student answered a C1 English question wrong.
Question: "${question}"
Student chose: "${userAnswer}"
Correct answer: "${correctAnswer}"

Give a brief (2-3 sentences) explanation of why the correct answer is right and why the student's choice was wrong. Be encouraging. No markdown.`,
      200
    ).then(text => { if (!cancelled) setExplanation(text) })
      .catch(() => { if (!cancelled) setExplanation(null) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  if (loading) return (
    <div className="bg-[#1a1a3a] rounded-2xl p-3.5 border border-[#3a3a5a] text-sm text-[#888] animate-pulse">
      🤖 Generating explanation...
    </div>
  )
  if (!explanation) return null

  return (
    <div className="bg-gradient-to-br from-[#1a1a3a] to-[#0d0d2b] rounded-2xl p-4 border border-[#3a3a5a]">
      <div className="text-[11px] font-bold text-[var(--color-accent-gold)] mb-1.5">💡 AI Explanation</div>
      <div className="text-[13px] text-[#ccc] leading-relaxed">{explanation}</div>
    </div>
  )
}

function McqStep({ step, onCorrect, onWrong, onAdvance, heartsLeft }) {
  const { q } = step
  const [done, setDone] = useState(false)
  const [selected, setSelected] = useState(null)
  const [wasWrong, setWasWrong] = useState(false)

  function handleSelect(i) {
    if (done) return
    setDone(true)
    setSelected(i)
    if (i === q.a) {
      onCorrect()
    } else {
      setWasWrong(true)
      onWrong(q.q)
    }
  }

  return (
    <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col gap-3">
      {step.tp === 'mcq_rev' && <div className="text-base font-bold text-white text-center">🔄 Review Question</div>}
      <div className="bg-[var(--color-dark-card)] rounded-[22px] p-5 border-[1.5px] border-[var(--color-dark-border)] text-center">
        <div className="text-base font-bold text-white leading-relaxed">{q.q}</div>
      </div>
      <div className={`grid gap-2.5 ${q.o.length <= 2 ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {q.o.map((o, i) => {
          let cls = 'border-[var(--color-dark-border)] bg-[var(--color-dark-card)] text-white'
          if (done && i === q.a) cls = 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent-light)]'
          if (done && i === selected && i !== q.a) cls = 'border-[var(--color-accent-red)] bg-[var(--color-accent-red)]/10 text-[#ff6b6b]'
          return (
            <button key={i} onClick={() => handleSelect(i)} disabled={done}
              className={`py-3.5 px-2.5 border-[2.5px] rounded-2xl text-[13px] font-bold cursor-pointer text-center shadow-[0_3px_0_var(--color-dark-bg)] transition-all ${cls} ${q.o.length <= 2 ? 'col-span-full' : ''}`}>
              {o}
            </button>
          )
        })}
      </div>
      {done && wasWrong && heartsLeft > 0 && (
        <AIExplanation question={q.q} userAnswer={q.o[selected]} correctAnswer={q.o[q.a]} />
      )}
      {done && heartsLeft > 0 && (
        <button onClick={onAdvance}
          className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] border-none mt-2">
          Next →
        </button>
      )}
    </motion.div>
  )
}

function FillStep({ step, onCorrect, onWrong, onAdvance, heartsLeft }) {
  const { f, l } = step
  const [value, setValue] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [done, setDone] = useState(false)
  const [status, setStatus] = useState(null)
  const [wasWrong, setWasWrong] = useState(false)
  const [lastAttempt, setLastAttempt] = useState('')

  // Replace all consecutive ___ with a single placeholder marker
  const cleaned = f.s.replace(/(___ ?)+/g, '___BLANK___')
  const parts = cleaned.split('___BLANK___')

  function check() {
    const v = value.trim().toLowerCase().replace(/['']/g, "'")
    const a = f.a.toLowerCase().replace(/['']/g, "'")
    if (v === a) {
      setDone(true)
      setStatus('ok')
      onCorrect()
      xpFloat(10)
    } else {
      const att = attempts + 1
      setAttempts(att)
      setStatus('wrong')
      setTimeout(() => setStatus(null), 400)
      if (att >= 2) {
        setDone(true)
        setLastAttempt(value.trim())
        setValue(f.a)
        setStatus('ok')
        setWasWrong(true)
        onWrong(f.a)
      }
    }
  }

  return (
    <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col gap-3">
      <div className="text-base font-bold text-white text-center">✏️ Fill in the blank</div>

      {/* Show which term is being tested */}
      <div className="bg-gradient-to-br from-[#1a1a3a] to-[var(--color-dark-input)] border-[1.5px] border-[#3a3a5a] rounded-[14px] p-3 text-center">
        <div className="text-[11px] text-[#666] font-bold mb-1">Use one of these terms:</div>
        <div className="flex flex-wrap gap-2 justify-center">
          {l.w.map((w, i) => (
            <span key={i} className="text-[13px] font-black text-[var(--color-accent-blue)] bg-[var(--color-dark-border)] rounded-lg px-2.5 py-1">
              {w.t}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-[var(--color-dark-card)] rounded-[22px] p-6 border-[1.5px] border-[var(--color-dark-border)]">
        <div className="text-[13px] text-[#666] font-bold mb-3">Complete the sentence:</div>
        <div className="text-[18px] font-bold text-white leading-[2.2]">
          {parts[0]}
          <span className={`inline-block border-b-[3px] min-w-[100px] px-2 mx-1 font-black text-center ${
            done ? 'border-[var(--color-accent)] text-[var(--color-accent-light)]' : 'border-[var(--color-accent-blue)] text-[var(--color-accent-blue)]'
          }`}>
            {done ? f.a : '...'}
          </span>
          {parts[1] || ''}
        </div>
      </div>

      <div className="flex gap-2.5">
        <input
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && check()}
          placeholder="Type the missing words..."
          disabled={done}
          className={`flex-1 border-[2.5px] rounded-[14px] py-3 px-4 text-[15px] font-bold outline-none bg-[var(--color-dark-bg)] text-white ${
            status === 'ok' ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent-light)]'
              : status === 'wrong' ? 'border-[var(--color-accent-red)] bg-[var(--color-accent-red)]/10 animate-[shake_.3s_ease]'
              : 'border-[var(--color-dark-border)] focus:border-[var(--color-accent)]'
          }`}
          autoFocus
        />
        {!done && (
          <button onClick={check}
            className="py-3 px-5 bg-[var(--color-accent)] text-[var(--color-dark-deep)] border-none rounded-[14px] text-[15px] font-bold cursor-pointer shadow-[0_4px_0_#009973]">
            Check ✓
          </button>
        )}
      </div>
      {done && wasWrong && heartsLeft > 0 && (
        <AIExplanation
          question={f.s.replace(/(___ ?)+/g, '___')}
          userAnswer={lastAttempt}
          correctAnswer={f.a}
        />
      )}
      {done && heartsLeft > 0 && (
        <button onClick={onAdvance}
          className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] border-none mt-2">
          Next →
        </button>
      )}
    </motion.div>
  )
}

function SentenceStep({ step, onCorrect, onWrong, onAdvance, heartsLeft }) {
  const { sentence } = step
  const words = sentence.replace(/[.!?,;:'"]/g, '').split(/\s+/)
  const [shuffled] = useState(() => shuffle(words.slice()))
  const [placed, setPlaced] = useState([])
  const [used, setUsed] = useState(new Set())
  const [done, setDone] = useState(false)
  const [status, setStatus] = useState(null)
  const [wasWrong, setWasWrong] = useState(false)
  const [userAttempt, setUserAttempt] = useState('')

  function addWord(w, idx) {
    if (used.has(idx)) return
    setPlaced(prev => [...prev, { w, idx }])
    setUsed(prev => new Set([...prev, idx]))
  }

  function removeWord(placedIdx) {
    const item = placed[placedIdx]
    setPlaced(prev => prev.filter((_, i) => i !== placedIdx))
    setUsed(prev => { const n = new Set(prev); n.delete(item.idx); return n })
  }

  function check() {
    if (placed.map(p => p.w).join(' ').toLowerCase() === words.join(' ').toLowerCase()) {
      setDone(true)
      setStatus('correct')
      onCorrect()
      xpFloat(10)
    } else {
      setStatus('wrong')
      setWasWrong(true)
      setUserAttempt(placed.map(p => p.w).join(' '))
      setTimeout(() => setStatus(null), 500)
      onWrong(sentence)
      setDone(true)
    }
  }

  return (
    <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col gap-3">
      <div className="text-base font-bold text-white text-center">🔨 Arrange words</div>
      <div className={`min-h-[56px] border-[2.5px] border-dashed rounded-2xl p-2.5 flex flex-wrap gap-1.5 ${
        status === 'correct' ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/5'
          : status === 'wrong' ? 'border-[var(--color-accent-red)] bg-[var(--color-accent-red)]/5'
          : 'border-[#333]'
      }`}>
        {placed.map((p, i) => (
          <span key={i} onClick={() => !done && removeWord(i)}
            className="py-1.5 px-3 bg-[var(--color-accent-blue)] text-[var(--color-dark-deep)] rounded-[10px] text-[13px] font-bold cursor-pointer">
            {p.w}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 justify-center py-2">
        {shuffled.map((w, i) => (
          <span key={i} onClick={() => !done && addWord(w, i)}
            className={`py-2 px-3.5 bg-[var(--color-dark-border)] border-2 border-[#3a3a5a] rounded-xl text-[13px] font-bold text-white cursor-pointer transition-all active:scale-95 ${
              used.has(i) ? 'opacity-25 pointer-events-none' : ''
            }`}>
            {w}
          </span>
        ))}
      </div>
      {!done && (
        <button onClick={check}
          className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] border-none">
          Check ✓
        </button>
      )}
      {done && status === 'wrong' && (
        <div className="bg-[var(--color-dark-card)] rounded-[22px] p-5 border-[1.5px] border-[var(--color-dark-border)]">
          <div className="text-[var(--color-accent-light)] font-bold">Correct: {sentence}</div>
        </div>
      )}
      {done && wasWrong && heartsLeft > 0 && (
        <AIExplanation
          question="Arrange the words into the correct sentence"
          userAnswer={userAttempt}
          correctAnswer={sentence}
        />
      )}
      {done && heartsLeft > 0 && (
        <button onClick={onAdvance}
          className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] border-none mt-2">
          Next →
        </button>
      )}
    </motion.div>
  )
}

function MatchStep({ step, onCorrect, onAdvance }) {
  const { l } = step
  const terms = l.w.slice(0, 4)
  const [items] = useState(() => [
    ...shuffle(terms.map(w => ({ text: w.t, type: 't', pair: w.t }))),
    ...shuffle(terms.map(w => ({ text: w.d, type: 'd', pair: w.t }))),
  ])
  const [selected, setSelected] = useState(null)
  const [matched, setMatched] = useState(new Set())
  const [wrongPair, setWrongPair] = useState(null)

  function handleClick(idx) {
    const item = items[idx]
    if (matched.has(item.pair + item.type)) return

    if (selected === null) {
      setSelected(idx)
    } else if (selected === idx) {
      setSelected(null)
    } else {
      const prev = items[selected]
      if (prev.pair === item.pair && prev.type !== item.type) {
        setMatched(m => new Set([...m, prev.pair + prev.type, item.pair + item.type]))
        SFX.play('correct')
        setSelected(null)
        if (matched.size + 2 >= terms.length * 2) {
          onCorrect()
          xpFloat(10)
        }
      } else {
        setWrongPair([selected, idx])
        SFX.play('wrong')
        setTimeout(() => { setWrongPair(null); setSelected(null) }, 500)
      }
    }
  }

  const allMatched = matched.size >= terms.length * 2

  return (
    <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col gap-3">
      <div className="text-base font-bold text-white text-center">🔗 Match terms</div>
      <div className="grid grid-cols-2 gap-2">
        {items.map((item, i) => {
          const isMatched = matched.has(item.pair + item.type)
          const isSel = selected === i
          const isWrong = wrongPair?.includes(i)
          return (
            <button key={i} onClick={() => handleClick(i)}
              className={`py-3 px-2 border-[2.5px] rounded-[14px] text-xs font-bold text-white cursor-pointer text-center transition-all min-h-[48px] flex items-center justify-center ${
                isMatched ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)] opacity-50 pointer-events-none'
                  : isSel ? 'border-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/10 text-[var(--color-accent-blue)]'
                  : isWrong ? 'border-[var(--color-accent-red)] animate-[shake_.4s_ease]'
                  : 'border-[var(--color-dark-border)] bg-[var(--color-dark-card)]'
              }`}>
              {item.text}
            </button>
          )
        })}
      </div>
      {allMatched && (
        <button onClick={onAdvance}
          className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] border-none mt-2">
          Next →
        </button>
      )}
    </motion.div>
  )
}
