import { z } from 'zod';
import { paginationQuerySchema, queryBoolean } from '#/common/pagination';
import { notificationFeatures } from '#/db/schema/index';

export const notificationListQuerySchema = paginationQuerySchema.extend({
  /** 읽지 않음 */
  unread: queryBoolean.default(false),
});
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

export const preferenceDtoSchema = z.object({
  feature: z.enum(notificationFeatures),
  enabled: z.boolean(),
});
export type PreferenceDto = z.infer<typeof preferenceDtoSchema>;
