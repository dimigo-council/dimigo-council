import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { PG_FOREIGN_KEY_VIOLATION, mapPgError } from '#/common/database-errors';
import { daysUntil } from '#/common/dates';
import { offsetOf, pageOf, type Page } from '#/common/pagination';
import {
  departmentIdOf,
  loadDepartments,
  loadPeople,
  refOf,
  type DepartmentRef,
  type PersonRef,
} from '#/common/people';
import { inMode, isCouncil, type Viewer } from '#/common/viewer';
import { DatabaseService, type Db } from '#/db/database.service';
import {
  activities,
  surveyParticipants,
  surveyResponses,
  surveys,
  users,
  type SurveyQuestion,
} from '#/db/schema/index';
import { RealtimeService } from '#/realtime/providers/realtime.service';
import type {
  SurveyDraftDto,
  SurveyListQuery,
  SurveyResponseDto,
} from '../dto/surveys.dto.ts';
import { notifySurveyClosed } from '../surveys.notifications.ts';
import {
  openSurveys,
  participationOrder,
  visibleSurveys,
} from '../surveys.filters.ts';
import {
  audienceLabel,
  checkAnswers,
  countByClass,
  isEligible,
  participationRate,
  publishProblems,
  summarizeQuestions,
  surveyStageLabel,
  surveyStatus,
  targetCount,
  type ClassCount,
  type QuestionResult,
  type SurveyStatus,
} from '../surveys.policy.ts';

type SurveyRow = typeof surveys.$inferSelect;
type TargetGroups = {
  grade: number | null;
  hasClass: boolean;
  total: number;
}[];

export interface SurveySummary {
  id: number;
  title: string;
  intro: string;
  department: DepartmentRef | null;
  /** Shown to council members only. */
  owner: PersonRef | null;
  grades: number[];
  audience: string;
  collectsClass: boolean;
  /** Hidden from visitors when the activity is 학생회 only. */
  activity: { id: number; title: string } | null;
  opensAt: Date | null;
  /** When responses stop: the early close time, or the deadline. */
  closesAt: Date | null;
  stage: 'draft' | 'scheduled' | 'published';
  status: SurveyStatus;
  isClosed: boolean;
  questionCount: number;
  responses: number;
  target: number;
  participationRate: number;
  myStatus: 'none' | 'submitted';
  canRespond: boolean;
  /** Why the viewer cannot respond; null when they can. */
  blockedReason: BlockedReason | null;
  savedAt: Date;
}

export interface SurveyDetail extends SurveySummary {
  questions: SurveyQuestion[];
  /** The deadline set when publishing, even after an early close. Council only. */
  deadline: Date | null;
}

export interface SurveyResults {
  survey: SurveySummary;
  questionCount: number;
  respondents: number;
  /** Only for surveys that collect 학년 and 반. */
  respondentsByClass?: ClassCount[];
  target: number;
  participationRate: number;
  daysLeft: number | null;
  questions: QuestionResult[];
}

type BlockedReason =
  '시작 전' | '마감' | '응답 완료' | '대상 학년 아님' | '학년/반 정보 없음';

/** SRV-C3: the reason shown when only the questions can be seen. */
function blockedReasonFor(
  status: SurveyStatus,
  submitted: boolean,
  viewer: Viewer,
  row: SurveyRow,
): BlockedReason | null {
  if (submitted) return '응답 완료';
  if (status === '마감') return '마감';
  if (status !== '진행 중') return '시작 전';
  if (isEligible(viewer, row)) return null;
  return row.collectsClass && (viewer.grade == null || viewer.class == null)
    ? '학년/반 정보 없음'
    : '대상 학년 아님';
}

/** When responses stop. */
const closes = sql`coalesce(${surveys.closedAt}, ${surveys.closesAt})`;

@Injectable()
export class SurveysService {
  constructor(
    private readonly database: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  private get db(): Db {
    return this.database.db;
  }

  private statusFilter(status: SurveyListQuery['status']): SQL | undefined {
    const now = new Date();
    switch (status) {
      case '작성 중':
        return eq(surveys.stage, 'draft');
      case '예정':
        return and(eq(surveys.stage, 'published'), gt(surveys.opensAt, now));
      case '진행 중':
        return openSurveys(now);
      case '마감':
        return and(
          eq(surveys.stage, 'published'),
          lte(surveys.opensAt, now),
          or(isNotNull(surveys.closedAt), lte(surveys.closesAt, now)),
        );
      default:
        return eq(surveys.stage, 'published');
    }
  }

  /** Onboarded users grouped for 응답 대상 인원. */
  private targetGroups(): Promise<TargetGroups> {
    return this.db
      .select({
        grade: users.grade,
        hasClass: sql<boolean>`${users.class} IS NOT NULL`,
        total: count(),
      })
      .from(users)
      .where(isNotNull(users.onboardingCompletedAt))
      .groupBy(users.grade, sql`${users.class} IS NOT NULL`);
  }

  private async summaries(
    viewer: Viewer,
    rows: SurveyRow[],
  ): Promise<SurveySummary[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const activityIds = rows.flatMap((row) =>
      row.activityId ? [row.activityId] : [],
    );
    const council = isCouncil(viewer);
    const [people, departmentRefs, linked, counts, mine, groups] =
      await Promise.all([
        council
          ? loadPeople(
              this.db,
              rows.map((row) => row.ownerId),
            )
          : Promise.resolve(new Map<string, PersonRef>()),
        loadDepartments(
          this.db,
          rows.map((row) => row.departmentId),
        ),
        activityIds.length
          ? this.db
              .select({
                id: activities.id,
                title: activities.title,
                scope: activities.scope,
              })
              .from(activities)
              .where(inArray(activities.id, activityIds))
          : Promise.resolve([]),
        this.db
          .select({ surveyId: surveyResponses.surveyId, total: count() })
          .from(surveyResponses)
          .where(inArray(surveyResponses.surveyId, ids))
          .groupBy(surveyResponses.surveyId),
        this.db
          .select({ surveyId: surveyParticipants.surveyId })
          .from(surveyParticipants)
          .where(
            and(
              inArray(surveyParticipants.surveyId, ids),
              eq(surveyParticipants.userId, viewer.id),
            ),
          ),
        this.targetGroups(),
      ]);
    const activityRefs = new Map(linked.map((item) => [item.id, item]));
    const responseCounts = new Map(
      counts.map((item) => [item.surveyId, item.total]),
    );
    const answered = new Set(mine.map((item) => item.surveyId));
    const now = new Date();
    return rows.map((row) => {
      const activity = refOf(activityRefs, row.activityId);
      const status = surveyStatus(row, now);
      const responses = responseCounts.get(row.id) ?? 0;
      const target = targetCount(groups, row);
      const submitted = answered.has(row.id);
      const blockedReason = blockedReasonFor(status, submitted, viewer, row);
      return {
        id: row.id,
        title: row.title,
        intro: row.intro,
        department: refOf(departmentRefs, row.departmentId),
        owner: council ? refOf(people, row.ownerId) : null,
        grades: row.grades,
        audience: audienceLabel(row.grades),
        collectsClass: row.collectsClass,
        activity:
          activity && (council || activity.scope === '전체 공개')
            ? { id: activity.id, title: activity.title }
            : null,
        opensAt: row.opensAt,
        closesAt: row.closedAt ?? row.closesAt,
        stage: surveyStageLabel(row, now),
        status,
        isClosed: status === '마감',
        questionCount: row.questions.length,
        responses,
        target,
        participationRate: participationRate(responses, target),
        myStatus: submitted ? 'submitted' : 'none',
        canRespond: blockedReason === null,
        blockedReason,
        savedAt: row.savedAt,
      };
    });
  }

  /** SRV-R1. Closed surveys come after the others. */
  async list(
    user: Viewer,
    query: SurveyListQuery,
  ): Promise<Page<SurveySummary>> {
    const viewer = inMode(user, query.mode);
    const where = and(visibleSurveys(viewer), this.statusFilter(query.status));
    const rows = await this.db
      .select()
      .from(surveys)
      .where(where)
      .orderBy(
        sql`${closes} <= now() ASC`,
        ...(query.sort === 'participation'
          ? [sql`${participationOrder} DESC NULLS LAST`]
          : []),
        sql`CASE WHEN ${closes} > now() THEN ${closes} END ASC NULLS LAST`,
        sql`${closes} DESC`,
        desc(surveys.id),
      )
      .limit(query.pageSize)
      .offset(offsetOf(query));
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(surveys)
      .where(where);
    return pageOf(await this.summaries(viewer, rows), total, query);
  }

  private async findRow(id: number): Promise<SurveyRow> {
    const [row] = await this.db
      .select()
      .from(surveys)
      .where(eq(surveys.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Survey not found');
    return row;
  }

  private async findVisible(viewer: Viewer, id: number): Promise<SurveyRow> {
    const [row] = await this.db
      .select()
      .from(surveys)
      .where(and(eq(surveys.id, id), visibleSurveys(viewer)))
      .limit(1);
    if (!row) throw new NotFoundException('Survey not found');
    return row;
  }

  async get(viewer: Viewer, id: number): Promise<SurveyDetail> {
    const row = await this.findVisible(viewer, id);
    const [summary] = await this.summaries(viewer, [row]);
    return {
      ...summary,
      questions: row.questions,
      deadline: isCouncil(viewer) ? row.closesAt : null,
    };
  }

  /** SRV-C2 불러오기: the viewer's most recently saved draft. */
  async latestDraft(viewer: Viewer): Promise<SurveyDetail | null> {
    const [row] = await this.db
      .select()
      .from(surveys)
      .where(and(eq(surveys.stage, 'draft'), eq(surveys.ownerId, viewer.id)))
      .orderBy(desc(surveys.savedAt), desc(surveys.id))
      .limit(1);
    return row ? this.get(viewer, row.id) : null;
  }

  private draftValues(
    dto: SurveyDraftDto,
  ): Partial<typeof surveys.$inferInsert> {
    const { opensAt, closesAt, ...rest } = dto;
    return {
      ...rest,
      ...(opensAt !== undefined && {
        opensAt: opensAt ? new Date(opensAt) : null,
      }),
      ...(closesAt !== undefined && {
        closesAt: closesAt ? new Date(closesAt) : null,
      }),
    };
  }

  private mapError(error: unknown) {
    return mapPgError(
      error,
      PG_FOREIGN_KEY_VIOLATION,
      new BadRequestException('Linked activity or department not found'),
    );
  }

  /** SRV-C1, SRV-C2: every new survey starts as a draft. The department defaults to the creator's. */
  async create(viewer: Viewer, dto: SurveyDraftDto): Promise<SurveyDetail> {
    const departmentId =
      dto.departmentId === undefined
        ? await departmentIdOf(this.db, viewer.id)
        : dto.departmentId;
    let created: { id: number };
    try {
      [created] = await this.db
        .insert(surveys)
        .values({
          questions: [],
          ...this.draftValues(dto),
          departmentId,
          ownerId: viewer.id,
          stage: 'draft',
        })
        .returning({ id: surveys.id });
    } catch (error) {
      throw this.mapError(error);
    }
    return this.get(viewer, created.id);
  }

  private async findDraft(id: number): Promise<SurveyRow> {
    const row = await this.findRow(id);
    if (row.stage !== 'draft')
      throw new ConflictException('Published surveys cannot be edited');
    return row;
  }

  /** Autosave. Only drafts can change, so answers always match their questions. */
  async update(
    viewer: Viewer,
    id: number,
    dto: SurveyDraftDto,
  ): Promise<SurveyDetail> {
    await this.findDraft(id);
    try {
      await this.db
        .update(surveys)
        .set({ ...this.draftValues(dto), savedAt: new Date() })
        .where(and(eq(surveys.id, id), eq(surveys.stage, 'draft')));
    } catch (error) {
      throw this.mapError(error);
    }
    return this.get(viewer, id);
  }

  /** SRV-C1 게시. A later 시작일 schedules the survey. */
  async publish(viewer: Viewer, id: number): Promise<SurveyDetail> {
    const row = await this.findDraft(id);
    const problems = publishProblems(row);
    if (problems.length > 0) throw new BadRequestException(problems);
    try {
      await this.db
        .update(surveys)
        .set({
          stage: 'published',
          startNotifiedAt: null,
          deadlineNotifiedAt: null,
          closedNotifiedAt: null,
        })
        .where(and(eq(surveys.id, id), eq(surveys.stage, 'draft')));
    } catch (error) {
      throw this.mapError(error);
    }
    return this.get(viewer, id);
  }

  /** SRV-U2. Cancels a scheduled survey before it opens. */
  async unpublish(viewer: Viewer, id: number): Promise<SurveyDetail> {
    const row = await this.findRow(id);
    if (surveyStageLabel(row) !== 'scheduled')
      throw new ConflictException('Only scheduled surveys can be unpublished');
    await this.db
      .update(surveys)
      .set({ stage: 'draft' })
      .where(eq(surveys.id, id));
    return this.get(viewer, id);
  }

  /** SRV-U1. 마감 early, or reopen before the deadline. */
  async setAccepting(
    viewer: Viewer,
    id: number,
    accepting: boolean,
  ): Promise<SurveyDetail> {
    const row = await this.findRow(id);
    const status = surveyStatus(row);
    if (accepting) {
      if (row.closesAt && row.closesAt <= new Date())
        throw new ConflictException('A survey past its deadline cannot reopen');
      if (row.closedAt)
        await this.db
          .update(surveys)
          .set({ closedAt: null, closedNotifiedAt: null })
          .where(eq(surveys.id, id));
    } else if (status === '진행 중') {
      const now = new Date();
      await this.db.transaction(async (tx) => {
        const [closed] = await tx
          .update(surveys)
          .set({ closedAt: now, closedNotifiedAt: now })
          .where(and(eq(surveys.id, id), isNull(surveys.closedAt)))
          .returning({ id: surveys.id });
        if (closed) await notifySurveyClosed(tx, row, viewer.id);
      });
    } else if (status !== '마감')
      throw new ConflictException('Survey is not accepting responses');
    return this.get(viewer, id);
  }

  /** Only drafts can be deleted, so collected responses are never lost by accident. */
  async remove(id: number): Promise<void> {
    await this.findDraft(id);
    await this.db.delete(surveys).where(eq(surveys.id, id));
  }

  /**
   * SRV-C3. One response per user: the participation row's primary key rejects
   * a second response. The 작성자 is stored with the response but never read back.
   */
  async respond(viewer: Viewer, id: number, dto: SurveyResponseDto) {
    const row = await this.findVisible(viewer, id);
    if (surveyStatus(row) !== '진행 중')
      throw new ConflictException('Survey is not accepting responses');
    if (!isEligible(viewer, row))
      throw new ForbiddenException(
        row.collectsClass
          ? 'This survey needs the grade and class from sign-up'
          : 'This survey is for other grades',
      );
    const { answers, problems } = checkAnswers(row.questions, dto.answers);
    if (problems.length > 0) throw new BadRequestException(problems);
    await this.db.transaction(async (tx) => {
      const joined = await tx
        .insert(surveyParticipants)
        .values({ surveyId: id, userId: viewer.id })
        .onConflictDoNothing()
        .returning({ surveyId: surveyParticipants.surveyId });
      if (joined.length === 0)
        throw new ConflictException('You have already responded');
      await tx.insert(surveyResponses).values({
        surveyId: id,
        userId: viewer.id,
        answers,
        grade: row.collectsClass ? viewer.grade : null,
        classNumber: row.collectsClass ? viewer.class : null,
      });
    });
    this.realtime.publish('council', { type: 'survey.results', surveyId: id });
    return { myStatus: 'submitted' as const };
  }

  private async findPublished(id: number): Promise<SurveyRow> {
    const row = await this.findRow(id);
    if (row.stage !== 'published')
      throw new NotFoundException('Survey is not published');
    return row;
  }

  /** SRV-R2 설문 결과. */
  async results(viewer: Viewer, id: number): Promise<SurveyResults> {
    const row = await this.findPublished(id);
    const [[survey], responses] = await Promise.all([
      this.summaries(viewer, [row]),
      this.db
        .select({
          answers: surveyResponses.answers,
          grade: surveyResponses.grade,
          classNumber: surveyResponses.classNumber,
        })
        .from(surveyResponses)
        .where(eq(surveyResponses.surveyId, id)),
    ]);
    return {
      survey,
      questionCount: row.questions.length,
      respondents: responses.length,
      ...(row.collectsClass && { respondentsByClass: countByClass(responses) }),
      target: survey.target,
      participationRate: participationRate(responses.length, survey.target),
      daysLeft: survey.closesAt ? daysUntil(survey.closesAt) : null,
      questions: summarizeQuestions(
        row.questions,
        responses,
        row.collectsClass,
      ),
    };
  }
}
