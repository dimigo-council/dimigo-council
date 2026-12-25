import type { ConfigService } from '@nestjs/config';
import { Permission, STORED_PERMISSIONS } from '#/db/schema/index';

/** Whether a comma-separated list of emails in the environment has this one. */
function listed(config: ConfigService, key: string, email: string): boolean {
  return (config.get<string>(key) ?? '')
    .split(',')
    .some((item) => item.trim().toLowerCase() === email.toLowerCase());
}

/**
 * A user's 권한: the stored bits, plus 서비스 관리자 and 목록 관리자, which only
 * the server's environment grants.
 */
export function grantedPermissions(
  config: ConfigService,
  user: { email: string; permissions: number },
): number {
  let permissions = user.permissions & STORED_PERMISSIONS;
  if (listed(config, 'SERVICE_ADMIN_EMAILS', user.email))
    permissions |= Permission.isAdmin;
  if (listed(config, 'ROSTER_ADMIN_EMAILS', user.email))
    permissions |= Permission.isRosterAdmin;
  return permissions;
}
