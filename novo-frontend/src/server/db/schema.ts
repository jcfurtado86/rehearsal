import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

// ─── Sessions ──────────────────────────────────────────────────────────
export const sessions = sqliteTable('sessions', {
    id: text('id').primaryKey(),
    createdAt: integer('created_at', { mode: 'timestamp' })
        .notNull()
        .$defaultFn(() => new Date()),
    systemPrompt: text('system_prompt'),
})

// ─── Messages ──────────────────────────────────────────────────────────
export const messages = sqliteTable('messages', {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
        .notNull()
        .references(() => sessions.id),
    role: text('role', { enum: ['user', 'assistant'] }).notNull(),
    content: text('content').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' })
        .notNull()
        .$defaultFn(() => new Date()),
})
