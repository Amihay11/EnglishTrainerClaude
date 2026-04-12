import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import BottomNav from '../components/BottomNav'

const FEATURES = [
  { em: '🤖', t: 'AI Practice', s: 'Personalized exercises', path: '/practice/ai', ai: true },
  { em: '🎯', t: 'Selected Words', s: 'Practice your picks', path: '/practice/selected', ai: true, needsSelection: true },
  { em: '🎲', t: 'Random Quiz', s: 'Mixed questions', path: '/practice/quiz' },
  { em: '🔧', t: 'Weak Areas', s: 'Your mistakes', path: '/practice/quiz?type=weak' },
  { em: '✏️', t: 'Fill Marathon', s: 'Type answers', path: '/practice/quiz?type=fill' },
  { em: '🔨', t: 'Sentence Build', s: 'Word order', path: '/practice/quiz?type=sentence' },
]

export default function Practice() {
  const navigate = useNavigate()
  const { activeProfile } = useProfile()
  const [selectedCount, setSelectedCount] = useState(0)

  useEffect(() => {
    if (!activeProfile) return
    try {
      const saved = JSON.parse(localStorage.getItem(`selected_words_${activeProfile.id}`) || '[]')
      setSelectedCount(Array.isArray(saved) ? saved.length : 0)
    } catch { setSelectedCount(0) }
  }, [activeProfile])

  return (
    <div className="flex-1 flex flex-col">
      <div className="bg-[#0a2440] text-white px-4 py-3.5 flex items-center gap-2.5">
        <button onClick={() => navigate('/')} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-lg cursor-pointer flex items-center justify-center text-[#888]">←</button>
        <div className="flex-1 text-[17px] font-bold">🎯 Practice Zone</div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 pb-24">
        <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="text-base font-bold text-white text-center py-2">🎯 Practice</motion.div>

        <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="grid grid-cols-2 gap-3 mt-2">
          {FEATURES.map(f => {
            const disabled = f.needsSelection && selectedCount === 0
            return (
              <div key={f.t} onClick={() => {
                if (disabled) { navigate('/library'); return }
                navigate(f.path)
              }}
                className={`rounded-[18px] p-5 border-[1.5px] flex flex-col items-center gap-2 cursor-pointer text-center transition-all active:scale-97 ${
                  f.ai ? 'bg-gradient-to-br from-[#1a1a3e] to-[#0d0d2b] border-[#7b1fa2]/40 active:border-[#7b1fa2]' : 'bg-[var(--color-dark-card)] border-[var(--color-dark-border)] active:border-[var(--color-accent)]'
                } ${disabled ? 'opacity-60' : ''}`}>
                <div className="text-[32px]">{f.em}</div>
                <div className="text-[13px] font-bold text-white">{f.t}</div>
                <div className="text-[10px] text-[#666]">
                  {f.needsSelection
                    ? (selectedCount > 0 ? `${selectedCount} words selected` : 'Select words in Library')
                    : f.s}
                </div>
                {f.ai && <span className="text-[9px] font-black bg-gradient-to-r from-[#7b1fa2] to-[#4a148c] text-white px-2 py-0.5 rounded-full">AI-Powered</span>}
              </div>
            )
          })}
        </motion.div>
      </div>

      <BottomNav />
    </div>
  )
}
