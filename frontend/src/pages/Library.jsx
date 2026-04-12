import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import { ALL } from '../data'
import { supabase } from '../lib/supabase'
import { callGeminiJSON } from '../lib/gemini'
import { speak } from '../lib/utils'
import BottomNav from '../components/BottomNav'

export default function Library() {
  const navigate = useNavigate()
  const { activeProfile, getLessonStars } = useProfile()
  const [search, setSearch] = useState('')
  const [customVocab, setCustomVocab] = useState([])
  const [mastery, setMastery] = useState({})
  const [showAddModal, setShowAddModal] = useState(false)
  const [newTerm, setNewTerm] = useState('')
  const [newDef, setNewDef] = useState('')
  const [newEx, setNewEx] = useState('')
  const [newGrammar, setNewGrammar] = useState('')
  const [aiFilling, setAiFilling] = useState(false)
  const [aiFilled, setAiFilled] = useState(false)
  const [selectMode, setSelectMode] = useState(false)
  const [selected, setSelected] = useState(new Set())

  // Load persisted selection
  useEffect(() => {
    if (!activeProfile) return
    const key = `selected_words_${activeProfile.id}`
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]')
      if (Array.isArray(saved)) setSelected(new Set(saved))
    } catch { /* ignore */ }
  }, [activeProfile])

  // Persist selection
  function saveSelection(newSet) {
    setSelected(newSet)
    if (activeProfile) {
      localStorage.setItem(`selected_words_${activeProfile.id}`, JSON.stringify([...newSet]))
    }
  }

  useEffect(() => {
    loadCustomVocab()
    loadMastery()
  }, [activeProfile])

  async function loadCustomVocab() {
    const { data } = await supabase
      .from('custom_vocab')
      .select('*')
      .eq('profile_id', activeProfile.id)
    setCustomVocab(data || [])
  }

  async function loadMastery() {
    const { data } = await supabase
      .from('vocab_mastery')
      .select('term, mastery')
      .eq('profile_id', activeProfile.id)
    const map = {}
    ;(data || []).forEach(r => { map[r.term] = r.mastery })
    setMastery(map)
  }

  const learnedTerms = ALL
    .filter(l => getLessonStars(l.id) > 0)
    .flatMap(l => l.w.map(w => ({ ...w, custom: false })))

  const allTerms = [
    ...learnedTerms,
    ...customVocab.map(c => ({ t: c.term, d: c.definition, x: c.example || c.term, g: c.grammar_note, custom: true, cid: c.id })),
  ]

  const filtered = search
    ? allTerms.filter(t => t.t.toLowerCase().includes(search.toLowerCase()))
    : allTerms

  function toggleWord(term) {
    const next = new Set(selected)
    if (next.has(term)) next.delete(term)
    else next.add(term)
    saveSelection(next)
  }

  function toggleAll() {
    if (selected.size === filtered.length) {
      saveSelection(new Set())
    } else {
      saveSelection(new Set(filtered.map(t => t.t)))
    }
  }

  async function aiFillWord() {
    const term = newTerm.trim()
    if (!term || aiFilling) return
    setAiFilling(true)
    try {
      const result = await callGeminiJSON(
        `For the English word/idiom "${term}", provide a JSON object with these fields:
- "definition": a clear, concise definition at C1 level
- "example": a natural example sentence using the word
- "grammarNote": part of speech, register (formal/informal), and common collocations

Example response format:
{"definition": "to make something seem less important", "example": "Don't downplay the significance of this achievement.", "grammarNote": "Verb (transitive), informal. Often used with: importance, role, significance"}`,
        400
      )
      if (result.definition) setNewDef(result.definition)
      if (result.example) setNewEx(result.example)
      if (result.grammarNote) setNewGrammar(result.grammarNote)
      setAiFilled(true)
    } catch {
      // AI failed silently — user can fill manually
    }
    setAiFilling(false)
  }

  async function addCustom() {
    if (!newTerm.trim() || !newDef.trim()) return
    await supabase.from('custom_vocab').insert({
      profile_id: activeProfile.id,
      term: newTerm.trim(),
      definition: newDef.trim(),
      example: newEx.trim() || null,
      grammar_note: newGrammar.trim() || null,
    })
    setShowAddModal(false)
    setNewTerm('')
    setNewDef('')
    setNewEx('')
    setNewGrammar('')
    setAiFilled(false)
    loadCustomVocab()
  }

  async function deleteCustom(id) {
    await supabase.from('custom_vocab').delete().eq('id', id)
    loadCustomVocab()
  }

  return (
    <div className="flex-1 flex flex-col">
      <div className="bg-[#0a2440] text-white px-4 py-3.5 flex items-center gap-2.5">
        <button onClick={() => navigate('/')} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-lg cursor-pointer flex items-center justify-center text-[#888]">←</button>
        <div className="flex-1 text-[17px] font-bold">📖 Vocabulary Library</div>
        {allTerms.length > 0 && (
          <button onClick={() => setSelectMode(!selectMode)}
            className={`text-xs font-bold px-3 py-1.5 rounded-full border-none cursor-pointer transition-all ${
              selectMode ? 'bg-[var(--color-accent)] text-[var(--color-dark-deep)]' : 'bg-[var(--color-dark-card)] text-[#888]'
            }`}>
            {selectMode ? 'Done' : 'Select'}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 pb-24">
        {/* Add Custom */}
        <div onClick={() => setShowAddModal(true)}
          className="bg-gradient-to-br from-[var(--color-accent-orange)] to-[#f57c00] rounded-[18px] p-3.5 flex items-center gap-3 cursor-pointer shadow-md">
          <span className="text-[32px]">➕</span>
          <div className="flex-1 text-white">
            <div className="text-sm font-black">Add Custom Word</div>
            <div className="text-[11px] opacity-70">Add your own vocabulary</div>
          </div>
        </div>

        {allTerms.length > 0 && (
          <div onClick={() => navigate('/flashcards')}
            className="bg-gradient-to-br from-[var(--color-accent-blue)] to-[var(--color-accent-blue-dark)] rounded-[18px] p-3.5 flex items-center gap-3 cursor-pointer shadow-md">
            <span className="text-[32px]">🃏</span>
            <div className="flex-1 text-white">
              <div className="text-sm font-black">Flashcards ({allTerms.length})</div>
              <div className="text-[11px] opacity-70">Mastery review</div>
            </div>
            <div className="bg-white/20 rounded-[14px] py-1.5 px-3.5 text-[13px] font-black text-white">Go</div>
          </div>
        )}

        {/* Practice Selected Words */}
        {selected.size > 0 && (
          <div onClick={() => navigate('/practice/selected')}
            className="bg-gradient-to-br from-[#7b1fa2] to-[#4a148c] rounded-[18px] p-3.5 flex items-center gap-3 cursor-pointer shadow-md">
            <span className="text-[32px]">🎯</span>
            <div className="flex-1 text-white">
              <div className="text-sm font-black">Practice Selected ({selected.size})</div>
              <div className="text-[11px] opacity-70">AI generates fresh exercises for your words</div>
            </div>
            <div className="bg-white/20 rounded-[14px] py-1.5 px-3.5 text-[13px] font-black text-white">Go</div>
          </div>
        )}

        {allTerms.length === 0 ? (
          <div className="bg-[var(--color-dark-card)] rounded-[22px] p-5 text-center border-[1.5px] border-[var(--color-dark-border)]">
            <div className="text-5xl">📖</div>
            <div className="text-base font-bold mt-2">No vocabulary yet</div>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="🔍 Search..."
                className="flex-1 border-2 border-[var(--color-dark-border)] rounded-[14px] py-2.5 px-3.5 text-sm outline-none bg-[var(--color-dark-card)] text-white focus:border-[var(--color-accent)]"
              />
              {selectMode && (
                <button onClick={toggleAll}
                  className="text-xs font-bold px-3 rounded-[14px] bg-[var(--color-dark-card)] text-[var(--color-accent)] border-2 border-[var(--color-dark-border)] cursor-pointer whitespace-nowrap">
                  {selected.size === filtered.length ? 'Clear All' : 'Select All'}
                </button>
              )}
            </div>
            {filtered.map((t, i) => (
              <div key={i}
                onClick={() => selectMode ? toggleWord(t.t) : speak(t.x || t.t)}
                className={`bg-[var(--color-dark-card)] rounded-[18px] p-3.5 border-[1.5px] cursor-pointer flex gap-3 items-center transition-all ${
                  t.custom ? 'border-l-[3px] border-l-[var(--color-accent-orange)]' : ''
                } ${selected.has(t.t) ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/5' : 'border-[var(--color-dark-border)]'}`}>
                {selectMode && (
                  <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${
                    selected.has(t.t) ? 'bg-[var(--color-accent)] border-[var(--color-accent)]' : 'border-[#555]'
                  }`}>
                    {selected.has(t.t) && <span className="text-[var(--color-dark-deep)] text-xs font-black">✓</span>}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-black text-[var(--color-accent-light)]">{t.t}</div>
                  <div className="text-xs text-[#888] mt-0.5">{t.d}</div>
                  {t.g && <div className="text-[10px] text-[var(--color-accent)]/70 mt-0.5 italic">{t.g}</div>}
                </div>
                <div className="text-[11px] font-bold text-[var(--color-accent-gold)] bg-[#2a2a1a] rounded-[10px] py-1 px-2 whitespace-nowrap">
                  {mastery[t.t] || 0}/10
                </div>
                {t.custom && !selectMode && (
                  <div onClick={e => { e.stopPropagation(); deleteCustom(t.cid) }}
                    className="text-lg text-[#555] cursor-pointer p-1">✕</div>
                )}
              </div>
            ))}
          </>
        )}
      </div>

      {/* Add Custom Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-[999] p-5 backdrop-blur-md">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
              className="bg-[var(--color-dark-card)] rounded-[28px] p-7 w-full max-w-[380px] flex flex-col gap-4 shadow-2xl border border-white/10">
              <div className="text-xl font-bold text-white text-center">➕ Add Word</div>
              <div className="flex gap-2">
                <input value={newTerm} onChange={e => { setNewTerm(e.target.value); setAiFilled(false) }} placeholder="Word or phrase"
                  className="flex-1 border-[2.5px] border-[var(--color-dark-border)] rounded-[14px] py-3 px-4 text-[15px] outline-none bg-[var(--color-dark-bg)] text-white focus:border-[var(--color-accent)]" />
                <button onClick={aiFillWord} disabled={!newTerm.trim() || aiFilling}
                  className={`rounded-[14px] px-4 text-sm font-bold border-none cursor-pointer transition-all ${
                    aiFilling ? 'bg-[var(--color-accent)]/50 text-white animate-pulse' :
                    aiFilled ? 'bg-green-600 text-white' :
                    'bg-[var(--color-accent)] text-[var(--color-dark-deep)]'
                  } disabled:opacity-40 disabled:cursor-not-allowed`}>
                  {aiFilling ? '...' : aiFilled ? '✓ AI' : 'AI Fill'}
                </button>
              </div>
              <div className="relative">
                <input value={newDef} onChange={e => setNewDef(e.target.value)} placeholder="Definition"
                  className="border-[2.5px] border-[var(--color-dark-border)] rounded-[14px] py-3 px-4 text-[15px] w-full outline-none bg-[var(--color-dark-bg)] text-white focus:border-[var(--color-accent)]" />
                {aiFilled && newDef && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-[var(--color-accent)]/20 text-[var(--color-accent)] px-1.5 py-0.5 rounded-md font-bold">AI</span>}
              </div>
              <div className="relative">
                <input value={newEx} onChange={e => setNewEx(e.target.value)} placeholder="Example sentence"
                  className="border-[2.5px] border-[var(--color-dark-border)] rounded-[14px] py-3 px-4 text-[15px] w-full outline-none bg-[var(--color-dark-bg)] text-white focus:border-[var(--color-accent)]" />
                {aiFilled && newEx && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-[var(--color-accent)]/20 text-[var(--color-accent)] px-1.5 py-0.5 rounded-md font-bold">AI</span>}
              </div>
              <div className="relative">
                <input value={newGrammar} onChange={e => setNewGrammar(e.target.value)} placeholder="Grammar note (part of speech, register...)"
                  className="border-[2.5px] border-[var(--color-dark-border)] rounded-[14px] py-3 px-4 text-[15px] w-full outline-none bg-[var(--color-dark-bg)] text-white focus:border-[var(--color-accent)]" />
                {aiFilled && newGrammar && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-[var(--color-accent)]/20 text-[var(--color-accent)] px-1.5 py-0.5 rounded-md font-bold">AI</span>}
              </div>
              <div className="flex gap-3">
                <button onClick={addCustom}
                  className="flex-1 py-3 rounded-[14px] text-[15px] font-bold bg-[var(--color-accent)] text-[var(--color-dark-deep)] border-none cursor-pointer">Add ✓</button>
                <button onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 rounded-[14px] text-[15px] font-bold bg-[var(--color-dark-border)] text-[#888] border-none cursor-pointer">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <BottomNav />
    </div>
  )
}
