import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { Capacitor } from '@capacitor/core'

/** Text-to-speech — uses Capacitor TTS on native, Web Speech API in browser */
export function speak(text) {
  if (!text) return
  if (Capacitor.isNativePlatform()) {
    TextToSpeech.speak({
      text,
      lang: 'en-US',
      rate: 0.85,
      pitch: 1.0,
      volume: 1.0,
      category: 'ambient',
    }).catch(() => {})
  } else {
    if (!window.speechSynthesis) return
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'
    u.rate = 0.85
    speechSynthesis.speak(u)
  }
}

/** Create speech recognition instance */
export function tryCreateSR() {
  const C = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!C) return null
  try {
    const r = new C()
    r.lang = 'en-US'
    r.interimResults = false
    r.maxAlternatives = 5
    return r
  } catch {
    return null
  }
}

/** Similarity score between two strings (0-1) */
export function similarity(a, b) {
  if (!a || !b) return 0
  const wa = a.split(/\s+/), wb = b.split(/\s+/)
  let m = 0
  wa.forEach(w => { if (wb.includes(w)) m++ })
  return m / Math.max(wa.length, wb.length)
}

/** Shuffle array (immutable) */
export function shuffle(arr) {
  return arr.slice().sort(() => Math.random() - 0.5)
}

/** Format AI response text to HTML */
export function formatAI(s) {
  return (s || '')
    .replace(/\n/g, '<br>')
    .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
}

/** Confetti effect */
const COLORS = ['#00c896', '#00e5a0', '#00b4d8', '#ffd600', '#ff6b6b', '#a855f7', '#ff9800']
export function confetti() {
  for (let i = 0; i < 40; i++) {
    setTimeout(() => {
      const e = document.createElement('div')
      e.style.cssText = `
        position:fixed;z-index:9999;pointer-events:none;
        left:${Math.random() * 100}vw;top:-10px;
        background:${COLORS[~~(Math.random() * COLORS.length)]};
        width:${6 + Math.random() * 8}px;height:${6 + Math.random() * 8}px;
        border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
        animation:confettiFall ${1.5 + Math.random() * 2}s ease-in both;
      `
      document.body.appendChild(e)
      setTimeout(() => e.remove(), 3500)
    }, i * 30)
  }
}

/** XP float animation */
export function xpFloat(n) {
  document.getElementById('xpFloat')?.remove()
  const e = document.createElement('div')
  e.id = 'xpFloat'
  e.textContent = '+' + n + ' XP'
  e.style.cssText = `
    position:fixed;z-index:9999;font-size:22px;font-weight:900;
    color:#00e5a0;pointer-events:none;left:50%;top:50%;
    transform:translateX(-50%);
    animation:xpFloat .8s ease both;
    text-shadow:0 2px 8px rgba(0,229,160,.5);
  `
  document.body.appendChild(e)
  setTimeout(() => e.remove(), 1000)
}

/** Sound effects */
export const SFX = {
  ctx: null,
  init() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)()
      } catch (e) {}
    }
  },
  play(type) {
    if (!this.ctx) return
    // Mobile browsers suspend AudioContext until a user gesture — resume it
    const doPlay = () => {
      try {
        const o = this.ctx.createOscillator()
        const g = this.ctx.createGain()
        o.connect(g)
        g.connect(this.ctx.destination)
        g.gain.value = 0.15

        if (type === 'correct') {
          o.frequency.value = 523.25
          o.type = 'sine'
          g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3)
          o.start()
          o.stop(this.ctx.currentTime + 0.3)
        } else if (type === 'wrong') {
          o.frequency.value = 200
          o.type = 'sawtooth'
          g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.25)
          o.start()
          o.stop(this.ctx.currentTime + 0.25)
        } else {
          o.frequency.value = 440
          o.type = 'sine'
          g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1)
          o.start()
          o.stop(this.ctx.currentTime + 0.1)
        }
      } catch (e) {}
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(doPlay).catch(() => {})
    } else {
      doPlay()
    }
  }
}
