import { useState } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'

export default function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        setMessage('Account created! You can now sign in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true)
    setError('')
    try {
      const isNative = Capacitor.isNativePlatform()
      const redirectTo = isNative
        ? 'com.englishc1.trainer://auth/callback'
        : window.location.origin

      if (isNative) {
        // On native: get the OAuth URL and open in system browser
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            skipBrowserRedirect: true,
          },
        })
        if (error) throw error
        // Open the OAuth URL in the system browser
        await Browser.open({ url: data.url })
      } else {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo },
        })
        if (error) throw error
      }
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#0a0a14] via-[#0f1a2e] to-[#0a2440] relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(0,200,150,.15),transparent_60%),radial-gradient(circle_at_70%_30%,rgba(0,150,255,.12),transparent_50%)] pointer-events-none" />

      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
        className="z-10 text-center mb-8"
      >
        <div className="text-[28px] font-black text-white drop-shadow-[0_2px_20px_rgba(0,200,150,.5)]">
          🎓 English C1 — Advanced
        </div>
        <div className="text-[13px] text-white/50 mt-2">Master advanced English skills</div>
      </motion.div>

      <motion.form
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        onSubmit={handleSubmit}
        className="z-10 w-full max-w-[340px] flex flex-col gap-4"
      >
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Email"
          required
          className="border-[2.5px] border-[var(--color-dark-border)] rounded-[14px] py-3 px-4 text-[15px] font-medium w-full outline-none bg-[var(--color-dark-bg)] text-white focus:border-[var(--color-accent)] transition-colors"
        />
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Password"
          required
          minLength={6}
          className="border-[2.5px] border-[var(--color-dark-border)] rounded-[14px] py-3 px-4 text-[15px] font-medium w-full outline-none bg-[var(--color-dark-bg)] text-white focus:border-[var(--color-accent)] transition-colors"
        />

        {error && (
          <div className="bg-[var(--color-accent-red)]/10 border border-[var(--color-accent-red)]/30 rounded-[14px] p-3 text-[13px] text-[var(--color-accent-red)] text-center">
            {error}
          </div>
        )}
        {message && (
          <div className="bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/30 rounded-[14px] p-3 text-[13px] text-[var(--color-accent)] text-center">
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 rounded-2xl text-base font-bold cursor-pointer bg-[var(--color-accent)] text-[var(--color-dark-deep)] shadow-[0_4px_0_#009973] active:translate-y-[2px] active:shadow-[0_2px_0_#009973] transition-all disabled:opacity-50"
        >
          {loading ? '...' : isSignUp ? 'Sign Up' : 'Sign In'}
        </button>

        <div className="flex items-center gap-3 my-1">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-[12px] text-white/30">or</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full py-3.5 rounded-2xl text-[15px] font-bold cursor-pointer bg-white text-[#333] flex items-center justify-center gap-3 border-none shadow-[0_2px_8px_rgba(0,0,0,.2)] active:translate-y-[1px] transition-all disabled:opacity-50"
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </button>

        <button
          type="button"
          onClick={() => { setIsSignUp(!isSignUp); setError(''); setMessage('') }}
          className="text-[13px] text-white/50 bg-transparent border-none cursor-pointer hover:text-white/80 transition-colors"
        >
          {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
        </button>
      </motion.form>
    </div>
  )
}
