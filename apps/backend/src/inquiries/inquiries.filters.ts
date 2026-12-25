import { eq, or, type SQL } from 'drizzle-orm';
import { isCouncil, type Viewer } from '#/common/viewer';
import { inquiries } from '#/db/schema/index';

/**
 * The SQL form of canViewInquiry in inquiries.policy.ts. Signed-out visitors
 * (`null`) see 전체 공개 inquiries only.
 */
export function visibleInquiries(viewer: Viewer | null): SQL | undefined {
  if (viewer && isCouncil(viewer)) return undefined;
  const isPublic = eq(inquiries.scope, '전체 공개');
  return viewer ? or(isPublic, eq(inquiries.authorId, viewer.id)) : isPublic;
}
