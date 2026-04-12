import { Routes, Route, Navigate } from 'react-router-dom'
import { useProfile } from './context/ProfileContext'
import Auth from './pages/Auth'
import ProfileSelect from './pages/ProfileSelect'
import Home from './pages/Home'
import Lesson from './pages/Lesson'
import Library from './pages/Library'
import Flashcards from './pages/Flashcards'
import Chat from './pages/Chat'
import Practice from './pages/Practice'
import Settings from './pages/Settings'
import Toast from './components/Toast'

export default function App() {
  const { user, activeProfile, loading } = useProfile()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--color-dark-bg)]">
        <div className="text-4xl animate-pulse">🎓</div>
      </div>
    )
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col relative bg-[var(--color-dark-bg)] shadow-[0_0_60px_rgba(0,0,0,.5)]">
      <Routes>
        {!user ? (
          <Route path="*" element={<Auth />} />
        ) : !activeProfile ? (
          <Route path="*" element={<ProfileSelect />} />
        ) : (
          <>
            <Route path="/" element={<Home />} />
            <Route path="/lesson/:index" element={<Lesson />} />
            <Route path="/review/:unitId" element={<Lesson isReview />} />
            <Route path="/daily" element={<Lesson isDaily />} />
            <Route path="/library" element={<Library />} />
            <Route path="/flashcards" element={<Flashcards />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/practice/quiz" element={<Lesson isQuiz />} />
            <Route path="/practice/ai" element={<Lesson isAIPractice />} />
            <Route path="/practice/selected" element={<Lesson isSelectedPractice />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        )}
      </Routes>
      <Toast />
    </div>
  )
}
