export type DbRow = Record<string, unknown>
export type FieldMap = Record<string, string>

export const quoteColumn = (column: string): string => `"${column.replaceAll('"', '""')}"`
export const quoteTable = (table: string): string => `"${table.replaceAll('"', '""')}"`

export const toApiRow = (row: DbRow, fieldMap: FieldMap): DbRow => {
  const reverseMap = Object.entries(fieldMap).reduce<Record<string, string>>((acc, [apiField, dbField]) => {
    acc[dbField] = apiField
    return acc
  }, {})

  const mapped: DbRow = {}
  for (const [dbKey, value] of Object.entries(row)) {
    mapped[reverseMap[dbKey] ?? dbKey] = value
  }

  if (mapped.criado_em !== undefined) {
    mapped.criadoEm = mapped.criado_em
    delete mapped.criado_em
  }
  if (mapped.atualizado_em !== undefined) {
    mapped.atualizadoEm = mapped.atualizado_em
    delete mapped.atualizado_em
  }

  return mapped
}

export const toDbPayload = (payload: Record<string, unknown> | undefined, fieldMap: FieldMap): Record<string, unknown> => {
  if (payload == null) return {}

  const mapped: Record<string, unknown> = {}
  for (const [apiField, dbField] of Object.entries(fieldMap)) {
    if (Object.prototype.hasOwnProperty.call(payload, apiField)) {
      mapped[dbField] = payload[apiField]
    }
  }

  return mapped
}
