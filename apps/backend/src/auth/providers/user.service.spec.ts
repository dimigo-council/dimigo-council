import { NotFoundException } from '@nestjs/common';
import { getTableColumns } from 'drizzle-orm';
import { users } from '#/db/schema/index';
import { mockDatabase } from '../../../test/mock-db.ts';
import { UserService } from './user.service.ts';

describe('UserService.getProfile', () => {
  it('selects only the user data an access token carries', async () => {
    const row = { id: 'student-id' };
    const mock = mockDatabase().on('select', 'users', [row]);

    await expect(
      new UserService(mock.database).getProfile('student-id'),
    ).resolves.toBe(row);

    const { googleSub: _googleSub, ...expected } = getTableColumns(users);
    expect(mock.queries('select', 'users')[0].arg('select')).toEqual(expected);
  });

  it('reports a missing user', async () => {
    const mock = mockDatabase().on('select', 'users', []);
    await expect(
      new UserService(mock.database).getProfile('student-id'),
    ).rejects.toThrow(NotFoundException);
  });
});
