/* 활동·업무·질의 화면이 함께 쓰는 부서·구성원 고르기 */
import { Select } from '../../components/ui/index.ts';
import type { DepartmentRef } from '../../lib/types.ts';
import { affiliationOf, type CouncilMember } from './api.ts';

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
}

/** 부서 고르기. null이면 부서 없음. */
export function DepartmentSelect({
  departments,
  value,
  onChange,
  ...rest
}: Omit<FieldProps, 'label'> & {
  label?: string;
  departments: DepartmentRef[];
  value: number | null;
  onChange: (id: number | null) => void;
}) {
  return (
    <Select
      label="담당 부서"
      {...rest}
      value={value ?? ''}
      onChange={(event) => onChange(Number(event.target.value) || null)}
    >
      <option value="">부서 없음</option>
      {departments.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </Select>
  );
}

/** 학생회 구성원 한 명 고르기 */
export function MemberSelect({
  members,
  value,
  onChange,
  ...rest
}: FieldProps & {
  members: CouncilMember[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Select
      {...rest}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {!members.some((member) => member.id === value) && (
        <option value="">선택해 주세요</option>
      )}
      {members.map((member) => (
        <option key={member.id} value={member.id}>
          {member.name} ({affiliationOf(member)})
        </option>
      ))}
    </Select>
  );
}
