import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { vi } from 'vitest';
import { Permission } from '#/db/schema/index';
import type { RealtimeService } from '#/realtime/providers/realtime.service';
import { mockDatabase } from '../../../test/mock-db.ts';
import { MembersService, toMember } from './members.service.ts';

const actor = {
  id: '00000000-0000-0000-0000-000000000001',
  name: '목록 관리자',
  permissions: Permission.isRosterAdmin,
  grade: null,
  class: null,
};
const userId = '00000000-0000-0000-0000-000000000002';

function memberRow(overrides: Record<string, unknown> = {}) {
  return {
    id: userId,
    name: '안지호',
    email: 'jiho@dimigo.hs.kr',
    pictureUrl: null,
    grade: 1,
    class: 5,
    permissions: Permission.isStudentCouncil,
    departmentId: 5,
    departmentName: 'IT부',
    role: 'member',
    position: '부원',
    ...overrides,
  };
}

const disconnect = vi.fn();

function service(mock: ReturnType<typeof mockDatabase>) {
  return new MembersService(mock.database, new ConfigService({}), {
    disconnect,
  } as unknown as RealtimeService);
}

function snapshotRow(overrides: Record<string, unknown> = {}) {
  return {
    permissions: Permission.isStudentCouncil,
    department: 'IT부',
    role: 'member',
    position: '부원',
    ...overrides,
  };
}

describe('toMember', () => {
  it('maps permissions and roles to the frontend labels', () => {
    expect(toMember(memberRow() as never).permission).toBe('일반');
    expect(toMember(memberRow({ role: 'head' }) as never).permission).toBe(
      '부서 관리',
    );
    expect(
      toMember(
        memberRow({
          permissions: Permission.isAdmin | Permission.isStudentCouncil,
        }) as never,
      ),
    ).toMatchObject({
      permission: '관리자',
      isAdmin: true,
      isStudentCouncil: true,
    });
    expect(
      toMember(memberRow({ departmentId: null, departmentName: null }) as never)
        .department,
    ).toBeNull();
  });
});

describe('MembersService', () => {
  it('filters the admin user list by the council bit', async () => {
    const whereFor = async (council: boolean | undefined) => {
      const mock = mockDatabase()
        .on('select', 'users', [])
        .on('select', 'users', [{ total: 0 }]);
      await service(mock).listAllUsers({
        page: 1,
        pageSize: 20,
        council,
      });
      const [rows, total] = mock.queries('select', 'users');
      const sql = new PgDialect().sqlToQuery(rows.arg('where') as SQL).sql;
      expect(new PgDialect().sqlToQuery(total.arg('where') as SQL).sql).toBe(
        sql,
      );
      return sql;
    };
    expect(await whereFor(true)).toMatch(/& 4\) <> 0\)$/);
    expect(await whereFor(false)).toMatch(/not .*& 4\) <> 0\)$/);
    expect(await whereFor(undefined)).not.toContain('& 4');
  });

  it('assigns departments only to council members', async () => {
    const mock = mockDatabase()
      .on('select', 'users', [{ id: userId }])
      .on('select', 'users', [
        snapshotRow({ permissions: 0, department: null }),
      ]);
    await expect(
      service(mock).assignDepartment(actor, userId, {
        departmentId: 5,
        role: 'member',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mock.queries('insert')).toHaveLength(0);
  });

  it('takes a revoked member out of their department and chat rooms and records it', async () => {
    const mock = mockDatabase()
      .on('select', 'users', [{ id: userId }])
      .on('select', 'users', [snapshotRow()])
      .on('update', 'users', [])
      .on('delete', 'department_members', [])
      .on('delete', 'chat_members', [])
      .on('select', 'users', [
        snapshotRow({
          permissions: 0,
          department: null,
          role: null,
          position: null,
        }),
      ])
      .on('insert', 'member_changes', [])
      .on('select', 'users', [
        memberRow({ permissions: 0, departmentId: null, departmentName: null }),
      ]);
    const member = await service(mock).setCouncil(actor, userId, false);
    expect(member.isStudentCouncil).toBe(false);
    expect(mock.queries('delete', 'department_members')).toHaveLength(1);
    expect(mock.queries('delete', 'chat_members')).toHaveLength(1);
    expect(disconnect).toHaveBeenCalledWith(userId);
    expect(
      mock.queries('insert', 'member_changes')[0].arg('values'),
    ).toMatchObject({
      userId,
      actorId: actor.id,
      before: { isStudentCouncil: true, department: 'IT부' },
      after: { isStudentCouncil: false, department: null },
    });
  });

  it('records nothing when nothing changed', async () => {
    const mock = mockDatabase()
      .on('select', 'users', [{ id: userId }])
      .on('select', 'users', [snapshotRow()])
      .on('update', 'users', [])
      .on('select', 'users', [snapshotRow()])
      .on('select', 'users', [memberRow()]);
    await service(mock).setCouncil(actor, userId, true);
    expect(mock.queries('delete')).toHaveLength(0);
    expect(mock.queries('insert')).toHaveLength(0);
  });
});
