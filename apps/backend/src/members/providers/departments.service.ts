import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { mapPgError, PG_UNIQUE_VIOLATION } from '#/common/database-errors';
import type { Viewer } from '#/common/viewer';
import { DatabaseService, type Db } from '#/db/database.service';
import {
  chatRooms,
  departmentMembers,
  departments,
  memberChanges,
} from '#/db/schema/index';

@Injectable()
export class DepartmentsService {
  constructor(private readonly database: DatabaseService) {}

  private get db(): Db {
    return this.database.db;
  }

  list() {
    return this.db
      .select({ id: departments.id, name: departments.name })
      .from(departments)
      .orderBy(asc(departments.id));
  }

  /** ORG-C1. The 부서 채팅방 is created with it. */
  async create(name: string) {
    try {
      return await this.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(departments)
          .values({ name })
          .returning({ id: departments.id, name: departments.name });
        await tx.insert(chatRooms).values({ departmentId: created.id });
        return created;
      });
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async rename(id: number, name: string) {
    let updated: { id: number; name: string } | undefined;
    try {
      [updated] = await this.db
        .update(departments)
        .set({ name })
        .where(eq(departments.id, id))
        .returning({ id: departments.id, name: departments.name });
    } catch (error) {
      throw this.mapError(error);
    }
    if (!updated) throw new NotFoundException('Department not found');
    return updated;
  }

  /**
   * ORG-D1. Memberships and the 부서 채팅방 go with the department; activities,
   * tasks, inquiries and surveys keep no department.
   */
  async remove(actor: Viewer, id: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [department] = await tx
        .select({ name: departments.name })
        .from(departments)
        .where(eq(departments.id, id))
        .for('update');
      if (!department) throw new NotFoundException('Department not found');
      const removed = await tx
        .delete(departmentMembers)
        .where(eq(departmentMembers.departmentId, id))
        .returning();
      if (removed.length > 0)
        await tx.insert(memberChanges).values(
          removed.map(({ userId, role, position }) => ({
            userId,
            actorId: actor.id,
            before: {
              isStudentCouncil: true,
              department: department.name,
              role,
              position,
            },
            after: {
              isStudentCouncil: true,
              department: null,
              role: null,
              position: null,
            },
          })),
        );
      await tx.delete(departments).where(eq(departments.id, id));
    });
  }

  private mapError(error: unknown) {
    return mapPgError(
      error,
      PG_UNIQUE_VIOLATION,
      new ConflictException('Department name already exists'),
    );
  }
}
