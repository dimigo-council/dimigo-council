import { z } from 'zod';
import { addDays } from '#/common/dates';
import { rowId } from '#/common/ids';
import { queryBoolean } from '#/common/pagination';

/** Longest range one request may ask for: a month view with its leading and trailing weeks. */
const MAX_DAYS = 62;

/** CAL-R1. Seoul calendar days, both included. */
export const calendarQuerySchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    /** 부서 일정 */
    department: queryBoolean.default(false),
    /** 학생회 전체 일정 */
    council: queryBoolean.default(false),
  })
  .refine(({ from, to }) => from <= to && to <= addDays(from, MAX_DAYS), {
    message: `Choose a range of up to ${MAX_DAYS} days`,
  });
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;

/** 종일 events take dates, the last one included. Others take instants. */
const time = z
  .discriminatedUnion('allDay', [
    z.object({
      allDay: z.literal(false),
      start: z.iso.datetime({ offset: true }),
      end: z.iso.datetime({ offset: true }),
    }),
    z.object({
      allDay: z.literal(true),
      start: z.iso.date(),
      end: z.iso.date(),
    }),
  ])
  .refine(({ start, end }) => new Date(start) <= new Date(end), {
    message: 'The end must not be before the start',
  });
export type EventTime = z.infer<typeof time>;

const eventFields = z.object({
  title: z.string().trim().min(1).max(200),
  time,
  description: z.string().trim().max(5000),
  /** 장소 또는 접속 링크 */
  location: z.string().trim().max(500).nullable(),
  activityId: rowId.nullable(),
  /** Without any participant, the whole council sees the event. */
  departmentIds: z.array(rowId).max(100),
  memberIds: z.array(z.uuid()).max(200),
});

export const createEventDtoSchema = eventFields
  .partial()
  .required({ title: true, time: true });
export type CreateEventDto = z.infer<typeof createEventDtoSchema>;

export const updateEventDtoSchema = eventFields
  .partial()
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: 'Nothing to change',
  });
export type UpdateEventDto = z.infer<typeof updateEventDtoSchema>;
