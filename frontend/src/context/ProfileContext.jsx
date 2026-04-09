import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const ProfileContext = createContext(null)

export function ProfileProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profiles, setProfiles] = useState([])
  const [activeProfile, setActiveProfile] = useState(null)
  const [progress, setProgress] = useState(null)
  const [lessonCompletion, setLessonCompletion] = useState({})
  const [reviewCompletion, setReviewCompletion] = useState({})
  const [exerciseSettings, setExerciseSettings] = useState({
    intro: true, listen: true, mcq: true, fill: true,
    dictation: true, sentence: true, speak: true, match: true,
  })
  const [loading, setLoading] = useState(true)

  // Auth listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Load profiles when user changes
  useEffect(() => {
    if (!user) { setProfiles([]); setActiveProfile(null); return }
    loadProfiles()
  }, [user])

  // Load progress when active profile changes
  useEffect(() => {
    if (!activeProfile) { setProgress(null); return }
    loadProgress()
    loadLessonCompletion()
    loadReviewCompletion()
    loadExerciseSettings()
  }, [activeProfile])

  async function loadProfiles() {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at')
    setProfiles(data || [])
  }

  async function createProfile(name, avatar) {
    const { data, error } = await supabase
      .from('profiles')
      .insert({ user_id: user.id, name, avatar })
      .select()
      .single()
    if (error) throw error
    setProfiles(prev => [...prev, data])

    // Create default progress and settings
    await supabase.from('progress').insert({ profile_id: data.id })
    await supabase.from('exercise_settings').insert({ profile_id: data.id })

    return data
  }

  async function deleteProfile(id) {
    await supabase.from('profiles').delete().eq('id', id)
    setProfiles(prev => prev.filter(p => p.id !== id))
    if (activeProfile?.id === id) setActiveProfile(null)
  }

  async function selectProfile(profile) {
    setActiveProfile(profile)
  }

  async function loadProgress() {
    const { data } = await supabase
      .from('progress')
      .select('*')
      .eq('profile_id', activeProfile.id)
      .single()
    setProgress(data || { xp: 0, streak: 0, chat_msgs: 0, writes: 0, fc_done: 0, max_hearts: 3 })
  }

  async function loadLessonCompletion() {
    const { data } = await supabase
      .from('lesson_completion')
      .select('lesson_id, stars')
      .eq('profile_id', activeProfile.id)
    const map = {}
    ;(data || []).forEach(r => { map[r.lesson_id] = r.stars })
    setLessonCompletion(map)
  }

  async function loadReviewCompletion() {
    const { data } = await supabase
      .from('review_completion')
      .select('unit_id, times_completed')
      .eq('profile_id', activeProfile.id)
    const map = {}
    ;(data || []).forEach(r => { map[r.unit_id] = r.times_completed })
    setReviewCompletion(map)
  }

  async function loadExerciseSettings() {
    const { data } = await supabase
      .from('exercise_settings')
      .select('*')
      .eq('profile_id', activeProfile.id)
      .single()
    if (data) {
      const { id, profile_id, ...settings } = data
      setExerciseSettings(settings)
    }
  }

  const updateProgress = useCallback(async (updates) => {
    if (!activeProfile) return
    const { data } = await supabase
      .from('progress')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('profile_id', activeProfile.id)
      .select()
      .single()
    if (data) setProgress(data)
  }, [activeProfile])

  const completeLessonDB = useCallback(async (lessonId, stars) => {
    if (!activeProfile) return
    await supabase
      .from('lesson_completion')
      .upsert(
        { profile_id: activeProfile.id, lesson_id: lessonId, stars },
        { onConflict: 'profile_id,lesson_id' }
      )
    setLessonCompletion(prev => ({
      ...prev,
      [lessonId]: Math.max(prev[lessonId] || 0, stars),
    }))
  }, [activeProfile])

  const completeReviewDB = useCallback(async (unitId) => {
    if (!activeProfile) return
    const current = reviewCompletion[unitId] || 0
    await supabase
      .from('review_completion')
      .upsert(
        { profile_id: activeProfile.id, unit_id: unitId, times_completed: current + 1 },
        { onConflict: 'profile_id,unit_id' }
      )
    setReviewCompletion(prev => ({ ...prev, [unitId]: current + 1 }))
  }, [activeProfile, reviewCompletion])

  const trackWeakWord = useCallback(async (term) => {
    if (!activeProfile) return
    await supabase.rpc('increment_weak_word', {
      p_profile_id: activeProfile.id,
      p_term: term,
    }).catch(() => {
      // Fallback: upsert manually
      supabase.from('weak_words').upsert(
        { profile_id: activeProfile.id, term, mistake_count: 1 },
        { onConflict: 'profile_id,term' }
      )
    })
  }, [activeProfile])

  const updateExerciseSettingsDB = useCallback(async (key, value) => {
    if (!activeProfile) return
    const updates = { [key]: value }
    await supabase
      .from('exercise_settings')
      .update(updates)
      .eq('profile_id', activeProfile.id)
    setExerciseSettings(prev => ({ ...prev, ...updates }))
  }, [activeProfile])

  const addXP = useCallback(async (amount) => {
    if (!activeProfile || !progress) return
    await updateProgress({ xp: (progress.xp || 0) + amount })
  }, [activeProfile, progress, updateProgress])

  // Helper getters
  const getLessonStars = useCallback((lessonId) => lessonCompletion[lessonId] || 0, [lessonCompletion])
  const getReviewCount = useCallback((unitId) => reviewCompletion[unitId] || 0, [reviewCompletion])
  const completedCount = Object.keys(lessonCompletion).filter(k => lessonCompletion[k] > 0).length
  const totalStars = Object.values(lessonCompletion).reduce((a, b) => a + b, 0)

  return (
    <ProfileContext.Provider value={{
      user, profiles, activeProfile, progress, loading,
      lessonCompletion, reviewCompletion, exerciseSettings,
      // Actions
      createProfile, deleteProfile, selectProfile, loadProfiles,
      updateProgress, completeLessonDB, completeReviewDB,
      trackWeakWord, updateExerciseSettingsDB, addXP,
      // Getters
      getLessonStars, getReviewCount, completedCount, totalStars,
    }}>
      {children}
    </ProfileContext.Provider>
  )
}

export const useProfile = () => useContext(ProfileContext)
