import { useState, useEffect, createContext, useContext, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null)

  const toast = useCallback((msg) => {
    setMessage(msg)
    setTimeout(() => setMessage(null), 2300)
  }, [])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 bg-[var(--color-accent)]/90 text-[var(--color-dark-deep)] px-6 py-3 rounded-full text-sm font-bold z-[300] whitespace-nowrap"
          >
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)

// Default export for backward compatibility (standalone version)
export default function Toast() {
  return null // Toast is now managed via ToastProvider context
}
