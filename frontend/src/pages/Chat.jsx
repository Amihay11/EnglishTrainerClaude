import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useProfile } from '../context/ProfileContext'
import { CHAT_CATEGORIES, ALL } from '../data'
import { callGemini } from '../lib/gemini'
import { formatAI } from '../lib/utils'
import { supabase } from '../lib/supabase'
import BottomNav from '../components/BottomNav'

export default function Chat() {
  const navigate = useNavigate()
  const { activeProfile, progress, updateProgress, getLessonStars } = useProfile()
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [showTopics, setShowTopics] = useState(true)
  const [suggestions, setSuggestions] = useState([])
  const [showSummary, setShowSummary] = useState(false)
  const msgsRef = useRef(null)

  useEffect(() => {
    loadChatHistory()
  }, [activeProfile])

  async function loadChatHistory() {
    const { data } = await supabase
      .from('chat_history')
      .select('*')
      .eq('profile_id', activeProfile.id)
      .order('created_at')
    if (data?.length > 0) {
      setMessages(data.map(m => ({ role: m.role, text: m.text })))
      setShowTopics(false)
    }
  }

  function scrollBottom() {
    setTimeout(() => msgsRef.current?.scrollTo({ top: msgsRef.current.scrollHeight, behavior: 'smooth' }), 100)
  }

  function getLearnedTerms() {
    return ALL.filter(l => getLessonStars(l.id) > 0).flatMap(l => l.w)
  }

  async function startWithTopic(category, topic) {
    setShowTopics(false)
    setLoading(true)
    const terms = getLearnedTerms().slice(0, 30).map(t => t.t).join(', ')

    try {
      const response = await callGemini(
        `You are a C1 English teacher starting a conversation with a student.
Topic category: ${category}
Topic: "${topic}"
Student's learned vocabulary: ${terms || 'beginner level'}

INITIATE the conversation yourself. Ask an engaging opening question about the topic. Use 1-2 of the student's learned vocabulary naturally. Keep it to 2-3 sentences. Be warm and encouraging. End with a specific question for the student to answer.`, 300)

      const aiMsg = { role: 'ai', text: response }
      setMessages([aiMsg])
      await supabase.from('chat_history').insert({
        profile_id: activeProfile.id, role: 'ai', text: response, topic,
      })
    } catch (e) {
      setMessages([{ role: 'ai', text: '❌ ' + e.message }])
    }
    setLoading(false)
    scrollBottom()
  }

  async function sendMessage() {
    if (!input.trim() || loading) return
    const text = input.trim()
    setInput('')

    const userMsg = { role: 'user', text }
    setMessages(prev => [...prev, userMsg])
    await supabase.from('chat_history').insert({ profile_id: activeProfile.id, role: 'user', text })

    setLoading(true)
    scrollBottom()

    const terms = getLearnedTerms().slice(0, 30).map(t => t.t).join(', ')
    const history = messages.slice(-12).map(m => m.role + ': ' + m.text).join('\n')

    try {
      const response = await callGemini(
        `You are a C1 English TEACHER leading a conversation. Rules:
1. REPLY naturally to what the student said (2-3 sentences)
2. LEAD the conversation — ask follow-up questions, introduce new angles
3. After your reply, add EXACTLY these sections if applicable:

📝 **Corrections:** Show any grammar/vocabulary/phrasing errors as: "❌ [wrong] → ✅ [correct]". If perfect, write "✅ Perfect English!"

💡 **Better way to say it:** If the student expressed something in a roundabout way, give them the precise C1 word or phrase.

🔤 **Vocabulary boost:** Naturally use 1-2 of these learned terms: ${terms}

4. At the very end, add a line: SUGGESTIONS: [three short reply suggestions separated by |]
These should be natural ways the student could respond (5-10 words each).

Conversation:
${history}
user: ${text}

Keep responses concise. ALWAYS end with a question.`, 700)

      // Extract suggestions from response
      const sugMatch = response.match(/SUGGESTIONS?:\s*(.+)/i)
      let cleanResponse = response
      if (sugMatch) {
        cleanResponse = response.replace(/SUGGESTIONS?:\s*.+/i, '').trim()
        const parsed = sugMatch[1].split('|').map(s => s.trim()).filter(s => s.length > 0).slice(0, 3)
        setSuggestions(parsed)
      } else {
        setSuggestions([])
      }

      const aiMsg = { role: 'ai', text: cleanResponse }
      setMessages(prev => [...prev, aiMsg])
      await supabase.from('chat_history').insert({ profile_id: activeProfile.id, role: 'ai', text: cleanResponse })
      await updateProgress({ chat_msgs: (progress?.chat_msgs || 0) + 1 })
    } catch (e) {
      setMessages(prev => [...prev, { role: 'ai', text: '❌ ' + e.message }])
    }
    setLoading(false)
    scrollBottom()
  }

  async function getChatSummary() {
    if (messages.length < 4) return
    setShowSummary(true)
    setLoading(true)
    try {
      const history = messages.map(m => m.role + ': ' + m.text).join('\n')
      const summary = await callGemini(
        `Analyze this English conversation between a teacher and a C1 student. Provide:

1. **Session Summary** — What topics were discussed?
2. **Corrections Made** — List all grammar/vocabulary corrections from the conversation
3. **New Vocabulary** — C1 words/phrases the student was exposed to
4. **Areas to Improve** — Specific grammar or vocabulary patterns to work on
5. **Rating** — Rate the student's performance out of 10

Conversation:
${history}

Be concise and specific.`, 800)
      setMessages(prev => [...prev, { role: 'summary', text: summary }])
    } catch (e) {
      setMessages(prev => [...prev, { role: 'ai', text: '❌ ' + e.message }])
    }
    setLoading(false)
  }

  async function clearChat() {
    if (!confirm('Clear chat?')) return
    await supabase.from('chat_history').delete().eq('profile_id', activeProfile.id)
    setMessages([])
    setShowTopics(true)
    setSuggestions([])
    setShowSummary(false)
  }

  return (
    <div className="flex-1 flex flex-col">
      <div className="bg-[#0a2440] text-white px-4 py-3.5 flex items-center gap-2.5">
        <button onClick={() => navigate('/')} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-lg cursor-pointer flex items-center justify-center text-[#888]">←</button>
        <div className="flex-1 text-[17px] font-bold">💬 AI Conversation</div>
        {messages.length >= 4 && !showSummary && (
          <button onClick={getChatSummary} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-sm cursor-pointer flex items-center justify-center text-[#888]" title="Session summary">📊</button>
        )}
        <button onClick={clearChat} className="bg-[var(--color-dark-card)] border-none rounded-full w-9 h-9 text-sm cursor-pointer flex items-center justify-center text-[#888]">🗑️</button>
      </div>

      <div ref={msgsRef} className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-2.5 pb-5">
        {showTopics ? (
          <>
            <div className="bg-[var(--color-dark-card)] border border-[var(--color-dark-border)] rounded-[18px] p-3 text-sm text-[#ccc] leading-relaxed self-start max-w-[85%]" style={{ borderBottomLeftRadius: 4 }}>
              👋 Welcome! I'm your C1 English conversation partner. Choose a topic:
            </div>
            <div className="grid grid-cols-2 gap-2.5 py-2">
              {CHAT_CATEGORIES.map((cat, i) => (
                <div key={i} onClick={() => startWithTopic(cat.name, cat.topics[0])}
                  className="bg-[var(--color-dark-card)] border-[1.5px] border-[var(--color-dark-border)] rounded-[18px] p-3.5 cursor-pointer text-center transition-all active:border-[var(--color-accent)] active:scale-97">
                  <div className="text-[28px] mb-1.5">{cat.em}</div>
                  <div className="text-[13px] font-bold text-white">{cat.name}</div>
                  <div className="text-[10px] text-[#666] mt-1">{cat.desc}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          messages.map((m, i) => (
            <motion.div key={i} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              className={`max-w-[85%] p-3 px-4 rounded-[18px] text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-gradient-to-br from-[var(--color-accent-blue)] to-[var(--color-accent-blue-dark)] text-white self-end rounded-br-[4px]'
                  : m.role === 'summary'
                    ? 'bg-gradient-to-br from-[#1a1a3e] to-[#0d0d2b] border-2 border-[#7b1fa2]/40 text-[#ccc] self-center rounded-[18px] max-w-[95%] w-full'
                    : 'bg-[var(--color-dark-card)] border border-[var(--color-dark-border)] text-[#ccc] self-start rounded-bl-[4px]'
              }`}>
              {m.role === 'summary' && <div className="text-xs font-black text-[#7b1fa2] mb-2">📊 Session Summary</div>}
              <div dangerouslySetInnerHTML={{ __html: m.role === 'user' ? m.text : formatAI(m.text) }} />
            </motion.div>
          ))
        )}
        {loading && (
          <div className="text-[#888] text-[13px] p-2 animate-[typing_1.5s_infinite]">🤖 Thinking...</div>
        )}
      </div>

      {/* Quick reply suggestions */}
      {suggestions.length > 0 && !loading && (
        <div className="flex gap-2 px-3.5 py-2 overflow-x-auto bg-[var(--color-dark-deep)] border-t border-[var(--color-dark-card)]">
          {suggestions.map((s, i) => (
            <button key={i} onClick={() => { setInput(s); setSuggestions([]) }}
              className="shrink-0 text-xs font-bold py-1.5 px-3 rounded-full bg-[var(--color-dark-card)] border border-[var(--color-accent)]/20 text-[var(--color-accent)] cursor-pointer whitespace-nowrap">
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2 p-2.5 px-3.5 bg-[var(--color-dark-deep)] border-t border-[var(--color-dark-card)]">
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
          placeholder="Type in English..."
          rows={1}
          className="flex-1 border-2 border-[var(--color-dark-border)] rounded-2xl py-2.5 px-3.5 text-sm outline-none bg-[var(--color-dark-card)] text-white resize-none max-h-20 focus:border-[var(--color-accent)]"
        />
        <button onClick={sendMessage}
          className="w-11 h-11 rounded-full bg-[var(--color-accent)] border-none text-xl cursor-pointer flex items-center justify-center text-[var(--color-dark-deep)] shrink-0 active:scale-90">
          ➤
        </button>
      </div>
    </div>
  )
}
