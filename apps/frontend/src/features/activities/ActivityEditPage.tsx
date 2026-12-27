import { useState, type FormEvent } from 'react';
import {
  useLoaderData,
  useNavigate,
  type LoaderFunctionArgs,
} from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useSession } from '../../app/session.ts';
import { Banner, Button } from '../../dimi-ui-kit/index.ts';
import {
  Breadcrumbs,
  ButtonLink,
  Buttons,
  CardTitle,
  ConfirmDialog,
  DateField,
  FieldRow,
  Select,
  TextArea,
  TextField,
} from '../../components/ui/index.ts';
import { today } from '../../lib/date.ts';
import { useAction } from '../../lib/useAction.ts';
import { listDepartments, listMembers } from '../members/api.ts';
import { DepartmentSelect, MemberSelect } from '../members/fields.tsx';
import {
  activityScopes,
  activityStatuses,
  deleteActivity,
  getActivity,
  updateActivity,
  type ActivityPlan,
  type ActivityScope,
  type ActivityStatus,
} from './api.ts';
import {
  parseStaff,
  parseSteps,
  periodRange,
  periodText,
  staffText,
  stepsText,
} from './plan.ts';
import * as S from './styles.ts';

export async function activityEditLoader({ params }: LoaderFunctionArgs) {
  const [activity, members, departments] = await Promise.all([
    getActivity(params.activityId ?? ''),
    listMembers(),
    listDepartments(),
  ]);
  return { activity, members, departments };
}

/** 활동 수정과 활동 계획서 (AGD-U2) */
export function ActivityEditPage() {
  const { activity, members, departments } =
    useLoaderData<typeof activityEditLoader>();
  const session = useSession();
  const navigate = useNavigate();
  const save = useAction('활동을 저장하지 못했어요.');
  const remove = useAction('활동을 지우지 못했어요.');
  const [deleting, setDeleting] = useState(false);
  const [tried, setTried] = useState(false);
  const detail = `/work/activities/${activity.id}`;

  const [title, setTitle] = useState(activity.title);
  const [description, setDescription] = useState(activity.description);
  const [status, setStatus] = useState<ActivityStatus>(activity.status);
  const [departmentId, setDepartmentId] = useState(
    activity.department?.id ?? null,
  );
  const [ownerId, setOwnerId] = useState(activity.owner?.id ?? '');
  const [scope, setScope] = useState<ActivityScope>(activity.scope);

  const { plan } = activity;
  const [period, setPeriod] = useState(plan?.period ?? '');
  const [cost, setCost] = useState(plan?.cost ?? '');
  const [steps, setSteps] = useState(stepsText(plan?.steps ?? []));
  const [cooperation, setCooperation] = useState(plan?.cooperation ?? '');
  const [staff, setStaff] = useState(staffText(plan?.staff ?? []));
  const [concerns, setConcerns] = useState(plan?.concerns ?? '');

  const nextPlan = (): ActivityPlan | null => {
    const texts = [period, cost, steps, cooperation, staff, concerns];
    if (texts.every((text) => !text.trim())) return null;
    return {
      author: plan?.author ?? session.name,
      writtenAt: plan?.writtenAt ?? today(),
      period,
      cost: cost.trim(),
      steps: parseSteps(steps),
      cooperation: cooperation.trim(),
      staff: parseStaff(staff),
      concerns: concerns.trim(),
    };
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!title.trim()) return;
    void save.run(async () => {
      await updateActivity(activity.id, {
        title: title.trim(),
        description: description.trim(),
        status,
        departmentId,
        ...(ownerId && { ownerId }),
        // 담당자가 아니면 공개 범위를 보내지 않는다.
        ...(scope !== activity.scope && { scope }),
        plan: nextPlan(),
      });
      await navigate(detail);
    });
  };
  const onDelete = () =>
    void remove.run(async () => {
      await deleteActivity(activity.id);
      await navigate('/work/activities', { replace: true });
    });

  return (
    <>
      <Breadcrumbs
        items={[
          { label: '활동', to: '/work/activities' },
          { label: activity.title, to: detail },
          { label: '활동 수정' },
        ]}
      />
      <PageHeader title="활동 수정" />
      <S.Form onSubmit={onSubmit} noValidate>
        <S.FormCard aria-labelledby="basic-title">
          <CardTitle id="basic-title">기본 정보</CardTitle>
          <TextField
            label="제목"
            required
            maxLength={60}
            value={title}
            error={tried && !title.trim() ? '제목을 적어 주세요.' : ''}
            onChange={(event) => setTitle(event.target.value)}
          />
          <TextArea
            label="설명"
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <FieldRow $columns={4}>
            <Select
              label="상태"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as ActivityStatus)
              }
            >
              {activityStatuses.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </Select>
            <DepartmentSelect
              departments={departments}
              value={departmentId}
              onChange={setDepartmentId}
            />
            <MemberSelect
              label="담당자"
              required
              members={members}
              value={ownerId}
              onChange={setOwnerId}
            />
            <Select
              label="공개 범위"
              required
              value={scope}
              disabled={!activity.canChangeScope}
              hint={!activity.canChangeScope && '담당자만 바꿀 수 있어요.'}
              onChange={(event) =>
                setScope(event.target.value as ActivityScope)
              }
            >
              {activityScopes.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </Select>
          </FieldRow>
        </S.FormCard>

        <S.FormCard aria-labelledby="plan-title">
          <CardTitle id="plan-title">활동 계획서</CardTitle>
          <FieldRow $columns={2}>
            <DateField
              label="기간"
              type="range"
              placeholder={period || '선택해 주세요'}
              value={periodRange(period)}
              onChange={(range) => setPeriod(periodText(range))}
            />
            <TextField
              label="소요 비용"
              maxLength={2000}
              value={cost}
              onChange={(event) => setCost(event.target.value)}
            />
          </FieldRow>
          <TextArea
            label="진행 방법"
            rows={5}
            hint="한 줄에 한 단계씩 적어 주세요. 번호가 없는 줄은 앞 단계의 설명이 돼요."
            placeholder={'1. 만족도 설문\n2. 결과 정리'}
            value={steps}
            onChange={(event) => setSteps(event.target.value)}
          />
          <FieldRow $columns={2}>
            <TextField
              label="협조·허가"
              maxLength={2000}
              value={cooperation}
              onChange={(event) => setCooperation(event.target.value)}
            />
            <TextField
              label="담당 인원"
              placeholder="맡은 일과 이름을 쉼표로 나누어 적어 주세요"
              value={staff}
              onChange={(event) => setStaff(event.target.value)}
            />
          </FieldRow>
          <TextArea
            label="우려 사항"
            maxLength={2000}
            value={concerns}
            onChange={(event) => setConcerns(event.target.value)}
          />
        </S.FormCard>

        {save.error && (
          <Banner theme="negative" role="alert">
            {save.error}
          </Banner>
        )}
        <S.EditButtons>
          <Button
            theme="negative"
            onClick={() => {
              remove.setError('');
              setDeleting(true);
            }}
          >
            활동 삭제
          </Button>
          <Buttons>
            <ButtonLink to={detail}>취소</ButtonLink>
            <Button
              type="submit"
              theme="accent"
              variant="primary"
              disabled={save.busy}
            >
              저장하기
            </Button>
          </Buttons>
        </S.EditButtons>
      </S.Form>
      {deleting && (
        <ConfirmDialog
          danger
          title="활동을 삭제할까요?"
          confirmLabel="삭제하기"
          busy={remove.busy}
          error={remove.error}
          onConfirm={onDelete}
          onClose={() => setDeleting(false)}
        >
          추진 이력도 함께 지워지고 되돌릴 수 없어요. 연결된 업무와 질의는
          연결만 풀리고 남아요.
        </ConfirmDialog>
      )}
    </>
  );
}
