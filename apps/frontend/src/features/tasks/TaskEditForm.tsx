import { useEffect, useState, type FormEvent } from 'react';
import styled from 'styled-components';
import { Badge, Banner, Button } from '../../dimi-ui-kit/index.ts';
import {
  ActionBar,
  CardHead,
  FieldRow,
  Note,
  Stack,
  statusTone,
} from '../../components/ui/index.ts';
import { errorMessage } from '../../lib/api.ts';
import { useAction } from '../../lib/useAction.ts';
import { mobile } from '../../lib/useMobile.ts';
import * as S from '../activities/styles.ts';
import { DepartmentSelect, MemberSelect } from '../members/fields.tsx';
import { tagOf, updateTask, type TaskDetail, type TaskInput } from './api.ts';
import {
  ActivityField,
  checkTask,
  cleanTask,
  DescriptionField,
  loadTaskOptions,
  ScheduleFields,
  TagField,
  TitleField,
  type TaskOptions,
} from './TaskFields.tsx';

const InlineActions = styled(ActionBar)`
  ${mobile} {
    position: static;
    padding: 0;
    border: 0;
    background: none;
  }
`;

/** 업무 수정 (TSK-U1). 배정자를 빼고 모두 고칠 수 있다. */
export function TaskEditForm({
  task,
  narrow = false,
  page = false,
  onSaved,
  onCancel,
  onDelete,
}: {
  task: TaskDetail;
  /** 채팅 옆 업무 창: 입력칸을 한 줄에 하나씩 둔다 */
  narrow?: boolean;
  /** 모바일의 업무 수정 화면: 저장은 화면 아래에 있다 */
  page?: boolean;
  onSaved: () => Promise<unknown>;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const [options, setOptions] = useState<TaskOptions | null>(null);
  const [loadError, setLoadError] = useState('');
  const { busy, error, run } = useAction('업무를 저장하지 못했어요.');
  const [tried, setTried] = useState(false);
  const [input, setInput] = useState<TaskInput>({
    title: task.title,
    description: task.description,
    tag: task.tag,
    activityId: task.activity?.id ?? null,
    departmentId: task.department?.id ?? null,
    assigneeId: task.assignee?.id ?? '',
    reviewerId: task.reviewer?.id ?? '',
    startAt: task.startAt,
    dueAt: task.dueAt,
  });
  useEffect(() => {
    let stale = false;
    loadTaskOptions()
      .then((loaded) => !stale && setOptions(loaded))
      .catch(
        (caught: unknown) =>
          !stale &&
          setLoadError(errorMessage(caught, '수정 화면을 불러오지 못했어요.')),
      );
    return () => {
      stale = true;
    };
  }, []);

  const problems = checkTask(input);
  const fields = {
    input,
    errors: tried ? problems : {},
    onChange: (patch: Partial<TaskInput>) =>
      setInput((current) => ({ ...current, ...patch })),
  };
  const EditActions = page ? ActionBar : InlineActions;
  const columns = (count: number) => (narrow ? 1 : count);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(problems).length > 0) return;
    void run(async () => {
      await updateTask(task.id, cleanTask(input));
      await onSaved();
    });
  };

  return (
    <S.Form onSubmit={onSubmit} noValidate aria-label="업무 수정">
      <Stack $gap={500}>
        <CardHead>
          {!page && (
            <S.Badges>
              <Badge theme={statusTone.task[task.status]}>{task.status}</Badge>
              {tagOf(task)}
            </S.Badges>
          )}
          <EditActions $plain>
            {!page && <Button onClick={onCancel}>취소</Button>}
            <Button
              type="submit"
              theme="accent"
              variant="primary"
              disabled={busy || !options}
            >
              {page ? '저장하기' : '저장'}
            </Button>
          </EditActions>
        </CardHead>
        <TitleField {...fields} />
        <DescriptionField {...fields} />
        {options && (
          <>
            <FieldRow $columns={columns(2)}>
              <TagField {...fields} />
              <ActivityField
                {...fields}
                activities={options.activities}
                current={task.activity}
              />
            </FieldRow>
            <FieldRow $columns={columns(3)}>
              <DepartmentSelect
                departments={options.departments}
                value={input.departmentId}
                onChange={(departmentId) => fields.onChange({ departmentId })}
              />
              <MemberSelect
                label="담당자"
                required
                members={options.members}
                value={input.assigneeId}
                error={fields.errors.assigneeId}
                onChange={(assigneeId) => fields.onChange({ assigneeId })}
              />
              <MemberSelect
                label="검토자"
                required
                members={options.members}
                value={input.reviewerId}
                error={fields.errors.reviewerId}
                onChange={(reviewerId) => fields.onChange({ reviewerId })}
              />
            </FieldRow>
          </>
        )}
        <ScheduleFields {...fields} columns={columns(2)} />
        {(error || loadError) && (
          <Banner theme="negative" role="alert">
            {error || loadError}
          </Banner>
        )}
        <CardHead>
          <Note>바꾼 내용은 진행 기록에 자동으로 남아요.</Note>
          <Button
            size={page ? 'medium' : 'small'}
            fullWidth={page}
            theme="negative"
            onClick={onDelete}
          >
            업무 삭제
          </Button>
        </CardHead>
      </Stack>
    </S.Form>
  );
}
