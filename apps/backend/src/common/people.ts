import { BadRequestException } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import { isCouncil } from '#/common/viewer';
import type { Db } from '#/db/database.service';
import { departments, users } from '#/db/schema/index';

export interface PersonRef {
  id: string;
  name: string | null;
}
export interface DepartmentRef {
  id: number;
  name: string;
}

type Reader = Pick<Db, 'select'>;

/** Loads display names for council members shown on activities, tasks and surveys. */
export async function loadPeople(
  db: Reader,
  ids: Iterable<string | null | undefined>,
): Promise<Map<string, PersonRef>> {
  const unique = [...new Set([...ids].filter((id): id is string => !!id))];
  if (unique.length === 0) return new Map();
  const rows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, unique));
  return new Map(rows.map((row) => [row.id, row]));
}

/** Loads a 담당자, who must be a council member. */
export async function loadCouncilMember(
  db: Reader,
  userId: string,
): Promise<{ name: string | null }> {
  const [user] = await db
    .select({ name: users.name, permissions: users.permissions })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user || !isCouncil(user))
    throw new BadRequestException('담당자 must be a student council member');
  return { name: user.name };
}

export async function loadDepartments(
  db: Reader,
  ids: Iterable<number | null | undefined>,
): Promise<Map<number, DepartmentRef>> {
  const unique = [
    ...new Set([...ids].filter((id): id is number => id != null)),
  ];
  if (unique.length === 0) return new Map();
  const rows = await db
    .select({ id: departments.id, name: departments.name })
    .from(departments)
    .where(inArray(departments.id, unique));
  return new Map(rows.map((row) => [row.id, row]));
}

export function refOf<K, V>(
  map: Map<K, V>,
  id: K | null | undefined,
): V | null {
  return id == null ? null : (map.get(id) ?? null);
}
