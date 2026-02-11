# Project Status: Lipsync & Performance Fixes

## 🎯 Objective
Resolve two critical issues in the `novo-frontend`:
1.  **SSR Crash**: `wawa-lipsync` library accessing `window` at module scope, causing the server build to fail.
2.  **Performance/Re-renders**: Massive app-wide re-renders caused by unstable React Context references and high-frequency updates (audio streams, volume meters) triggering cascading updates in the component tree.

## 🛠️ Work Completed (Zustand Migration)

We have successfully migrated from React Context to **Zustand** stores to decouple state updates and ensure stable references.

### 1. **SSR Safe Lipsync** (`src/lib/lipsync.ts`)
-   **Problem**: `import { Lipsync } from 'wawa-lipsync'` executed immediately, erroneously accessing `window` on the server.
-   **Solution**: Implemented a **Lazy Singleton Pattern**. The library is now imported dynamically via `import()` only when `initLipsync()` is called on the client.
-   **Mechanism**: `getLipsyncManager()` returns `null` on the server (safe for SSR) and the instance on the client.

### 2. **State Management Migration (Context → Zustand)**
-   **Chat Store** (`src/stores/chat-store.ts`):
    -   Manages messages, session ID, typing state.
    -   Actions (`sendMessage`, `addRealtimeMessage`) are stable functions that never trigger consumer re-renders themselves.
-   **Audio Store** (`src/stores/audio-store.ts`):
    -   Manages WebRTC connection status, muting, and media streams.
    -   High-frequency "volume meter" logic is isolated in the `useRealtimeAudio` hook and specific local components, not broadcasting to the whole app.

### 3. **Component Refactoring**
-   **`useRealtimeAudio` Hook**: Rewritten to have **ZERO** React state. It writes directly to Zustand stores. This prevents the hook from forcing its parent component to re-render.
-   **`ChatRoute` (`chat.$sessionId.tsx`)**: Removed `ChatProvider` and `AudioProvider`. Now purely a layout container that initializes the session.
-   **`AvatarPanel`**: Now subscribes to individual Zustand slices (e.g., `useAudioStore(s => s.isConnected)`). Changes to "messages" or "typing" will **not** cause the Avatar to re-render.
-   **`ChatPanel`**: Subscribes only to chat-related slices.
-   **`Avatar` (R3F)**: integrated with the lazy-loaded lipsync manager.

## ✅ Checklist & Next Steps

### Cleanup & Verification
- [x] **Install Zustand**: Library added to project.
- [] **Create Stores**: `chat-store.ts` and `audio-store.ts` created.
- [] **Refactor Hooks**: `useRealtimeAudio` updated.
- [] **Refactor Components**: `ChatInput`, `TopBar`, `ChatPanel`, `AvatarPanel`, `Avatar`, `ChatMessage` updated.
- [ ] **Delete Obsolete Contexts**: Remove `src/contexts/audio-context.tsx` and `src/contexts/chat-context.tsx` as they are replaced by stores.
- [ ] **Fix TypeScript Errors**:
    -   Verify `VISEMES` type compatibility in `Avatar.tsx`.
    -   Remove unused variables in `useRealtimeAudio`.
- [ ] **Dependency Check**: Ensure no component is still importing from the old contexts.

