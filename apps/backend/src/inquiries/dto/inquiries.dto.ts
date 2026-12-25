import { z } from 'zod';
import { queryRowId, rowId } from '#/common/ids';
import { createActivityDtoSchema } from '#/activities/dto/activities.dto';
import { paginationQuerySchema, queryBoolean } from '#/common/pagination';
import { viewMode } from '#/common/viewer';
import { inquiryScopes, inquiryStatuses } from '#/db/schema/index';

const anonymousNeedsPublic = {
  message: '익명 is available only for 전체 공개 inquiries',
  path: ['anonymous'],
};

export const inquiryListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(inquiryStatuses).optional(),
  /** 내 질의만 보기 */
  mine: queryBoolean.optional(),
  departmentId: queryRowId.optional(),
  mode: viewMode.optional(),
});
export type InquiryListQuery = z.infer<typeof inquiryListQuerySchema>;

/** SGT-C1 */
export const createInquiryDtoSchema = z
  .object({
    title: z.string().trim().min(1).max(60),
    body: z.string().trim().min(1).max(1000),
    scope: z.enum(inquiryScopes).default('학생회만'),
    anonymous: z.boolean().default(false),
  })
  .refine(
    (value) => !value.anonymous || value.scope === '전체 공개',
    anonymousNeedsPublic,
  );
export type CreateInquiryDto = z.infer<typeof createInquiryDtoSchema>;

/** SGT-U3 */
export const inquiryScopeDtoSchema = z
  .object({
    scope: z.enum(inquiryScopes),
    anonymous: z.boolean().default(false),
  })
  .refine(
    (value) => !value.anonymous || value.scope === '전체 공개',
    anonymousNeedsPublic,
  );
export type InquiryScopeDto = z.infer<typeof inquiryScopeDtoSchema>;

export const inquiryDepartmentDtoSchema = z.object({
  departmentId: rowId.nullable(),
});
export type InquiryDepartmentDto = z.infer<typeof inquiryDepartmentDtoSchema>;

/**
 * SGT-U1 처리. `body` is the answer for 답변 완료 and 처리 완료, and the
 * reason for 반려.
 */
export const answerInquiryDtoSchema = z.object({
  status: z.enum(['답변 완료', '처리 완료', '반려']),
  body: z.string().trim().min(1).max(1000).optional(),
  departmentId: rowId.optional(),
});
export type AnswerInquiryDto = z.infer<typeof answerInquiryDtoSchema>;

export const linkActivityDtoSchema = z.object({
  activityId: rowId,
});
export type LinkActivityDto = z.infer<typeof linkActivityDtoSchema>;

/** SGT-U2 새 활동으로 등록. What is left out is filled in by InquiriesService.createActivity. */
export const activityFromInquiryDtoSchema = createActivityDtoSchema
  .omit({ inquiryIds: true })
  .extend({
    title: createActivityDtoSchema.shape.title.optional(),
    scope: createActivityDtoSchema.shape.scope.unwrap().optional(),
  });
export type ActivityFromInquiryDto = z.infer<
  typeof activityFromInquiryDtoSchema
>;
