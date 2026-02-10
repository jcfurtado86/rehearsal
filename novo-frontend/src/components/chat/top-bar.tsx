'react'
import { motion } from 'framer-motion'
import { Settings, HelpCircle } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'

export function TopBar() {
    const navigate = useNavigate()

    return (
        <motion.header
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="h-16 border-b border-border bg-card px-6 flex items-center justify-between"
        >
            {/* Logo */}
            <div className="flex items-center gap-3">
                <img
                    src="/logo/leia_main_dark.png"
                    alt="LEIA"
                    className="h-8 w-auto"
                />
                <div className="flex flex-col">
                    <h1 className="text-lg font-semibold">LEIA Workbench</h1>
                    <p className="text-xs text-muted-foreground">
                        Assistente Virtual Inteligente
                    </p>
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
                <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="p-2 rounded-md hover:bg-muted transition-colors"
                    title="Ajuda"
                >
                    <HelpCircle className="w-5 h-5 text-foreground" />
                </motion.button>
                <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="p-2 rounded-md hover:bg-muted transition-colors"
                    title="Configurações"
                >
                    <Settings className="w-5 h-5 text-foreground" />
                </motion.button>
            </div>
        </motion.header>
    )
}
