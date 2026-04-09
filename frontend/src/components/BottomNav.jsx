import { useNavigate, useLocation } from 'react-router-dom'

const NAV_ITEMS = [
  { path: '/', icon: '🏠', label: 'Home' },
  { path: '/library', icon: '📖', label: 'Library' },
  { path: '/chat', icon: '💬', label: 'Chat' },
  { path: '/practice', icon: '🎯', label: 'Practice' },
  { path: '/settings', icon: '⋯', label: 'More' },
]

export default function BottomNav() {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-[#0a0a14] border-t border-[#1a1a2e] flex pt-2 pb-[max(12px,env(safe-area-inset-bottom))] z-50">
      {NAV_ITEMS.map(item => {
        const active = location.pathname === item.path
        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className={`flex-1 flex flex-col items-center gap-1 cursor-pointer border-none bg-transparent transition-all ${
              active ? 'text-[var(--color-accent)]' : 'text-[#555] hover:text-[#777]'
            }`}
          >
            <span className={`text-[22px] transition-transform duration-200 ${active ? 'scale-110' : ''}`}>
              {item.icon}
            </span>
            <span className="text-[10px] font-bold">{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}
