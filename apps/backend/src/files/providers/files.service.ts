import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { and, eq, lt } from 'drizzle-orm';
import type { Viewer } from '#/common/viewer';
import { DatabaseService, type Db } from '#/db/database.service';
import { files } from '#/db/schema/index';
import {
  attachedFileColumns,
  readableFiles,
  unattachedFiles,
  type AttachedFile,
} from '../attachments.ts';
import { uploadDirectory } from '../upload-directory.ts';

const DAY_MS = 86_400_000;

/** The parts of a stored multipart file this service uses. */
export interface UploadedFileInfo {
  originalname: string;
  mimetype: string;
  size: number;
  filename: string;
  path: string;
}

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  private get db(): Db {
    return this.database.db;
  }

  /** Records a file the interceptor has already written to disk. */
  async save(viewer: Viewer, file: UploadedFileInfo): Promise<AttachedFile> {
    // Multipart parsing reads names as latin1 unless the client says otherwise.
    const name = Buffer.from(file.originalname, 'latin1').toString('utf8');
    try {
      const [saved] = await this.db
        .insert(files)
        .values({
          ownerId: viewer.id,
          name,
          mimeType: file.mimetype,
          size: file.size,
          storageKey: file.filename,
        })
        .returning(attachedFileColumns);
      return saved;
    } catch (error) {
      await unlink(file.path).catch(() => undefined);
      throw error;
    }
  }

  async open(
    viewer: Viewer,
    id: string,
  ): Promise<AttachedFile & { storageKey: string; directory: string }> {
    const [file] = await this.db
      .select({ ...attachedFileColumns, storageKey: files.storageKey })
      .from(files)
      .where(and(eq(files.id, id), readableFiles(this.db, viewer)))
      .limit(1);
    if (!file) throw new NotFoundException('File not found');
    return { ...file, directory: uploadDirectory(this.config) };
  }

  /** Removes files left behind by unsent messages and by deleted messages and tasks. */
  @Cron('0 30 * * * *', { waitForCompletion: true })
  async deleteUnattached(): Promise<void> {
    const deleted = await this.db
      .delete(files)
      .where(
        and(
          lt(files.createdAt, new Date(Date.now() - DAY_MS)),
          unattachedFiles(this.db),
        ),
      )
      .returning({ storageKey: files.storageKey });
    for (const { storageKey } of deleted)
      await unlink(resolve(uploadDirectory(this.config), storageKey)).catch(
        (error: unknown) =>
          this.logger.warn(`Could not delete upload ${storageKey}`, error),
      );
  }
}
