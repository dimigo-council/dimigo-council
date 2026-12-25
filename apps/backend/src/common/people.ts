import { BadRequestException } from '@nestjs/common';
import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { isCouncilMember, type Viewer } from '#/common/viewer';
import type { Db } from '#/db/database.service';
import {
  departmentMembers,
  departments,
  Permission,
  users,
} from '#/db/schema/index';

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

// The constant is inlined so PostgreSQL types the bit operator as integer.
const COUNCIL_BIT = sql.raw(String(Permission.isStudentCouncil));

/** Users who are 학생회 구성원. */
export const councilMembers: SQL = sql`(${users.permissions} & ${COUNCIL_BIT}) <> 0`;

/** Users in a department. */
export function membersOf(db: Reader, departmentId: number): SQL {
  return and(
    councilMembers,
    inArray(
      users.id,
      db
        .select({ userId: departmentMembers.userId })
        .from(departmentMembers)
        .where(eq(departmentMembers.departmentId, departmentId)),
    ),
  )!;
}

/** The department a user belongs to: the default 담당 부서 for what they create. */
export async function departmentIdOf(
  db: Reader,
  userId: string,
): Promise<number | null> {
  const [membership] = await db
    .select({ departmentId: departmentMembers.departmentId })
    .from(departmentMembers)
    .where(eq(departmentMembers.userId, userId))
    .limit(1);
  return membership?.departmentId ?? null;
}

/**
 * Loads a 담당자 or 검토자, who must be a council member. The viewer may always
 * choose themselves, so a 서비스 관리자 outside the council can too.
 */
export async function loadCouncilMember(
  db: Reader,
  userId: string,
  viewer: Pick<Viewer, 'id' | 'name'>,
): Promise<{ name: string | null }> {
  if (userId === viewer.id) return { name: viewer.name };
  const [user] = await db
    .select({ name: users.name, permissions: users.permissions })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user || !isCouncilMember(user))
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
