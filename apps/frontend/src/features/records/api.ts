import { api, listAll, notFoundAs } from '../../lib/api.ts';

/** 활동 기록 API (백엔드 /records, 기능 명세서 5.7). PDF는 사이트 관리자가 정적 파일로 배포한다. */

export interface ActivityRecord {
  id: string;
  title: string;
  publishedAt: string;
  /** 사이트 안의 경로(/records/…)나 전체 주소 */
  file: string;
}

/** 최근에 게시한 순 */
export const listRecords = () => listAll<ActivityRecord>('/records');

export const getRecord = (id: string) =>
  api<ActivityRecord>(`/records/${encodeURIComponent(id)}`).catch(
    notFoundAs('활동 기록을 찾을 수 없어요.'),
  );
