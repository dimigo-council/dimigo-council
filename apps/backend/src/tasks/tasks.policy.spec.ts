import { Permission } from '#/db/schema/index';
import {
  canChangeProgress,
  canDecide,
  canRequestReview,
  canReview,
} from './tasks.policy.ts';

const council = Permission.isStudentCouncil;
const task = { assignerId: 'giver', assigneeId: 'doer', reviewerId: 'checker' };
const viewer = (id: string, permissions: number = council) => ({
  id,
  permissions,
});

describe('task permissions', () => {
  it('gives each step to its own role, and all of them to the 서비스 관리자', () => {
    const allowed = (rule: typeof canReview) =>
      ['giver', 'doer', 'checker', 'other'].filter((id) =>
        rule(viewer(id), task),
      );
    expect(allowed(canChangeProgress)).toEqual(['giver', 'doer']);
    expect(allowed(canRequestReview)).toEqual(['doer']);
    expect(allowed(canReview)).toEqual(['checker']);
    const admin = viewer('admin', Permission.isAdmin);
    expect(canReview(admin, task)).toBe(true);
    expect(canRequestReview(admin, task)).toBe(true);
  });

  it('allows 완료 only after a 검토 요청, and 보완 요청 after 완료 too', () => {
    expect(canDecide('진행 중', '완료')).toBe(false);
    expect(canDecide('진행 중', '보완 요청')).toBe(false);
    expect(canDecide('검토 요청', '완료')).toBe(true);
    expect(canDecide('검토 요청', '보완 요청')).toBe(true);
    expect(canDecide('완료', '보완 요청')).toBe(true);
    expect(canDecide('완료', '완료')).toBe(false);
  });
});
