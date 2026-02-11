import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type React from 'react'
import { useState } from 'react'
import { motion } from 'framer-motion'

export const Route = createFileRoute('/')({
  component: HomeComponent,
})

function HomeComponent() {
  const [sessionId, setSessionId] = useState('')
  const navigate = useNavigate()

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault()
    if (sessionId.trim()) {
      navigate({ to: '/chat/$sessionId', params: { sessionId: sessionId.trim() } })
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md p-8 space-y-6 bg-card rounded-2xl shadow-lg"
      >
        <div className="text-center space-y-2">
          <img
            src="/logo/leia_main_dark.png"
            alt="LEIA"
            className="h-16 w-auto mx-auto mb-4"
          />
          <h1 className="text-3xl font-bold">LEIA Workbench</h1>
          <p className="text-muted-foreground">
            Assistente Virtual Inteligente
          </p>
        </div>

        <form onSubmit={handleStart} className="space-y-4">
          <div>
            <label
              htmlFor="sessionId"
              className="block text-sm font-medium mb-2"
            >
              ID da Sessão
            </label>
            <input
              id="sessionId"
              type="text"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              placeholder="Digite o ID da sessão"
              className="w-full px-4 py-3 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>

          <motion.button
            type="submit"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full py-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-medium transition-colors"
          >
            Iniciar Sessão
          </motion.button>
        </form>
      </motion.div>
    </div>
  )
}
