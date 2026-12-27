/** 여러 API가 함께 쓰는 모양 */

export interface PersonRef {
  id: string;
  name: string | null;
}

export interface DepartmentRef {
  id: number;
  name: string;
}

/** 이름을 지운 계정이거나 이름이 없을 때 보일 말 */
export const nameOf = (person: PersonRef | null | undefined, empty = '없음') =>
  person?.name ?? empty;

/** 활동·업무 번호: 24 → #024 */
export const numberOf = (id: number) => `#${String(id).padStart(3, '0')}`;
