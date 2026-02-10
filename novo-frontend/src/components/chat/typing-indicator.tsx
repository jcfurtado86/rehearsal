import { Bot } from "lucide-react"
import { motion } from "framer-motion"

export function TypingIndicator() {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.25 }}
            className="flex gap-3"
        >
            <div className="flex-shrink-0 mt-0.5">
                <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-secondary border border-border">
                    <Bot className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
            </div>
            <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-card border border-border shadow-sm">
                <div className="flex items-center gap-1.5">
                    {[0, 1, 2].map((i) => (
                        <motion.div
                            key={i}
                            animate={{ scale: [1, 1.4, 1], opacity: [0.3, 1, 0.3] }}
                            transition={{
                                duration: 1.2,
                                repeat: Infinity,
                                delay: i * 0.15,
                                ease: "easeInOut",
                            }}
                            className="w-1.5 h-1.5 rounded-full bg-primary/50"
                        />
                    ))}
                </div>
            </div>
        </motion.div>
    )
}
