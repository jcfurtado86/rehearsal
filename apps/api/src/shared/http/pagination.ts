export const toInt = (value: unknown): number | undefined => {
  if (typeof value !== 'string') return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isNaN(parsed) ? undefined : parsed
}

export const normalizeIds = (query: Record<string, unknown>): string[] => {
  const idParam = query.id
  if (Array.isArray(idParam)) {
    return idParam.filter((id): id is string => typeof id === 'string')
  }
  if (typeof idParam === 'string') {
    return [idParam]
  }
  return []
}

/** Typed variant for Zod-parsed list queries where `id` is normalized. */
export const normalizeIdsFromQuery = (query: { id?: string | string[] }): string[] => {
  const idParam = query.id
  if (Array.isArray(idParam)) return idParam
  if (typeof idParam === 'string') return [idParam]
  return []
}

/** Refine-style list query: page/perPage or _start/_end range. */
export function parseRefineListPagination(query: {
  page?: string
  current?: string
  perPage?: string
  pageSize?: string
  _start?: string
  _end?: string
}): { limit: number | undefined; offset: number } {
  const page = toInt(query.page) ?? toInt(query.current)
  const perPage = toInt(query.perPage) ?? toInt(query.pageSize)
  const start = toInt(query._start)
  const end = toInt(query._end)

  const hasRange = start !== undefined && end !== undefined && end > start
  const limit = hasRange ? end - start : perPage
  const offset = hasRange ? start : page !== undefined && perPage !== undefined ? (page - 1) * perPage : 0

  return { limit, offset }
}
