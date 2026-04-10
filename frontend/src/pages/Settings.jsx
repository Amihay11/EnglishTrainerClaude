import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import { ALL, UNITS, ACHIEVEMENT_DEFS } from '../data'
import { callGemini, getApiKey, saveApiKey, testGeminiKey } from '../lib/gemini'
import { formatAI } from '../lib/utils'
import { supabase } from '../lib/supabase'
import BottomNav from '../components/BottomNav'

export default function Settings() {
  const navigate = useNavigate()
  const {
    activeProfile, progress, exerciseSettings, completedCount, totalStars,
    updateProgress, updateExerciseSettingsDB, getLessonStars,
  } = useProfile()

  const [report, setReport] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [weakWords, setWeakWords] = useState([])
  const [vocabMastery, setVocabMastery] = useState([])
  const [gemKeyInput, setGemKeyInput] = useState(getApiKey)
  const [keyStatus, setKeyStatus] = useState(getApiKey() ? 'saved' : '')

  const xp = progress?.xp || 0
  const streak = progress?.streak || 0
  const chatMsgs = progress?.chat_msgs || 0
  const writes = progress?.writes || 0
  const maxHearts = progress?.max_hearts || 3
  const earnedAchs = [] // Would be loaded from DB

  useEffect(() => {
    if (!activeProfile) return
    Promise.all([
      supabase.from('weak_words').select('term, mistake_count').eq('profile_id', activeProfile.id).order('mistake_count', { ascending: false }).limit(15),
      supabase.from('vocab_mastery').select('term, mastery').eq('profile_id', activeProfile.id).order('mastery').limit(20),
    ]).then(([ww, vm]) => {
      setWeakWords(ww.data || [])
      setVocabMastery(vm.data || [])
    })
  }, [activeProfile])

  async function adjustHearts(delta) {
    const newVal = Math.max(1, Math.min(10, maxHearts + delta))
    await updateProgress({ max_hearts: newVal })
  }

  async function generateReport() {
    setReportLoading(true)
    try {
      // Build detailed context
      const completedLessons = ALL.filter(l => getLessonStars(l.id) > 0)
      const perfectLessons = ALL.filter(l => getLessonStars(l.id) === 3).length
      const unitProgress = UNITS.map(u => {
        const done = u.ls.filter(l => getLessonStars(l.id) > 0).length
        return `${u.n}: ${done}/${u.ls.length}`
      }).join(', ')

      const weakList = weakWords.slice(0, 10).map(w => `${w.term} (${w.mistake_count} mistakes)`).join(', ')
      const lowMastery = vocabMastery.filter(v => v.mastery < 4).slice(0, 10).map(v => `${v.term} (mastery ${v.mastery}/10)`).join(', ')

      const text = await callGemini(
        `Analyze this C1 English learner's progress in detail:

STATS:
- Lessons completed: ${completedCount}/${ALL.length} (${perfectLessons} with perfect 3-star scores)
- XP: ${xp}, Level: ${Math.floor(xp / 200) + 1}
- Streak: ${streak} days
- Writing exercises: ${writes}, Chat messages: ${chatMsgs}

UNIT PROGRESS: ${unitProgress}

WEAK WORDS (most mistakes): ${weakList || 'None yet'}
LOW MASTERY VOCABULARY: ${lowMastery || 'None yet'}

Generate a comprehensive, personalized report with these sections:
1) **Overall Assessment** — where are they in their C1 journey?
2) **Strengths** — what specific areas are they excelling in?
3) **Weak Areas** — based on weak words and low mastery vocab, what patterns do you see? (word types, grammar areas, etc.)
4) **Specific Recommendations** — targeted exercises for their weak areas
5) **Study Plan** — a concrete daily/weekly plan
6) **Goals** — 3 achievable goals for the next 2 weeks

Be specific, encouraging, and reference their actual weak words in recommendations.`, 1500)
      setReport(text)
    } catch (e) {
      setReport('❌ ' + e.message)
    }
    setReportLoading(false)
  }

  async function handleSaveKey() {
    const key = gemKeyInput.trim()
    if (!key) return
    setKeyStatus('testing')
    try {
      await testGeminiKey(key)
      saveApiKey(key)
      setKeyStatus('saved')
    } catch (e) {
      setKeyStatus('error')
    }
  }

  async function resetProgress() {
    if (!confirm('Delete all progress? This cannot be undone.')) return
    // Reset progress table but keep profile
    await updateProgress({
      xp: 0, streak: 0, last_day: null, daily_date: null, daily_done: false,
      chat_msgs: 0, writes: 0, revs: 0, fc_done: 0,
    })
    // Delete lesson completions
    await supabase.from('lesson_completion').delete().eq('profile_id', activeProfile.id)
    await supabase.from('review_completion').delete().eq('profile_id', activeProfile.id)
    await supabase.from('vocab_mastery').delete().eq('profile_id', activeProfile.id)
    await supabase.from('weak_words').delete().eq('profile_id', activeProfile.id)
    await supabase.from('chat_history').delete().eq('profile_id', activeProfile.id)
    navigate('/')
  }

  const EXERCISE_TYPES = [
    { k: 'intro', n: '📖 Intro' },
    { k: 'listen', n: '🔊 Listen' },
    { k: 'mcq', n: '❓ MCQ' },
    { k: 'fill', n: '✏️ Fill' },
    { k: 'dictation', n: '🎧 Dictation' },
    { k: 'sentence', n: '🔨 Sentences' },
    { k: 'speak', n: '🎤 Speaking' },
    { k: 'match', n: '🔗 Match' },
  ]

  return (
    <div className="flex-1 flex flex-col">
      <div className="bg-[#0a2440] text-white px-4 py-3.5 flex items-center gap-2.5">
        <button onClick={() => navigate('/')} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-lg cursor-pointer flex items-center justify-center text-[#888]">←</button>
        <div className="flex-1 text-[17px] font-bold">⚙️ More</div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 pb-24">
        {/* Stats */}
        <div className="bg-[var(--color-dark-card)] rounded-[20px] p-5 border-[1.5px] border-[var(--color-dark-border)]">
          <div className="text-[13px] font-bold text-[#666] mb-3.5">📊 Stats</div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { n: completedCount, l: 'Lessons' },
              { n: xp, l: 'XP' },
              { n: totalStars, l: 'Stars' },
              { n: chatMsgs, l: 'Chat' },
            ].map(s => (
              <div key={s.l} className="bg-[var(--color-dark-input)] rounded-[14px] p-3.5 text-center border-[1.5px] border-[var(--color-dark-border)]">
                <div className="text-[28px] font-black text-[var(--color-accent)]">{s.n}</div>
                <div className="text-[11px] text-[#555] mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Report */}
        <div onClick={!reportLoading ? generateReport : undefined}
          className="bg-gradient-to-br from-[#7b1fa2] to-[#4a148c] rounded-[18px] p-3.5 flex items-center gap-3 cursor-pointer shadow-md">
          <span className="text-[32px]">🤖</span>
          <div className="flex-1 text-white">
            <div className="text-sm font-black">AI Progress Report</div>
            <div className="text-[11px] opacity-70">Personalized analysis</div>
          </div>
          <div className="bg-white/20 rounded-[14px] py-1.5 px-3.5 text-[13px] font-black text-white">→</div>
        </div>

        {reportLoading && (
          <div className="bg-[var(--color-dark-card)] rounded-[22px] p-6 border-[1.5px] border-[#7b1fa2]/40 text-center">
            <div className="text-4xl animate-pulse mb-3">🤖</div>
            <div className="text-sm font-bold text-white">Analyzing your progress...</div>
            <div className="text-xs text-[#888] mt-1">This may take a few seconds</div>
          </div>
        )}
        {report && (
          <div className="flex flex-col gap-3">
            <div className="bg-[var(--color-dark-card)] rounded-[22px] p-5 border-[1.5px] border-[var(--color-accent)]">
              <div className="text-sm font-black text-[var(--color-accent)] mb-2">📊 AI Progress Report</div>
              <div className="text-[13px] text-[#ccc] leading-[1.8]" dangerouslySetInnerHTML={{ __html: formatAI(report) }} />
            </div>
            {weakWords.length > 0 && (
              <div className="bg-[var(--color-dark-card)] rounded-[22px] p-5 border-[1.5px] border-red-800/40">
                <div className="text-sm font-black text-red-400 mb-2">🎯 Top Weak Words</div>
                <div className="flex flex-wrap gap-2">
                  {weakWords.slice(0, 8).map(w => (
                    <span key={w.term} className="text-xs font-bold bg-red-900/30 text-red-300 px-2.5 py-1 rounded-lg">
                      {w.term} <span className="text-red-500/70">x{w.mistake_count}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Hearts Config */}
        <div className="bg-[var(--color-dark-card)] rounded-[20px] p-5 border-[1.5px] border-[var(--color-dark-border)]">
          <div className="text-[13px] font-bold text-[#666] mb-3.5">❤️ Hearts per Lesson</div>
          <div className="flex gap-2 items-center">
            <button onClick={() => adjustHearts(-1)}
              className="w-9 h-9 rounded-full border-2 border-[var(--color-dark-border)] bg-[var(--color-dark-card)] text-white text-base font-black cursor-pointer flex items-center justify-center">−</button>
            <div className="text-lg font-black text-[var(--color-accent-red)] min-w-[30px] text-center">{maxHearts}</div>
            <button onClick={() => adjustHearts(1)}
              className="w-9 h-9 rounded-full border-2 border-[var(--color-dark-border)] bg-[var(--color-dark-card)] text-white text-base font-black cursor-pointer flex items-center justify-center">+</button>
            <span className="text-xs text-[#888] ml-3">More hearts = easier</span>
          </div>
        </div>

        {/* Exercise Toggles */}
        <div className="bg-[var(--color-dark-card)] rounded-[20px] p-5 border-[1.5px] border-[var(--color-dark-border)]">
          <div className="text-[13px] font-bold text-[#666] mb-3.5">🎮 Exercise Types</div>
          {EXERCISE_TYPES.map(et => (
            <div key={et.k} className="flex justify-between items-center py-2.5 border-b border-[var(--color-dark-card)] last:border-b-0">
              <div className="text-[13px] font-bold text-white">{et.n}</div>
              <div
                onClick={() => updateExerciseSettingsDB(et.k, !exerciseSettings[et.k])}
                className={`w-12 h-7 rounded-[14px] relative cursor-pointer transition-colors ${
                  exerciseSettings[et.k] ? 'bg-[var(--color-accent)]' : 'bg-[#333]'
                }`}
              >
                <div className={`absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white shadow transition-[left] ${
                  exerciseSettings[et.k] ? 'left-[23px]' : 'left-[3px]'
                }`} />
              </div>
            </div>
          ))}
        </div>

        {/* Achievements */}
        <div className="bg-[var(--color-dark-card)] rounded-[20px] p-5 border-[1.5px] border-[var(--color-dark-border)]">
          <div className="text-[13px] font-bold text-[#666] mb-3.5">🏆 Awards</div>
          <div className="grid grid-cols-3 gap-2.5">
            {ACHIEVEMENT_DEFS.map(a => {
              const earned = earnedAchs.includes(a.id)
              return (
                <div key={a.id} className={`flex flex-col items-center gap-1.5 bg-[var(--color-dark-card)] rounded-[18px] p-3.5 border-2 text-center ${
                  earned ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/5' : 'border-[var(--color-dark-border)] opacity-30 grayscale'
                }`}>
                  <div className="text-[32px]">{a.em}</div>
                  <div className="text-[10px] font-bold text-white">{a.t}</div>
                  <div className="text-[9px] text-[#555]">{a.d}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Gemini API Key */}
        <div className="bg-[var(--color-dark-card)] rounded-[20px] p-5 border-[1.5px] border-[var(--color-dark-border)]">
          <div className="text-[13px] font-bold text-[#666] mb-1">🔑 Gemini API Key</div>
          <div className="text-[11px] text-[#555] mb-3">Free at <b className="text-[#888]">ai.google.dev</b> — needed for AI chat, reports &amp; explanations</div>
          <input
            value={gemKeyInput}
            onChange={e => setGemKeyInput(e.target.value)}
            placeholder="Paste your API key here..."
            className="w-full border-[2px] border-[var(--color-dark-border)] rounded-[14px] py-2.5 px-3.5 text-sm outline-none bg-[var(--color-dark-input)] text-white focus:border-[var(--color-accent)] mb-2"
          />
          <button onClick={handleSaveKey}
            className="w-full py-2.5 rounded-[14px] text-[14px] font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] border-none">
            Save &amp; Test Key
          </button>
          {keyStatus === 'testing' && <div className="text-[12px] text-[#888] mt-2 text-center">⏳ Testing...</div>}
          {keyStatus === 'saved' && <div className="text-[12px] text-[var(--color-accent)] mt-2 text-center">✅ Key saved and working!</div>}
          {keyStatus === 'error' && <div className="text-[12px] text-[var(--color-accent-red)] mt-2 text-center">❌ Key not working. Check and try again.</div>}
        </div>

        {/* Sign Out */}
        <button onClick={() => supabase.auth.signOut()}
          className="w-full py-3.5 rounded-2xl text-[15px] font-bold cursor-pointer bg-[var(--color-dark-border)] text-[#aaa] border-none">
          Sign Out
        </button>

        {/* Reset */}
        <button onClick={resetProgress}
          className="w-full py-3.5 rounded-2xl text-[15px] font-bold cursor-pointer bg-[#3a1a1a] text-[var(--color-accent-red)] border-none">
          Reset Progress
        </button>
      </div>

      <BottomNav />
    </div>
  )
}
