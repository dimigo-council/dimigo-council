import { z } from 'zod';
import { queryRowId } from '#/common/ids';
import { paginationQuerySchema } from '#/common/pagination';
import { viewMode } from '#/common/viewer';

/** 검색 대상 (5.11) */
export const searchTypes = [
  '활동',
  '설문',
  '질의',
  '활동 기록',
  '업무',
  '채팅 메시지',
  '일정',
] as const;
export type SearchType = (typeof searchTypes)[number];

/** Dates are Seoul calendar days, both included. */
export const searchQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(80),
  mode: viewMode.optional(),
  type: z.enum(searchTypes).optional(),
  departmentId: queryRowId.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;
