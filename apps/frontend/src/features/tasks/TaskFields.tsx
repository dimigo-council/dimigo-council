import {
  DateField,
  FieldRow,
  Select,
  TextArea,
  TextField,
} from '../../components/ui/index.ts';
import { numberOf, type DepartmentRef } from '../../lib/types.ts';
import { listActivities, type Activity } from '../activities/api.ts';
import {
  listDepartments,
  listMembers,
  type CouncilMember,
} from '../members/api.ts';
import type { Task, TaskInput } from './api.ts';

/** 업무를 만들거나 고칠 때 고르는 것들 */
export interface TaskOptions {
  /** 완료되지 않은 활동 */
  activities: Activity[];
  members: CouncilMember[];
  departments: DepartmentRef[];
}

export async function loadTaskOptions(): Promise<TaskOptions> {
  const [activities, members, departments] = await Promise.all([
    listActivities(),
    listMembers(),
    listDepartments(),
  ]);
  return {
    activities: activities.filter((activity) => activity.status !== '완료'),
    members,
    departments,
  };
}

export type TaskErrors = Partial<Record<keyof TaskInput, string>>;

export function checkTask(input: TaskInput): TaskErrors {
  return {
    ...(!input.title.trim() && { title: '제목을 적어 주세요.' }),
    ...(!input.assigneeId && { assigneeId: '담당자를 골라 주세요.' }),
    ...(!input.reviewerId && { reviewerId: '검토자를 골라 주세요.' }),
    ...(input.dueAt < input.startAt && {
      dueAt: '마감일은 시작일보다 빠를 수 없어요.',
    }),
  };
}

/** 앞뒤 빈칸을 지운다. 빈칸만 적은 태그는 태그가 없는 것이다. */
export const cleanTask = (input: TaskInput): TaskInput => ({
  ...input,
  title: input.title.trim(),
  description: input.description.trim(),
  tag: input.tag?.trim() || null,
});

export interface TaskFieldProps {
  input: TaskInput;
  errors: TaskErrors;
  onChange: (patch: Partial<TaskInput>) => void;
}

export function TitleField({ input, errors, onChange }: TaskFieldProps) {
  return (
    <TextField
      label="제목"
      required
      maxLength={60}
      value={input.title}
      error={errors.title}
      onChange={(event) => onChange({ title: event.target.value })}
    />
  );
}

export function DescriptionField({ input, onChange }: TaskFieldProps) {
  return (
    <TextArea
      label="설명"
      maxLength={5000}
      placeholder="업무의 내용과 배경을 적어 주세요"
      value={input.description}
      onChange={(event) => onChange({ description: event.target.value })}
    />
  );
}

export function TagField({ input, onChange }: TaskFieldProps) {
  return (
    <TextField
      label="태그"
      maxLength={20}
      placeholder="태그를 적어 주세요"
      value={input.tag ?? ''}
      onChange={(event) => onChange({ tag: event.target.value || null })}
    />
  );
}

export function ActivityField({
  input,
  onChange,
  activities,
  current,
}: TaskFieldProps & {
  activities: Activity[];
  /** 지금 연결된 활동. 완료됐어도 그대로 둘 수 있다. */
  current?: Task['activity'];
}) {
  const options = activities.map(({ id, title }) => ({ id, title }));
  if (current && !options.some(({ id }) => id === current.id))
    options.unshift(current);
  return (
    <Select
      label="연결된 활동"
      value={input.activityId ?? ''}
      onChange={(event) =>
        onChange({ activityId: Number(event.target.value) || null })
      }
    >
      <option value="">연결 안 함</option>
      {options.map(({ id, title }) => (
        <option key={id} value={id}>
          {numberOf(id)} {title}
        </option>
      ))}
    </Select>
  );
}

export function ScheduleFields({
  input,
  errors,
  onChange,
  columns = 1,
}: TaskFieldProps & { columns?: number }) {
  return (
    <FieldRow $columns={columns}>
      <DateField
        label="시작일"
        required
        value={input.startAt}
        onChange={(startAt) => onChange({ startAt })}
      />
      <DateField
        label="마감일"
        required
        min={input.startAt}
        value={input.dueAt}
        error={errors.dueAt}
        onChange={(dueAt) => onChange({ dueAt })}
      />
    </FieldRow>
  );
}
