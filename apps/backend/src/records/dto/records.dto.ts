import { z } from 'zod';
import { paginationQuerySchema } from '#/common/pagination';

export const recordListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(80).optional(),
});
export type RecordListQuery = z.infer<typeof recordListQuerySchema>;

/** The list deployed with the PDFs. An id must stay the same when a record is edited. */
export const recordManifestSchema = z
  .array(
    z.object({
      id: z.string().trim().min(1).max(200),
      title: z.string().trim().min(1),
      publishedAt: z.union([
        z.iso.datetime({ offset: true }),
        z.iso.date().transform((day) => `${day}T00:00:00+09:00`),
      ]),
      /** Path on the site, or a full address. */
      file: z.string().regex(/^(?:\/(?!\/)|https?:\/\/)\S+$/),
    }),
  )
  .refine((items) => new Set(items.map(({ id }) => id)).size === items.length, {
    message: 'Record ids must be unique',
  });
export type RecordManifest = z.infer<typeof recordManifestSchema>;
