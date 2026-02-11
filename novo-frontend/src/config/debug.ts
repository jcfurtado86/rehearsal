export const isDebugAIModeServer = (): boolean => {
    // Check both prefixed and non-prefixed versions for compatibility
    const debugMode = process.env.DEBUG_AI_MODE === 'true' || 
                      process.env.VITE_DEBUG_AI_MODE === 'true'
    console.log('[Debug Server] DEBUG_AI_MODE =', process.env.DEBUG_AI_MODE, 
                ', VITE_DEBUG_AI_MODE =', process.env.VITE_DEBUG_AI_MODE,
                '-> debug mode:', debugMode)
    return debugMode
}

let debugModeLogged = false

export const isDebugAIModeClient = (): boolean => {
    // Guard for non-browser environments and ensure we don't crash if env is missing.
    if (typeof window === 'undefined' || typeof import.meta === 'undefined') {
        return false
    }
    
    const debugMode = import.meta.env?.VITE_DEBUG_AI_MODE === 'true'
    
    // Log once on first check
    if (!debugModeLogged) {
        debugModeLogged = true
        console.log('[Debug] VITE_DEBUG_AI_MODE =', import.meta.env?.VITE_DEBUG_AI_MODE, '-> debug mode:', debugMode)
    }
    
    return debugMode
}

