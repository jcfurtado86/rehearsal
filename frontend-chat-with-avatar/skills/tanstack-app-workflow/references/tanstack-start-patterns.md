# TanStack Start Patterns

## Route and Data Pattern

1. Define route with `createFileRoute`.
2. Fetch initial data in route `loader`.
3. Read data with `Route.useLoaderData()` in component.
4. Hydrate client state once, keyed by route entity id.
5. Use client hooks/state for live updates after hydration.

## Minimal Loader + Hydration Example

```tsx
export const Route = createFileRoute("/resources/$resourceId")({
  loader: async ({ params }) =>
    getResource({ data: { resourceId: params.resourceId } }),
  component: ResourceRoute,
})

function ResourceRoute() {
  const data = Route.useLoaderData()
  const hydrate = useResourceStore((s) => s.hydrate)
  const hydratedRef = useRef<string | null>(null)

  useEffect(() => {
    if (hydratedRef.current === data.id) return
    hydratedRef.current = data.id
    hydrate(data)
  }, [data, hydrate])
}
```

## Server Function Pattern

- Define server reads/writes with `createServerFn`.
- Validate input at the boundary.
- Return explicit, typed payloads.

```ts
export const getOrCreateSession = createServerFn({ method: "POST" })
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data }) => {
    // Server-side DB/API work
    return { id: data.id }
  })
```

## UI Loading Boundaries

- Keep full-page overlays only for true app-level blocking states.
- Keep component-level loading states for partial pending data.
- Keep error and pending UI close to their data boundary.
