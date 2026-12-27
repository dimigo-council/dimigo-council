import { useState, type FormEvent } from 'react';
import {
  useLoaderData,
  useNavigate,
  type LoaderFunctionArgs,
} from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useSession } from '../../app/session.ts';
import { Banner, Button, SegmentedControl } from '../../dimi-ui-kit/index.ts';
import {
  A11yTitle,
  ActionBar,
  Breadcrumbs,
  ButtonLink,
  FieldGroup,
  FilterChips,
} from '../../components/ui/index.ts';
import { addDays, today } from '../../lib/date.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import * as S from '../activities/styles.ts';
import { DepartmentSelect, MemberSelect } from '../members/fields.tsx';
import {
  createTask,
  openStatuses,
  type OpenStatus,
  type TaskInput,
} from './api.ts';
import {
  ActivityField,
  checkTask,
  cleanTask,
  DescriptionField,
  loadTaskOptions,
  ScheduleFields,
  TagField,
  TitleField,
} from './TaskFields.tsx';

/** 활동 상세의 업무 배정은 ?activity=24로 들어와 그 활동을 골라 둔다 (AGD-C3). */
export async function taskNewLoader({ request }: LoaderFunctionArgs) {
  const options = await loadTaskOptions();
  const wanted = Number(new URL(request.url).searchParams.get('activity'));
  const picked = options.activities.find(({ id }) => id === wanted);
  return { ...options, activityId: picked?.id ?? null };
}

const statusItems = openStatuses.map((value) => ({ value, label: value }));

/** 업무 추가 (TSK-C1) */
export function TaskNewPage() {
  const { activities, members, departments, activityId } =
    useLoaderData<typeof taskNewLoader>();
  const session = useSession();
  const isMobile = useMobile();
  const navigate = useNavigate();
  const { busy, error, run } = useAction('업무를 추가하지 못했어요.');
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<OpenStatus>('예정됨');
  const [input, setInput] = useState<TaskInput>({
    title: '',
    description: '',
    tag: null,
    activityId,
    departmentId: session.departmentId ?? null,
    assigneeId: session.id,
    reviewerId: session.id,
    startAt: today(),
    dueAt: addDays(today(), 7),
  });
  const problems = checkTask(input);
  const fields = {
    input,
    errors: tried ? problems : {},
    onChange: (patch: Partial<TaskInput>) =>
      setInput((current) => ({ ...current, ...patch })),
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(problems).length > 0) return;
    void run(async () => {
      const { id } = await createTask({ ...cleanTask(input), status });
      await navigate(`/work/tasks/${id}`);
    });
  };

  return (
    <>
      <Breadcrumbs
        items={[{ label: '업무', to: '/work/tasks' }, { label: '업무 추가' }]}
      />
      <PageHeader title="업무 추가" />
      <S.Form onSubmit={onSubmit} noValidate>
        <S.FormGrid>
          <S.FormCard aria-labelledby="task-info">
            <A11yTitle id="task-info">업무 정보</A11yTitle>
            <TitleField {...fields} />
            <DescriptionField {...fields} />
            <TagField {...fields} />
            <ActivityField {...fields} activities={activities} />
          </S.FormCard>
          <S.FormCard aria-labelledby="task-schedule">
            <A11yTitle id="task-schedule">담당 및 일정</A11yTitle>
            <DepartmentSelect
              departments={departments}
              value={input.departmentId}
              onChange={(departmentId) => fields.onChange({ departmentId })}
            />
            <MemberSelect
              label="담당자"
              required
              members={members}
              value={input.assigneeId}
              error={fields.errors.assigneeId}
              onChange={(assigneeId) => fields.onChange({ assigneeId })}
            />
            <MemberSelect
              label="검토자"
              required
              members={members}
              value={input.reviewerId}
              error={fields.errors.reviewerId}
              onChange={(reviewerId) => fields.onChange({ reviewerId })}
            />
            <ScheduleFields {...fields} />
            <FieldGroup label="상태">
              {() =>
                isMobile ? (
                  <SegmentedControl
                    label="상태"
                    value={status}
                    onChange={setStatus}
                    items={statusItems}
                  />
                ) : (
                  <FilterChips
                    aria-label="상태"
                    value={status}
                    onChange={setStatus}
                    items={statusItems}
                  />
                )
              }
            </FieldGroup>
          </S.FormCard>
        </S.FormGrid>
        {error && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
        <ActionBar>
          {!isMobile && <ButtonLink to="/work/tasks">취소</ButtonLink>}
          <Button
            type="submit"
            theme="accent"
            variant="primary"
            disabled={busy}
          >
            {isMobile ? '업무 추가' : '업무 저장'}
          </Button>
        </ActionBar>
      </S.Form>
    </>
  );
}
