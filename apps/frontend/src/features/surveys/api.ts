import { api, listAll, notFoundAs } from '../../lib/api.ts';
import { dayDiff } from '../../lib/date.ts';

/** 설문 API (백엔드 /surveys, 기능 명세서 5.5) */

interface QuestionBase {
  id: string;
  title: string;
  required: boolean;
}

export type ChoiceQuestion = QuestionBase & {
  type: 'single' | 'multiple';
  options: string[];
  /** 복수 선택만. 없으면 모두 고를 수 있다. */
  maxSelections?: number;
};
export type TextQuestion = QuestionBase & {
  type: 'short' | 'long';
  maxLength: number;
};
export type Question = ChoiceQuestion | TextQuestion;

export const questionTypes = {
  single: '단일 선택',
  multiple: '복수 선택',
  short: '단답형',
  long: '장문형',
} as const satisfies Record<Question['type'], string>;

export const hasOptions = (question: Question): question is ChoiceQuestion =>
  question.type === 'single' || question.type === 'multiple';

export type AnswerValue = string | string[];
export type Answers = Record<string, AnswerValue>;

export const isAnswered = (value: AnswerValue | undefined) =>
  Array.isArray(value) ? value.length > 0 : Boolean(value?.trim());

export type SurveyStatus = '작성 중' | '예정' | '진행 중' | '마감';

export interface Survey {
  id: number;
  title: string;
  intro: string;
  /** 응답 학년 */
  grades: number[];
  /** 전교생, 1학년, 2학년 */
  audience: string;
  collectsClass: boolean;
  /** 방문자에게는 학생회 활동이면 null */
  activity: { id: number; title: string } | null;
  opensAt: string | null;
  /** 응답이 끝나는 때. 조기 마감했으면 그 시각이다. */
  closesAt: string | null;
  status: SurveyStatus;
  questionCount: number;
  responses: number;
  /** 0~1 */
  participationRate: number;
  myStatus: 'none' | 'submitted';
  canRespond: boolean;
  blockedReason:
    | '시작 전'
    | '마감'
    | '응답 완료'
    | '대상 학년 아님'
    | '학년/반 정보 없음'
    | null;
}

export interface SurveyDetail extends Survey {
  questions: Question[];
  /** 게시할 때 정한 마감일 (학생회만) */
  deadline: string | null;
}

export interface ClassCount {
  grade: number;
  classNumber: number;
  count: number;
}

export interface ChoiceResult {
  id: string;
  title: string;
  type: 'single' | 'multiple';
  answered: number;
  rows: {
    label: string;
    count: number;
    /** 이 문항에 답한 사람 가운데 비율 */
    ratio: number;
    byClass?: ClassCount[];
  }[];
}

export interface TextResult {
  id: string;
  title: string;
  type: 'short' | 'long';
  answered: number;
  answers: string[];
}

export interface SurveyResults {
  survey: Survey;
  questionCount: number;
  respondents: number;
  participationRate: number;
  daysLeft: number | null;
  questions: (ChoiceResult | TextResult)[];
}

/** 작성 화면에서 저장하는 내용 */
export interface SurveyDraft {
  title: string;
  intro: string;
  activityId: number | null;
  grades: number[];
  collectsClass: boolean;
  opensAt: string | null;
  closesAt: string | null;
  questions: Question[];
}

export type SurveySort = 'closing' | 'participation';

/** 게시된 설문. 마감된 설문은 뒤에 온다. 학생회 모드에서는 예정인 설문도 온다. */
export const listSurveys = (
  query: { mode?: 'visitor'; sort?: SurveySort } = {},
) => listAll<Survey>('/surveys', query);

export const getSurvey = (id: string | number) =>
  api<SurveyDetail>(`/surveys/${id}`).catch(
    notFoundAs('설문을 찾을 수 없어요.'),
  );

export const submitResponse = (id: number, answers: Answers) =>
  api(`/surveys/${id}/responses`, { method: 'POST', body: { answers } });

/* ---------- 학생회 ---------- */

/** 가장 최근에 임시 저장한 내 설문 (SRV-C2) */
export const getLatestDraft = () =>
  api<SurveyDetail | null | undefined>('/surveys/drafts/latest');

export const saveSurvey = (id: number | null, body: SurveyDraft) =>
  id === null
    ? api<SurveyDetail>('/surveys', { method: 'POST', body })
    : api<SurveyDetail>(`/surveys/${id}`, { method: 'PATCH', body });

export const deleteSurvey = (id: number) =>
  api<void>(`/surveys/${id}`, { method: 'DELETE' });

export const publishSurvey = (id: number) =>
  api<SurveyDetail>(`/surveys/${id}/publish`, { method: 'POST' });

export const unpublishSurvey = (id: number) =>
  api<SurveyDetail>(`/surveys/${id}/unpublish`, { method: 'POST' });

export const setAccepting = (id: number, accepting: boolean) =>
  api<SurveyDetail>(`/surveys/${id}/accepting`, {
    method: 'PATCH',
    body: { accepting },
  });

export const getSurveyResults = (id: string | number) =>
  api<SurveyResults>(`/surveys/${id}/results`).catch(
    notFoundAs('설문을 찾을 수 없어요.'),
  );

/* ---------- 표시 ---------- */

/** D-9, 오늘 마감 */
export function ddayOf(closesAt: string) {
  const days = dayDiff(Date.now(), closesAt);
  return days <= 0 ? '오늘 마감' : `D-${days}`;
}

export const percent = (ratio: number) =>
  `${Math.round(Math.min(1, ratio) * 100)}%`;
