import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getTableColumns } from 'drizzle-orm';
import { Permission, users } from '#/db/schema/index';
import { mockDatabase } from '../../../test/mock-db.ts';
import { UserService } from './user.service.ts';

const config = new ConfigService({
  SERVICE_ADMIN_EMAILS: 'root@dimigo.hs.kr, Admin@dimigo.hs.kr',
});

describe('UserService.getProfile', () => {
  it('selects only the user data an access token carries', async () => {
    const row = {
      id: 'student-id',
      email: 'student@dimigo.hs.kr',
      permissions: 0,
    };
    const mock = mockDatabase().on('select', 'users', [row]);

    await expect(
      new UserService(mock.database, config).getProfile('student-id'),
    ).resolves.toEqual(row);

    const { googleSub: _googleSub, ...expected } = getTableColumns(users);
    expect(mock.queries('select', 'users')[0].arg('select')).toEqual(expected);
  });

  it('takes admin rights from the environment, never from the row', async () => {
    const find = (email: string, permissions: number) =>
      new UserService(
        mockDatabase().on('select', 'users', [{ email, permissions }]).database,
        config,
      ).getProfile('id');
    await expect(find('admin@dimigo.hs.kr', 4)).resolves.toMatchObject({
      permissions: Permission.isAdmin | Permission.isStudentCouncil,
    });
    await expect(find('student@dimigo.hs.kr', 15)).resolves.toMatchObject({
      permissions: Permission.isSchoolLeadership | Permission.isStudentCouncil,
    });
  });

  it('reports a missing user', async () => {
    const mock = mockDatabase().on('select', 'users', []);
    await expect(
      new UserService(mock.database, config).getProfile('student-id'),
    ).rejects.toThrow(NotFoundException);
  });
});
