import { Settings, BookOpen, ArrowUpRight, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { motion } from "framer-motion"

/** Gimmick: floating particle that orbits the logo */
function FloatingParticle({
    delay,
    size,
    duration,
}: {
    delay: number
    size: number
    duration: number
}) {
    return (
        <motion.div
            className="absolute rounded-full bg-primary/30"
            style={{ width: size, height: size }}
            animate={{
                x: [0, 12, -8, 6, 0],
                y: [-4, 8, 4, -10, -4],
                opacity: [0.2, 0.6, 0.3, 0.5, 0.2],
            }}
            transition={{
                duration,
                repeat: Number.POSITIVE_INFINITY,
                delay,
                ease: "easeInOut",
            }}
        />
    )
}

export function TopBar() {
    return (
        <motion.header
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex items-center justify-between px-5 h-14 border-b border-border bg-card"
        >
            <div className="flex items-center gap-3">
                <motion.div
                    whileHover={{ rotate: 15, scale: 1.1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/20"
                >
                    <Zap className="w-4 h-4 text-primary" />
                    {/* Gimmick floating particles */}
                    <FloatingParticle delay={0} size={3} duration={4} />
                    <FloatingParticle delay={1.3} size={2} duration={5} />
                    <FloatingParticle delay={2.6} size={2.5} duration={3.5} />
                </motion.div>
                <div className="flex items-center gap-1.5">
                    <motion.h1
                        className="font-serif text-base font-bold tracking-tight text-foreground"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 }}
                    >
                        LEIA
                    </motion.h1>
                    <motion.span
                        className="text-muted-foreground font-sans text-[11px] tracking-widest uppercase font-medium"
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.35 }}
                    >
                        Workbench
                    </motion.span>
                </div>
                <motion.div
                    className="hidden sm:flex items-center ml-2 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.5, type: "spring", stiffness: 500, damping: 20 }}
                >
                    <span className="text-[10px] font-sans font-semibold text-primary tracking-wider uppercase">
                        Beta
                    </span>
                </motion.div>
            </div>

            <nav className="flex items-center gap-1">
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-foreground gap-1.5 text-xs font-sans h-8"
                >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Instrucoes</span>
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-foreground gap-1.5 text-xs font-sans h-8"
                >
                    <Settings className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Configuracoes</span>
                </Button>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button
                        size="sm"
                        className="ml-1 bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5 text-xs font-sans font-semibold h-8 rounded-lg"
                    >
                        Ir para Editor
                        <ArrowUpRight className="w-3 h-3" />
                    </Button>
                </motion.div>
            </nav>
        </motion.header>
    )
}
