import React from "react"
import { useState, useRef, useEffect } from "react"
import { Send, Mic, MicOff, Paperclip } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAudio } from "@/contexts/audio-context"
import { motion } from "framer-motion"

export function ChatInput({
    onSend,
    disabled,
}: {
    onSend: (message: string) => void
    disabled?: boolean
}) {
    const [value, setValue] = useState("")
    const textareaRef = useRef<HTMLTextAreaElement>(null)
    const { audioMode, toggleAudioMode, isConnected } = useAudio()

    const isAudioActive = audioMode === "audio"

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto"
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`
        }
    }, [value])

    const handleSubmit = () => {
        if (!value.trim() || disabled || isAudioActive) return
        onSend(value.trim())
        setValue("")
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            handleSubmit()
        }
    }

    return (
        <div className="border-t border-border/50 bg-card/60 backdrop-blur-sm px-4 py-3">
            <div className="flex items-end gap-2 max-w-3xl mx-auto">
                <div className={`flex-1 flex items-end rounded-xl bg-secondary/60 border border-border/40 focus-within:border-primary/40 focus-within:ring-1 focus-within:ring-primary/20 transition-all ${isAudioActive ? "opacity-50" : ""}`}>
                    <button
                        className="flex-shrink-0 p-2.5 text-muted-foreground hover:text-foreground transition-colors"
                        aria-label="Anexar arquivo"
                        disabled={isAudioActive}
                    >
                        <Paperclip className="w-4 h-4" />
                    </button>
                    <textarea
                        ref={textareaRef}
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={isAudioActive ? "Modo áudio ativo — use o microfone" : "Digite sua mensagem..."}
                        rows={1}
                        disabled={isAudioActive}
                        className="flex-1 resize-none bg-transparent py-2.5 pr-2 text-[13px] font-sans text-foreground placeholder:text-muted-foreground/50 focus:outline-none leading-relaxed disabled:cursor-not-allowed"
                    />
                    <button
                        onClick={toggleAudioMode}
                        className={`flex-shrink-0 p-2.5 transition-colors ${isAudioActive
                            ? "text-primary"
                            : "text-muted-foreground hover:text-primary"
                            }`}
                        aria-label={isAudioActive ? "Desativar modo áudio" : "Ativar modo áudio"}
                        aria-pressed={isAudioActive}
                    >
                        {isAudioActive ? (
                            <MicOff className="w-4 h-4" />
                        ) : (
                            <Mic className="w-4 h-4" />
                        )}
                    </button>
                </div>

                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                        onClick={handleSubmit}
                        disabled={!value.trim() || disabled || isAudioActive}
                        size="icon"
                        className="flex-shrink-0 w-10 h-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    >
                        <Send className="w-4 h-4" />
                        <span className="sr-only">Enviar mensagem</span>
                    </Button>
                </motion.div>
            </div>
            <div className="flex items-center justify-center mt-2">
                <p className="text-[10px] text-muted-foreground/40 font-sans">
                    {isAudioActive ? (
                        <>
                            Modo áudio ativo &middot; {isConnected ? "Conectado ao servidor" : "Conectando..."}
                        </>
                    ) : (
                        <>
                            Modo de texto ativo &middot; Shift+Enter para nova linha
                        </>
                    )}
                </p>
            </div>
        </div>
    )
}
