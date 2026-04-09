import { useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import { UNITS, ALL, PATH } from '../data'
import BottomNav from '../components/BottomNav'

export default function Home() {
  const navigate = useNavigate()
  const {
    activeProfile, progress,
    getLessonStars, getReviewCount, completedCount, totalStars,
  } = useProfile()
  const activeNodeRef = useRef(null)

  const xp = progress?.xp || 0
  const level = Math.floor(xp / 200) + 1
  const streak = progress?.streak || 0
  const dailyDone = progress?.daily_done && progress?.daily_date === new Date().toDateString()

  function isUnlocked(i) {
    if (i === 0) return true
    const pi = PATH.findIndex(p => p.tp === 'l' && p.i === i)
    if (pi <= 0) return true
    const prev = PATH[pi - 1]
    return prev.tp === 'l' ? getLessonStars(prev.l.id) > 0 : getReviewCount(prev.uid) > 0
  }

  function isReviewUnlocked(uid) {
    const unit = UNITS.find(u => u.id === uid)
    return unit?.ls.every(l => getLessonStars(l.id) > 0) || false
  }

  useEffect(() => {
    if (activeNodeRef.current) {
      setTimeout(() => activeNodeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)
    }
  }, [])

  let foundActive = false
  let nodeIndex = 0

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Header */}
      <div className="bg-gradient-to-br from-[#0a0a14] to-[#0a2440] text-white px-5 pt-4 pb-6 relative overflow-hidden shrink-0">
        <div className="absolute -bottom-5 -left-5 -right-5 h-10 bg-[var(--color-dark-bg)] rounded-[50%] z-[1]" />

        <div className="flex justify-between items-center mb-3">
          <div className="text-[18px] font-black bg-gradient-to-r from-[var(--color-accent-light)] to-[var(--color-accent-blue)] bg-clip-text text-transparent">
            🎓 English C1
          </div>
          <div
            onClick={() => navigate('/settings')}
            className="flex items-center gap-2 bg-white/8 border-[1.5px] border-white/12 rounded-[22px] py-1.5 px-3.5 pl-2 cursor-pointer"
          >
            <span className="text-xl">{activeProfile?.avatar}</span>
            <span className="text-[13px] font-bold">{activeProfile?.name}</span>
          </div>
        </div>

        <div className="mb-3">
          <div className="flex justify-between text-[11px] opacity-60 mb-1.5">
            <span>Level {level}</span>
            <span>{xp} XP</span>
          </div>
          <div className="bg-white/8 rounded-[10px] h-2.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-light)] rounded-[10px] h-full transition-[width] duration-800"
              style={{ width: `${(xp % 200) / 200 * 100}%` }}
            />
          </div>
        </div>

        <div className="flex gap-2 flex-wrap relative z-[2]">
          {[
            { icon: '🔥', val: streak },
            { icon: '⭐', val: totalStars },
            { icon: '📚', val: `${completedCount}/${ALL.length}` },
          ].map(s => (
            <div key={s.icon} className="bg-white/6 border border-white/10 rounded-2xl py-1.5 px-3 text-[12px] font-bold flex items-center gap-1.5">
              {s.icon} {s.val}
            </div>
          ))}
        </div>
      </div>

      {/* Daily Banner */}
      <motion.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        onClick={() => !dailyDone && navigate('/daily')}
        className={`mx-4 mt-3 rounded-[18px] p-4 flex items-center gap-3 cursor-pointer shadow-[0_4px_16px_rgba(0,137,123,.3)] relative z-[2] ${
          dailyDone
            ? 'bg-gradient-to-br from-[#00897b] to-[#004d40] opacity-50 cursor-default'
            : 'bg-gradient-to-br from-[#00897b] to-[#004d40]'
        }`}
      >
        <span className="text-[32px]">⚡</span>
        <div className="flex-1 text-white">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-black">{dailyDone ? 'Daily Done!' : 'Daily Challenge'}</span>
            {!dailyDone && <span className="text-[8px] font-black bg-white/20 px-1.5 py-0.5 rounded-full">AI-Personalized</span>}
          </div>
          <div className="text-[11px] opacity-70 mt-0.5">{dailyDone ? 'Come back tomorrow' : 'Targets your weak areas'}</div>
        </div>
        <div className="bg-white/20 rounded-[14px] py-1.5 px-4 text-[13px] font-black text-white">+30 XP</div>
      </motion.div>

      {/* Learning Path */}
      <div className="flex-1 overflow-y-auto pt-5 pb-24 scroll-smooth">
        {(() => {
          let lastUid = ''
          return PATH.map((pi, idx) => {
            if (pi.tp === 'l') {
              const l = pi.l
              const unit = UNITS.find(u => u.id === l.uid)
              const stars = getLessonStars(l.id)
              const unlocked = isUnlocked(pi.i)
              const isActive = unlocked && !stars && !foundActive
              if (isActive) foundActive = true

              const showHeader = l.uid !== lastUid
              lastUid = l.uid
              const ni = nodeIndex++

              // Zigzag: alternate left/right with gentle offset
              const offset = ni % 2 === 0 ? -50 : 50

              return (
                <div key={`l-${pi.i}`}>
                  {showHeader && (
                    <div className="flex items-center gap-2.5 px-5 pt-4 pb-2">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: unit?.c }} />
                      <div className="text-[13px] font-bold text-[#555]">{unit?.em} {unit?.n}</div>
                      <div className="flex-1 h-[1.5px] bg-[var(--color-dark-card)]" />
                    </div>
                  )}
                  <div className="flex justify-center py-2">
                    <motion.div
                      ref={isActive ? activeNodeRef : null}
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: Math.min(ni * 0.03, 0.5) }}
                      onClick={() => unlocked ? navigate(`/lesson/${pi.i}`) : null}
                      className="flex flex-col items-center cursor-pointer relative transition-transform active:scale-105"
                      style={{ transform: `translateX(${offset}px)` }}
                    >
                      <div className={`w-[68px] h-[68px] rounded-full flex items-center justify-center transition-all ${
                        stars > 0
                          ? 'bg-gradient-to-br from-[var(--color-accent)] to-[#009973] shadow-[0_6px_18px_rgba(0,200,150,.35)]'
                          : isActive
                            ? 'bg-gradient-to-br from-[var(--color-accent-blue)] to-[var(--color-accent-blue-dark)] shadow-[0_6px_18px_rgba(0,180,216,.4)] animate-[nodeGlow_2s_ease_infinite]'
                            : 'bg-gradient-to-br from-[#2a2a3a] to-[#1a1a2a]'
                      }`}>
                        <span className={`text-[26px] drop-shadow-[0_2px_4px_rgba(0,0,0,.3)] ${!unlocked ? 'opacity-30' : ''}`}>
                          {l.em}
                        </span>
                      </div>

                      {stars > 0 && (
                        <div className="text-[10px] mt-1.5 tracking-wider">{'⭐'.repeat(Math.min(stars, 3))}</div>
                      )}

                      <div className={`text-[11px] font-bold mt-1.5 text-center max-w-[130px] leading-snug ${
                        stars > 0
                          ? 'text-[var(--color-accent)]'
                          : isActive
                            ? 'text-[var(--color-accent-blue)] font-black'
                            : 'text-[#555]'
                      }`}>
                        {l.t}
                      </div>

                      {!unlocked && (
                        <div className="absolute bottom-[28px] -right-1 bg-[#444] rounded-full w-[20px] h-[20px] flex items-center justify-center text-[9px] border-2 border-[var(--color-dark-bg)]">
                          🔒
                        </div>
                      )}
                    </motion.div>
                  </div>
                </div>
              )
            } else {
              // Review node
              const rd = getReviewCount(pi.uid)
              const ru = isReviewUnlocked(pi.uid)
              const ni = nodeIndex++
              const offset = ni % 2 === 0 ? -50 : 50

              return (
                <div key={`r-${pi.uid}`} className="flex justify-center py-2">
                  <motion.div
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: Math.min(ni * 0.03, 0.5) }}
                    onClick={() => ru ? navigate(`/review/${pi.uid}`) : null}
                    className="flex flex-col items-center cursor-pointer relative transition-transform active:scale-105"
                    style={{ transform: `translateX(${offset}px)` }}
                  >
                    <div className={`w-[68px] h-[68px] rounded-full flex items-center justify-center transition-all ${
                      rd > 0
                        ? 'bg-gradient-to-br from-[var(--color-accent)] to-[#009973] shadow-[0_6px_18px_rgba(0,200,150,.35)]'
                        : ru
                          ? 'bg-gradient-to-br from-[var(--color-accent-orange)] to-[#f57c00] animate-[reviewPulse_2s_ease_infinite]'
                          : 'bg-gradient-to-br from-[#2a2a3a] to-[#1a1a2a]'
                    }`}>
                      <span className={`text-[26px] drop-shadow-[0_2px_4px_rgba(0,0,0,.3)] ${!ru ? 'opacity-30' : ''}`}>
                        🔄
                      </span>
                    </div>

                    {rd > 0 && <div className="text-[10px] mt-1.5">⭐</div>}

                    <div className={`text-[11px] font-bold mt-1.5 text-center max-w-[130px] leading-snug ${
                      rd > 0 ? 'text-[var(--color-accent)]' : ru ? 'text-[var(--color-accent-orange)]' : 'text-[#555]'
                    }`}>
                      Review: {pi.un}
                    </div>

                    {!ru && (
                      <div className="absolute bottom-[28px] -right-1 bg-[#444] rounded-full w-[20px] h-[20px] flex items-center justify-center text-[9px] border-2 border-[var(--color-dark-bg)]">
                        🔒
                      </div>
                    )}
                  </motion.div>
                </div>
              )
            }
          })
        })()}
      </div>

      <BottomNav />
    </div>
  )
}
