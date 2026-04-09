import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import { AVATARS } from '../data'
import { supabase } from '../lib/supabase'

export default function ProfileSelect() {
  const { profiles, createProfile, deleteProfile, selectProfile, loadProfiles } = useProfile()
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState('😊')

  async function handleCreate() {
    if (!name.trim()) return
    try {
      const profile = await createProfile(name.trim(), avatar)
      selectProfile(profile)
      setShowModal(false)
      setName('')
      setAvatar('😊')
    } catch (err) {
      alert(err.message)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this profile?')) return
    await deleteProfile(id)
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 gap-5 bg-gradient-to-br from-[#0a0a14] via-[#0f1a2e] to-[#0a2440] relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(0,200,150,.15),transparent_60%),radial-gradient(circle_at_70%_30%,rgba(0,150,255,.12),transparent_50%)] pointer-events-none" />

      <div className="z-10 text-[28px] font-black text-white text-center drop-shadow-[0_2px_20px_rgba(0,200,150,.5)]">
        🎓 English C1 — Advanced
      </div>
      <div className="z-10 text-[13px] text-white/50 text-center">Select a profile</div>

      <div className="z-10 grid grid-cols-2 gap-3 w-full">
        {profiles.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: i * 0.1 }}
            onClick={() => selectProfile(p)}
            className="bg-white/5 backdrop-blur-xl border-[1.5px] border-white/10 rounded-[22px] p-5 flex flex-col items-center gap-2 cursor-pointer transition-all active:bg-white/12 active:-translate-y-1"
          >
            <div className="text-[42px]">{p.avatar}</div>
            <div className="text-[15px] font-bold text-white">{p.name}</div>
            <div
              onClick={e => { e.stopPropagation(); handleDelete(p.id) }}
              className="text-[10px] text-white/30 cursor-pointer underline mt-0.5"
            >
              delete
            </div>
          </motion.div>
        ))}

        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: profiles.length * 0.1 }}
          onClick={() => setShowModal(true)}
          className="bg-white/5 backdrop-blur-xl border-[1.5px] border-white/10 border-dashed rounded-[22px] p-5 flex flex-col items-center gap-2 cursor-pointer opacity-50 transition-all active:opacity-80"
        >
          <div className="text-[42px]">➕</div>
          <div className="text-[15px] font-bold text-white">New Profile</div>
        </motion.div>
      </div>

      <button
        onClick={() => supabase.auth.signOut()}
        className="z-10 text-[12px] text-white/30 bg-transparent border-none cursor-pointer mt-4"
      >
        Sign Out
      </button>

      {/* New Profile Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-[999] p-5 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 15 }}
              className="bg-[var(--color-dark-card)] rounded-[28px] p-7 w-full max-w-[380px] flex flex-col gap-4 shadow-[0_24px_60px_rgba(0,0,0,.5)] border border-white/10"
            >
              <div className="text-xl font-bold text-white text-center">New Profile</div>

              <div className="flex flex-wrap gap-2 justify-center">
                {AVATARS.map(a => (
                  <div
                    key={a}
                    onClick={() => setAvatar(a)}
                    className={`text-[28px] cursor-pointer p-2 rounded-[14px] border-[2.5px] transition-all ${
                      avatar === a
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 scale-110'
                        : 'border-transparent'
                    }`}
                  >
                    {a}
                  </div>
                ))}
              </div>

              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                className="border-[2.5px] border-[var(--color-dark-border)] rounded-[14px] py-3 px-4 text-[15px] w-full outline-none bg-[var(--color-dark-bg)] text-white focus:border-[var(--color-accent)]"
                onKeyDown={e => e.key === 'Enter' && handleCreate()}
              />

              <div className="flex gap-3">
                <button
                  onClick={handleCreate}
                  className="flex-1 py-3 rounded-[14px] text-[15px] font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] border-none"
                >
                  Create ✓
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-3 rounded-[14px] text-[15px] font-bold cursor-pointer bg-[var(--color-dark-border)] text-[#888] border-none"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
