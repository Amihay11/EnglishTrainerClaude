import { UNITS } from './units'
import { UNSEENS } from './unseens'
import { WRITE_PROMPTS } from './writePrompts'
import { CHAT_CATEGORIES } from './chatCategories'
import { AVATARS } from './avatars'

// Build flat lesson list and path
const ALL = []
UNITS.forEach(u => u.ls.forEach(l => { l.uid = u.id; ALL.push(l) }))

const PATH = []
UNITS.forEach(u => {
  u.ls.forEach(l => PATH.push({ tp: 'l', l, i: ALL.indexOf(l) }))
  PATH.push({ tp: 'r', uid: u.id, un: u.n, ue: u.em, uc: u.c })
})

// Achievement definitions (runtime check functions)
const ACHIEVEMENT_DEFS = [
  { id: 'a1', em: '🌱', t: 'First Step', d: '1 lesson', ck: (p) => p.completedCount >= 1 },
  { id: 'a5', em: '✋', t: 'High Five', d: '5 lessons', ck: (p) => p.completedCount >= 5 },
  { id: 'a10', em: '🔟', t: 'Ten Down', d: '10 lessons', ck: (p) => p.completedCount >= 10 },
  { id: 'a25', em: '🌟', t: 'Quarter', d: '25 lessons', ck: (p) => p.completedCount >= 25 },
  { id: 'a50', em: '🏅', t: 'Halfway', d: '50 lessons', ck: (p) => p.completedCount >= 50 },
  { id: 'a100', em: '🏆', t: 'Complete!', d: '100 lessons', ck: (p) => p.completedCount >= 100 },
  { id: 'as3', em: '🔥', t: '3 Day Streak', d: '3 days', ck: (p) => p.streak >= 3 },
  { id: 'as7', em: '💪', t: 'Weekly', d: '7 days', ck: (p) => p.streak >= 7 },
  { id: 'ast', em: '⭐', t: 'Perfect', d: '3 stars', ck: (p) => p.hasPerfect },
  { id: 'axp', em: '🚀', t: '500 XP', d: '500 XP', ck: (p) => p.xp >= 500 },
  { id: 'achat', em: '💬', t: 'Chatty', d: '10 messages', ck: (p) => p.chatMsgs >= 10 },
  { id: 'awrite', em: '✍️', t: 'Writer', d: 'Writing done', ck: (p) => p.writes >= 1 },
  { id: 'afc', em: '🃏', t: 'Cards', d: '50 cards', ck: (p) => p.fcDone >= 50 },
]

export {
  UNITS,
  ALL,
  PATH,
  UNSEENS,
  WRITE_PROMPTS,
  CHAT_CATEGORIES,
  AVATARS,
  ACHIEVEMENT_DEFS,
}
