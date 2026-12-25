import { getTableColumns } from 'drizzle-orm';
import { z } from 'zod';
import { users } from '#/db/schema/index';

const claimDate = z.iso.datetime().transform((value) => new Date(value));

/**
 * The user data access tokens carry, and the only definition of it: the
 * AuthUser type and the columns read from the database both follow this
 * schema. Anything added here reaches the client, so leave out internal
 * values such as googleSub.
 */
export const authUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  permissions: z.number().int(),
  name: z.string().nullable(),
  pictureUrl: z.string().nullable(),
  grade: z.number().int().nullable(),
  class: z.number().int().nullable(),
  gender: z.string().nullable(),
  onboardingCompletedAt: claimDate.nullable(),
  createdAt: claimDate,
});
export type AuthUser = z.infer<typeof authUserSchema>;

const userColumns = getTableColumns(users);

/** Pass to `select()` or `returning()` to read exactly an AuthUser. */
export const authUserColumns = Object.fromEntries(
  authUserSchema.keyof().options.map((key) => [key, userColumns[key]]),
) as Pick<typeof userColumns, keyof AuthUser>;
