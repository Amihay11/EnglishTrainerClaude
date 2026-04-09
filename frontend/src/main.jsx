import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ProfileProvider } from './context/ProfileContext'
import { ToastProvider } from './components/Toast'
import { supabase } from './lib/supabase'
import { Capacitor } from '@capacitor/core'
import App from './App.jsx'
import './index.css'

// Handle deep link OAuth callback on native platforms
if (Capacitor.isNativePlatform()) {
  import('@capacitor/app').then(({ App: CapApp }) => {
    CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (url.includes('auth/callback')) {
        // Extract tokens from the URL fragment or query params
        const params = new URL(url.replace('com.englishc1.trainer://', 'https://dummy/'))
        const code = params.searchParams.get('code')
        if (code) {
          await supabase.auth.exchangeCodeForSession(code)
        }
      }
    })
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ProfileProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </ProfileProvider>
    </BrowserRouter>
  </StrictMode>
)
