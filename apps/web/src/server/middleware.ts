// app/middleware.ts
import { createMiddleware } from '@tanstack/react-start'
import { setResponseHeaders } from '@tanstack/react-start/server'

export const crossOriginMiddleware = createMiddleware().server(async ({ next }) => {
    setResponseHeaders(
      new Headers({
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      }),
    )
    
    return next()
})