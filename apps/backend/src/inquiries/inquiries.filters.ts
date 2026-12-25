import { and, eq, inArray, or, type SQL } from 'drizzle-orm';
import { isCouncil, type Viewer } from '#/common/viewer';
import { inquiries } from '#/db/schema/index';

/**
 * The SQL form of canViewInquiry in inquiries.policy.ts. Signed-out visitors
 * (`null`) see 공개된 질의 only.
 */
export function visibleInquiries(viewer: Viewer | null): SQL | undefined {
  if (viewer && isCouncil(viewer)) return undefined;
  const disclosed = and(
    eq(inquiries.scope, '전체 공개'),
    inArray(inquiries.status, ['답변 완료', '처리 완료']),
  );
  return viewer ? or(disclosed, eq(inquiries.authorId, viewer.id)) : disclosed;
}
