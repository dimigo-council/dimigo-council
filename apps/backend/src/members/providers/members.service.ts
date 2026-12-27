import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  aliasedTable,
  and,
  asc,
  count,
  desc,
  eq,
  isNotNull,
  not,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { grantedPermissions } from '#/auth/helpers/granted-permissions';
import { leaveAllRooms, syncDepartmentRoom } from '#/chat/membership';
import { PG_FOREIGN_KEY_VIOLATION, mapPgError } from '#/common/database-errors';
import { offsetOf, pageOf, type Page } from '#/common/pagination';
import { councilMembers, type PersonRef } from '#/common/people';
import { containsText } from '#/common/search';
import {
  isAdmin,
  isCouncilMember,
  isRosterAdmin,
  type Viewer,
} from '#/common/viewer';
import { DatabaseService, type Db, type Tx } from '#/db/database.service';
import {
  departmentMembers,
  departments,
  memberChanges,
  Permission,
  users,
  type DepartmentRole,
  type MemberSnapshot,
} from '#/db/schema/index';
import { RealtimeService } from '#/realtime/providers/realtime.service';
import type {
  MemberChangeQuery,
  MemberListQuery,
  MembershipDto,
  UserListQuery,
} from '../dto/members.dto.ts';

/** The frontend's member permission labels. */
export type MemberPermission = '관리자' | '부서 관리' | '일반';

/** ORG-R2: what the council sees of each other. */
export interface CouncilMember {
  id: string;
  name: string | null;
  pictureUrl: string | null;
  department: { id: number; name: string } | null;
  role: DepartmentRole | null;
  position: string | null;
  permission: MemberPermission;
}

/** ORG-R1: what the 목록 관리자 sees. */
export interface Member extends CouncilMember {
  email: string;
  grade: number | null;
  class: number | null;
  isAdmin: boolean;
  isRosterAdmin: boolean;
  isStudentCouncil: boolean;
}

/** ORG-R3 */
export interface MemberChange {
  id: number;
  user: PersonRef;
  /** Null when the account was deleted. */
  actor: PersonRef | null;
  before: MemberSnapshot;
  after: MemberSnapshot;
  at: Date;
}

type MemberRow = {
  id: string;
  name: string | null;
  email: string;
  pictureUrl: string | null;
  grade: number | null;
  class: number | null;
  permissions: number;
  departmentId: number | null;
  departmentName: string | null;
  role: DepartmentRole | null;
  position: string | null;
};

export function toMember(row: MemberRow): Member {
  const admin = isAdmin(row);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    pictureUrl: row.pictureUrl,
    grade: row.grade,
    class: row.class,
    department:
      row.departmentId != null && row.departmentName != null
        ? { id: row.departmentId, name: row.departmentName }
        : null,
    role: row.role,
    position: row.position,
    permission: admin ? '관리자' : row.role === 'head' ? '부서 관리' : '일반',
    isAdmin: admin,
    isRosterAdmin: isRosterAdmin(row),
    isStudentCouncil: isCouncilMember(row),
  };
}

const memberColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  pictureUrl: users.pictureUrl,
  grade: users.grade,
  class: users.class,
  permissions: users.permissions,
  departmentId: departmentMembers.departmentId,
  departmentName: departments.name,
  role: departmentMembers.role,
  position: departmentMembers.position,
};

// The constant is inlined so PostgreSQL types the bit operators as integer.
const COUNCIL_BIT = sql.raw(String(Permission.isStudentCouncil));

@Injectable()
export class MembersService {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
    private readonly realtime: RealtimeService,
  ) {}

  private get db(): Db {
    return this.database.db;
  }

  /** 서비스 관리자 and 목록 관리자 come from ENV, not from the row. */
  private toMember(row: MemberRow): Member {
    return toMember({
      ...row,
      permissions: grantedPermissions(this.config, row),
    });
  }

  private async listUsers(
    where: SQL | undefined,
    query: { page: number; pageSize: number },
  ): Promise<Page<Member>> {
    const rows = await this.db
      .select(memberColumns)
      .from(users)
      .leftJoin(departmentMembers, eq(departmentMembers.userId, users.id))
      .leftJoin(departments, eq(departments.id, departmentMembers.departmentId))
      .where(where)
      .orderBy(asc(departments.id), asc(users.name), asc(users.id))
      .limit(query.pageSize)
      .offset(offsetOf(query));
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(users)
      .leftJoin(departmentMembers, eq(departmentMembers.userId, users.id))
      .where(where);
    return pageOf(
      rows.map((row) => this.toMember(row)),
      total,
      query,
    );
  }

  /** ORG-R2. Email, grade and class are only for the 유저 목록 (ORG-R1). */
  async listMembers(query: MemberListQuery): Promise<Page<CouncilMember>> {
    const page = await this.listUsers(
      and(
        councilMembers,
        query.departmentId != null
          ? eq(departmentMembers.departmentId, query.departmentId)
          : undefined,
        query.search ? containsText(users.name, query.search) : undefined,
      ),
      query,
    );
    return {
      ...page,
      items: page.items.map(
        ({ id, name, pictureUrl, department, role, position, permission }) => ({
          id,
          name,
          pictureUrl,
          department,
          role,
          position,
          permission,
        }),
      ),
    };
  }

  /** ORG-R1: every onboarded user. */
  listAllUsers(query: UserListQuery): Promise<Page<Member>> {
    return this.listUsers(
      and(
        isNotNull(users.onboardingCompletedAt),
        query.council === undefined
          ? undefined
          : query.council
            ? councilMembers
            : not(councilMembers),
        query.search
          ? or(
              containsText(users.name, query.search),
              containsText(users.email, query.search),
            )
          : undefined,
      ),
      query,
    );
  }

  private async getMember(userId: string): Promise<Member> {
    const [row] = await this.db
      .select(memberColumns)
      .from(users)
      .leftJoin(departmentMembers, eq(departmentMembers.userId, users.id))
      .leftJoin(departments, eq(departments.id, departmentMembers.departmentId))
      .where(eq(users.id, userId))
      .limit(1);
    if (!row) throw new NotFoundException('User not found');
    return this.toMember(row);
  }

  /**
   * Runs a change to one user's 학생회 권한 or 부서 with the user locked, and
   * records what changed (ORG-R3).
   */
  private async change(
    actor: Viewer,
    userId: string,
    run: (tx: Tx, before: MemberSnapshot) => Promise<void>,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [user] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, userId))
        .for('update');
      if (!user) throw new NotFoundException('User not found');
      const before = await this.snapshot(tx, userId);
      await run(tx, before);
      const after = await this.snapshot(tx, userId);
      if (JSON.stringify(before) !== JSON.stringify(after))
        await tx
          .insert(memberChanges)
          .values({ userId, actorId: actor.id, before, after });
    });
  }

  private async snapshot(tx: Tx, userId: string): Promise<MemberSnapshot> {
    const [row] = await tx
      .select({
        permissions: users.permissions,
        department: departments.name,
        role: departmentMembers.role,
        position: departmentMembers.position,
      })
      .from(users)
      .leftJoin(departmentMembers, eq(departmentMembers.userId, users.id))
      .leftJoin(departments, eq(departments.id, departmentMembers.departmentId))
      .where(eq(users.id, userId));
    const { permissions, ...membership } = row;
    return {
      isStudentCouncil: isCouncilMember({ permissions }),
      ...membership,
    };
  }

  /** ORG-U2. Only council members belong to a department, and to its 채팅방 with it. */
  async assignDepartment(
    actor: Viewer,
    userId: string,
    membership: MembershipDto,
  ): Promise<Member> {
    const values = {
      departmentId: membership.departmentId,
      role: membership.role,
      position: membership.position ?? null,
    };
    try {
      await this.change(actor, userId, async (tx, before) => {
        if (!before.isStudentCouncil)
          throw new BadRequestException('User is not a student council member');
        await tx
          .insert(departmentMembers)
          .values({ userId, ...values })
          .onConflictDoUpdate({
            target: departmentMembers.userId,
            set: values,
          });
        await syncDepartmentRoom(tx, userId, membership.departmentId);
      });
    } catch (error) {
      throw mapPgError(
        error,
        PG_FOREIGN_KEY_VIOLATION,
        new NotFoundException('Department not found'),
      );
    }
    return this.getMember(userId);
  }

  async removeFromDepartment(actor: Viewer, userId: string): Promise<Member> {
    await this.change(actor, userId, async (tx) => {
      await tx
        .delete(departmentMembers)
        .where(eq(departmentMembers.userId, userId));
      await syncDepartmentRoom(tx, userId, null);
    });
    return this.getMember(userId);
  }

  /**
   * ORG-U1. Revoking also takes the user out of their department and every
   * 채팅방. The user's current access token keeps the old permission until it
   * expires or the client refreshes it.
   */
  async setCouncil(
    actor: Viewer,
    userId: string,
    isStudentCouncil: boolean,
  ): Promise<Member> {
    await this.change(actor, userId, async (tx) => {
      await tx
        .update(users)
        .set({
          permissions: isStudentCouncil
            ? sql`${users.permissions} | ${COUNCIL_BIT}`
            : sql`${users.permissions} & ~${COUNCIL_BIT}`,
        })
        .where(eq(users.id, userId));
      if (isStudentCouncil) return;
      await tx
        .delete(departmentMembers)
        .where(eq(departmentMembers.userId, userId));
      await leaveAllRooms(tx, userId);
    });
    if (!isStudentCouncil) this.realtime.disconnect(userId);
    return this.getMember(userId);
  }

  /** ORG-R3, newest first. */
  async listChanges(query: MemberChangeQuery): Promise<Page<MemberChange>> {
    const actors = aliasedTable(users, 'actors');
    const where = query.userId
      ? eq(memberChanges.userId, query.userId)
      : undefined;
    const rows = await this.db
      .select({
        id: memberChanges.id,
        user: { id: users.id, name: users.name },
        actor: { id: actors.id, name: actors.name },
        before: memberChanges.before,
        after: memberChanges.after,
        at: memberChanges.at,
      })
      .from(memberChanges)
      .innerJoin(users, eq(users.id, memberChanges.userId))
      .leftJoin(actors, eq(actors.id, memberChanges.actorId))
      .where(where)
      .orderBy(desc(memberChanges.id))
      .limit(query.pageSize)
      .offset(offsetOf(query));
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(memberChanges)
      .where(where);
    return pageOf(rows, total, query);
  }
}
