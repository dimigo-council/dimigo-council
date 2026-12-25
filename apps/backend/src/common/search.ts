import { ilike, type AnyColumn, type SQL } from 'drizzle-orm';

/** Case-insensitive "contains" filter that takes `%`, `_` and `\` literally. */
export function containsText(column: AnyColumn | SQL, text: string): SQL {
  return ilike(column, `%${text.replace(/[\\%_]/g, (match) => `\\${match}`)}%`);
}
