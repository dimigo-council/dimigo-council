import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '#/db/database.service';
import { authUserColumns, type AuthUser } from '../auth-user.ts';
import { users } from '#/db/schema/index';
import { eq } from 'drizzle-orm';

@Injectable()
export class UserService {
  constructor(private readonly database: DatabaseService) {}

  private get db(): DatabaseService['db'] {
    return this.database.db;
  }

  async getProfile(userId: string): Promise<AuthUser> {
    const [profile] = await this.db
      .select(authUserColumns)
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!profile) throw new NotFoundException();
    return profile;
  }
}
