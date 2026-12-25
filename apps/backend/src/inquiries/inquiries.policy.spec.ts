import { inquiryStatuses, Permission } from '#/db/schema/index';
import {
  canSeeAuthor,
  canTransitionInquiry,
  canViewInquiry,
  isDisclosed,
} from './inquiries.policy.ts';

const author = { id: 'author', permissions: 0 };
const other = { id: 'other', permissions: 0 };
const admin = { id: 'admin', permissions: Permission.isAdmin };
const council = { id: 'council', permissions: Permission.isStudentCouncil };

describe('inquiry policy', () => {
  it('discloses only answered 전체 공개 inquiries', () => {
    for (const status of inquiryStatuses) {
      const answered = status === '답변 완료' || status === '처리 완료';
      expect(isDisclosed({ scope: '전체 공개', status })).toBe(answered);
      expect(isDisclosed({ scope: '학생회만', status })).toBe(false);
      const inquiry = {
        scope: '전체 공개' as const,
        status,
        authorId: 'author',
      };
      expect(canViewInquiry(other, inquiry)).toBe(answered);
      expect(canViewInquiry(author, inquiry)).toBe(true);
      expect(canViewInquiry(council, inquiry)).toBe(true);
    }
  });

  it('hides anonymous authors from everyone but the author and the 서비스 관리자', () => {
    const inquiry = { anonymous: true, authorId: 'author' };
    expect(canSeeAuthor(author, inquiry)).toBe(true);
    expect(canSeeAuthor(admin, inquiry)).toBe(true);
    expect(canSeeAuthor(council, inquiry)).toBe(false);
    expect(canSeeAuthor(other, inquiry)).toBe(false);
    expect(canSeeAuthor(other, { anonymous: false, authorId: 'author' })).toBe(
      true,
    );
  });

  it('follows 접수 → 답변 완료 → 처리 완료 or 반려', () => {
    expect(canTransitionInquiry('접수', '답변 완료')).toBe(true);
    expect(canTransitionInquiry('접수', '반려')).toBe(true);
    expect(canTransitionInquiry('답변 완료', '처리 완료')).toBe(true);
    expect(canTransitionInquiry('답변 완료', '반려')).toBe(true);
    expect(canTransitionInquiry('답변 완료', '접수')).toBe(false);
    expect(canTransitionInquiry('처리 완료', '반려')).toBe(false);
    expect(canTransitionInquiry('반려', '답변 완료')).toBe(false);
  });
});
