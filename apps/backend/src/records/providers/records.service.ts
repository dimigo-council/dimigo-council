import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { count, desc, eq, isNotNull, notInArray, sql } from 'drizzle-orm';
import { offsetOf, pageOf, type Page } from '#/common/pagination';
import { containsText } from '#/common/search';
import { DatabaseService, type Db } from '#/db/database.service';
import { activityRecords, users } from '#/db/schema/index';
import { notify } from '#/notifications/notify';
import {
  recordManifestSchema,
  type RecordListQuery,
  type RecordManifest,
} from '../dto/records.dto.ts';

type ActivityRecord = typeof activityRecords.$inferSelect;

const DAY_MS = 86_400_000;

/**
 * 활동 기록 (5.7). The 사이트 관리자 deploys the PDFs with a list at
 * ACTIVITY_RECORDS_URL. The server reads the list so it can search the records
 * and notify users of new ones.
 */
@Injectable()
export class RecordsService {
  private readonly logger = new Logger(RecordsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  private get db(): Db {
    return this.database.db;
  }

  /** ACT-R1 */
  async list(query: RecordListQuery): Promise<Page<ActivityRecord>> {
    const where = query.search
      ? containsText(activityRecords.title, query.search)
      : undefined;
    const rows = await this.db
      .select()
      .from(activityRecords)
      .where(where)
      .orderBy(desc(activityRecords.publishedAt), desc(activityRecords.id))
      .limit(query.pageSize)
      .offset(offsetOf(query));
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(activityRecords)
      .where(where);
    return pageOf(rows, total, query);
  }

  /** ACT-R2 */
  async get(id: string): Promise<ActivityRecord> {
    const [row] = await this.db
      .select()
      .from(activityRecords)
      .where(eq(activityRecords.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Record not found');
    return row;
  }

  /** Reads the deployed list. When it cannot be read, the records stay as they were. */
  @Cron('30 * * * * *', { waitForCompletion: true })
  async refresh(): Promise<void> {
    const url = this.config.get<string>('ACTIVITY_RECORDS_URL');
    if (!url) return;
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await this.replace(recordManifestSchema.parse(await response.json()));
    } catch (error) {
      this.logger.warn(
        `Could not read the activity records: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /** Makes the table match the deployed list and notifies every user of new records. */
  async replace(manifest: RecordManifest): Promise<void> {
    await this.db.transaction(async (tx) => {
      // One server at a time, so two of them do not both see a record as new.
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext('activity_records'))`,
      );
      const existing = await tx.select().from(activityRecords);
      const known = new Map(existing.map((row) => [row.id, row]));
      const ids = manifest.map((item) => item.id);
      await tx
        .delete(activityRecords)
        .where(ids.length ? notInArray(activityRecords.id, ids) : undefined);
      for (const item of manifest) {
        const values = { ...item, publishedAt: new Date(item.publishedAt) };
        const before = known.get(item.id);
        if (
          before &&
          before.title === values.title &&
          before.file === values.file &&
          before.publishedAt.getTime() === values.publishedAt.getTime()
        )
          continue;
        await tx.insert(activityRecords).values(values).onConflictDoUpdate({
          target: activityRecords.id,
          set: values,
        });
        // The first import brings in old records too, which are not news.
        const isNews =
          known.size > 0 || Date.now() - values.publishedAt.getTime() < DAY_MS;
        if (!before && isNews)
          await notify(tx, {
            type: '새 활동 기록',
            to: isNotNull(users.onboardingCompletedAt),
            summary: `새 활동 기록이 등록되었어요: ${item.title}`,
            target: { type: 'record', id: item.id },
          });
      }
    });
  }
}
