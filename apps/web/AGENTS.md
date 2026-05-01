# AGENTS.md

## Purpose

This file is the operating guide for Codex agents working in this repository.
Follow it to make safe, consistent, reviewable changes.

## Project Snapshot

- App type: TanStack Start frontend for Talkora
- Main features: chat, avatar scene, realtime audio, lipsync, session history
- Runtime modes:
  - Realtime mode (OpenAI Realtime API + WebRTC)
  - Debug audio mode (`VITE_DEBUG_AUDIO_MODE=true`) using local mock audio/VAD

## Package Manager and Commands

- Use `pnpm` only.
- Validation command after changes:

```bash
pnpm run verify
```

- Other common commands:

```bash
pnpm test
pnpm lint
pnpm check
pnpm build
```

## Non-Negotiable Rules

- Do not run dev/prod servers from agent tasks; assume they are already running.
- Do not introduce new lint/type errors.
- Keep changes focused; avoid unrelated refactors.
- Preserve existing language conventions (UI is mostly PT-BR in chat-facing labels).

## Codebase Organization

- `src/routes/`
  - Route entrypoints (TanStack file-based routing).
  - Main chat route: `src/routes/chat.$sessionId.tsx`.
- `src/components/`
  - `chat/`: top bar, chat panel/input/messages, avatar panel.
  - `avatar/`: 3D avatar scene/experience/error boundary.
  - `ui/`: shared UI primitives (button, card, resizable, slider, waveform).
- `src/hooks/`
  - `useRealtimeAudio.ts`: WebRTC + Realtime API connection lifecycle.
  - `use-mock-audio.ts`: debug-mode local audio simulation.
- `src/stores/`
  - Zustand stores for chat/audio/avatar global state.
- `src/server/`
  - TanStack Start server functions, AI integration, and DB access.
  - `chat.functions.ts`: session CRUD, streaming chat, realtime token, transcript save.
  - `db/`: Drizzle schema + DB client.
- `src/lib/`
  - Utility helpers and lipsync integration (`lipsync.ts`, `utils.ts`).
- `src/styles.css`
  - Theme tokens and global styles.

## Library Usage Guide

### TanStack Start / Router

- Create routes via file-based routing in `src/routes`.
- Keep route components thin; move heavy logic to hooks/stores/components.
- Prefer server work in `createServerFn` handlers under `src/server`.

### Zustand

- Source of truth for cross-component state.
- Add state/actions in stores first, then consume via selectors in components.
- Prefer narrow selectors (`useStore((s) => s.someSlice)`) to minimize rerenders.

### Realtime Audio (WebRTC)

- Central orchestration lives in `useRealtimeAudio.ts`.
- Hidden `<audio>` element is the playback sink for Talkora voice.
- If adding audio controls (volume/mute/output behavior), wire both:
  - Realtime hook (`useRealtimeAudio.ts`)
  - Debug hook (`use-mock-audio.ts`)

### Lipsync / Avatar

- Lipsync entrypoints are in `src/lib/lipsync.ts`.
- Avoid bypassing the lipsync manager contract when attaching audio streams.
- Avatar rendering/animation code stays under `src/components/avatar`.

### UI Stack (shadcn + Radix + Tailwind)

- Reuse `src/components/ui` primitives before creating new custom widgets.
- For sliders, dialogs, and controls, prefer the existing shadcn-style component wrappers.
- Keep class changes minimal and token-driven (use theme colors in `styles.css`).

### Framer Motion

- Use motion for purposeful transitions only.
- Keep durations/easing consistent with nearby components.
- Avoid adding continuous animations without UX value.

### Drizzle + SQLite

- Schema lives in `src/server/db/schema.ts`.
- DB side effects should stay in server functions, not client components.

## Feature Work Map

- Chat UI or layout:
  - `src/components/chat/*`
  - `src/routes/chat.$sessionId.tsx`
- Audio behavior:
  - `src/stores/audio-store.ts`
  - `src/hooks/useRealtimeAudio.ts`
  - `src/hooks/use-mock-audio.ts`
- Session/message persistence:
  - `src/server/chat.functions.ts`
  - `src/server/db/schema.ts`
- Avatar/lipsync:
  - `src/components/avatar/*`
  - `src/lib/lipsync.ts`

## Change Checklist (Agent)

1. Identify the minimal file set for the feature/fix.
2. Implement changes respecting existing patterns.
3. Run `pnpm run verify`.
4. If verification cannot run, state that clearly in the handoff.
5. Summarize:
   - what changed
   - why
   - any follow-up risk or manual QA needed
