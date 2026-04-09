import { createClient } from '@supabase/supabase-js'
import { Capacitor } from '@capacitor/core'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://ipixcsfumarsbaavcohz.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    ...(Capacitor.isNativePlatform() && {
      flowType: 'pkce',
      detectSessionInUrl: false,
    }),
  },
})
