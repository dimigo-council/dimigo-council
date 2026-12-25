import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { DatabaseService, type Db } from '#/db/database.service';
import { users } from '#/db/schema/index';
import { authUserColumns, type AuthUser } from '../auth-user.ts';
import { grantedPermissions } from '../helpers/granted-permissions.ts';

@Injectable()
export class UserService {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  private get db(): Db {
    return this.database.db;
  }

  /** The user as the database has them now, with the permissions from ENV. */
  async find(userId: string): Promise<AuthUser | null> {
    const [user] = await this.db
      .select(authUserColumns)
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user) return null;
    return { ...user, permissions: grantedPermissions(this.config, user) };
  }

  async getProfile(userId: string): Promise<AuthUser> {
    const profile = await this.find(userId);
    if (!profile) throw new NotFoundException('User not found');
    return profile;
  }
}
