import { createStart} from '@tanstack/react-start'
import { crossOriginMiddleware } from './server/middleware'


export const startInstance = createStart(() => {
  return {
    requestMiddleware: [crossOriginMiddleware],
  }
})