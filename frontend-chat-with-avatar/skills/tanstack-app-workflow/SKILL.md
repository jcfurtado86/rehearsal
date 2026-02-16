---
name: tanstack-app-workflow
description: Build and maintain TanStack Start applications using clear route, loader, and server-function boundaries. Use when creating or refactoring file-based routes, loading first-render data, wiring route data into client state, implementing server reads and mutations, or debugging loading, hydration, and data ownership issues in TanStack Start apps.
---

# TanStack App Workflow

## Quick Start

1. Locate the owning route file and route params.
2. Decide data ownership before editing:
   - Use route `loader` for required first-render data.
   - Use client hooks/state for post-render live updates.
   - Use `createServerFn` for server reads/writes and side effects.
3. Keep route components thin; move reusable logic into hooks, stores, and server modules.
4. Run the app's formatter, type-checker, and linter commands.

## Workflow

### 1. Define Route Responsibilities

- Keep route ownership explicit: params, initial data load, and high-level UI composition.
- Avoid embedding heavy business logic in route components.
- Use a clear route definition:

```tsx
export const Route = createFileRoute("/path/$id")({
  loader: async ({ params }) => fetchFn({ data: { id: params.id } }),
  component: RouteComponent,
})
```

### 2. Use Loader for First Paint Data

- Load page data in `loader` when the view must render with ready data.
- Read with `Route.useLoaderData()` in the route component.
- If hydrating client state, hydrate once per entity key to avoid repeated resets.

### 3. Put Mutations in Server Functions

- Implement writes and server-side logic in `createServerFn` handlers.
- Keep client code focused on orchestration and rendering.
- Use validated inputs and explicit return shapes.

### 4. Manage UI Loading by Boundary

- Prefer local loading boundaries when only part of the screen is pending.
- Reserve full-page blocking UI for true app-level initialization.
- Keep unaffected areas interactive where possible.

### 5. Integrate Client State Deliberately

- Keep one-way flow: route loader data -> hydration action -> derived UI.
- Add narrow actions (`hydrate`, `set`, `reset`) in client state modules.
- Use selectors or scoped reads to minimize unnecessary rerenders.

### 6. Validate and Regression Check

- Run formatting, type-check, and lint.
- Confirm route transitions, loader behavior, and mutation flows.
- Verify pending/error boundaries render meaningful fallback UI.

## Decision Rules

- If data is needed before interaction starts, load in route `loader`.
- If data changes after render based on user interaction or streaming updates, manage it in client hooks/state.
- If logic touches DB, secrets, or external provider credentials, keep it in server functions.
- If only one section waits for async assets, apply loading UI to that section only.

## References

- Read `references/tanstack-start-patterns.md` for reusable route/data patterns.
