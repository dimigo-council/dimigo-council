import {
  and,
  asc,
  eq,
  exists,
  inArray,
  notExists,
  or,
  type SQL,
} from 'drizzle-orm';
import { BadRequestException } from '@nestjs/common';
import { isAdmin, type Viewer } from '#/common/viewer';
import type { Db } from '#/db/database.service';
import {
  activities,
  chatMembers,
  chatMessageFiles,
  chatMessages,
  departmentMembers,
  files,
  taskFiles,
  tasks,
} from '#/db/schema/index';

type Reader = Pick<Db, 'select'>;

export interface AttachedFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export const attachedFileColumns = {
  id: files.id,
  name: files.name,
  mimeType: files.mimeType,
  size: files.size,
};

/** 업무 참여자: the 배정자, 담당자, 검토자 and members of the 담당 부서. */
export function participatesInTask(
  db: Reader,
  viewer: Viewer,
): SQL | undefined {
  if (isAdmin(viewer)) return undefined;
  return or(
    eq(tasks.assignerId, viewer.id),
    eq(tasks.assigneeId, viewer.id),
    eq(tasks.reviewerId, viewer.id),
    inArray(tasks.departmentId, ownDepartment(db, viewer)),
  );
}

function ownDepartment(db: Reader, viewer: Viewer) {
  return db
    .select({ departmentId: departmentMembers.departmentId })
    .from(departmentMembers)
    .where(eq(departmentMembers.userId, viewer.id));
}

/** Files attached to each task, oldest first. Check who may see them before calling. */
export async function attachmentsOf(
  db: Reader,
  taskIds: number[],
): Promise<Map<number, AttachedFile[]>> {
  const result = new Map<number, AttachedFile[]>();
  if (taskIds.length === 0) return result;
  const rows = await db
    .select({ taskId: taskFiles.taskId, ...attachedFileColumns })
    .from(taskFiles)
    .innerJoin(files, eq(files.id, taskFiles.fileId))
    .where(inArray(taskFiles.taskId, taskIds))
    .orderBy(asc(taskFiles.createdAt), asc(files.name));
  for (const { taskId, ...file } of rows)
    result.set(taskId, [...(result.get(taskId) ?? []), file]);
  return result;
}

/** Only the uploader can attach a file, so an id seen elsewhere does not give access to it. */
export async function checkOwnFiles(
  db: Reader,
  viewer: Viewer,
  fileIds: string[],
): Promise<void> {
  if (fileIds.length === 0) return;
  const owned = await db
    .select({ id: files.id })
    .from(files)
    .where(and(inArray(files.id, fileIds), eq(files.ownerId, viewer.id)));
  if (owned.length !== new Set(fileIds).size)
    throw new BadRequestException('File not found');
}

/** Files no task and no message uses. */
export function unattachedFiles(db: Reader): SQL {
  return and(
    notExists(
      db
        .select({ fileId: taskFiles.fileId })
        .from(taskFiles)
        .where(eq(taskFiles.fileId, files.id)),
    ),
    notExists(
      db
        .select({ fileId: chatMessageFiles.fileId })
        .from(chatMessageFiles)
        .where(eq(chatMessageFiles.fileId, files.id)),
    ),
  )!;
}

/**
 * Files the viewer may download: their own uploads until they are attached,
 * files of tasks they take part in or whose activity they are responsible for
 * (AGD-R4), and files in chat rooms they are in.
 */
export function readableFiles(db: Reader, viewer: Viewer): SQL | undefined {
  if (isAdmin(viewer)) return undefined;
  return or(
    and(eq(files.ownerId, viewer.id), unattachedFiles(db)),
    exists(
      db
        .select({ fileId: taskFiles.fileId })
        .from(taskFiles)
        .innerJoin(tasks, eq(tasks.id, taskFiles.taskId))
        .leftJoin(activities, eq(activities.id, tasks.activityId))
        .where(
          and(
            eq(taskFiles.fileId, files.id),
            or(
              participatesInTask(db, viewer),
              eq(activities.ownerId, viewer.id),
              inArray(activities.departmentId, ownDepartment(db, viewer)),
            ),
          ),
        ),
    ),
    exists(
      db
        .select({ fileId: chatMessageFiles.fileId })
        .from(chatMessageFiles)
        .innerJoin(
          chatMessages,
          eq(chatMessages.id, chatMessageFiles.messageId),
        )
        .innerJoin(chatMembers, eq(chatMembers.roomId, chatMessages.roomId))
        .where(
          and(
            eq(chatMessageFiles.fileId, files.id),
            eq(chatMembers.userId, viewer.id),
          ),
        ),
    ),
  );
}
