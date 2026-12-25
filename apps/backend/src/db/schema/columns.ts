import { sql, type AnyColumn } from 'drizzle-orm';
import { timestamp } from 'drizzle-orm/pg-core';

/** Builds `column IN ('a', 'b')` for a CHECK constraint from a list of allowed values. */
export function oneOf(column: AnyColumn, values: readonly string[]) {
  return sql`${column} IN (${sql.join(
    values.map((value) => sql.raw(`'${value.replaceAll("'", "''")}'`)),
    sql`, `,
  )})`;
}

export const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
export const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
