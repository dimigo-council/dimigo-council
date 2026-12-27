import { useState, type FormEvent } from 'react';
import {
  useLoaderData,
  useNavigate,
  type LoaderFunctionArgs,
} from 'react-router';
import styled from 'styled-components';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useSession } from '../../app/session.ts';
import {
  Banner,
  Button,
  Dropdown,
  IconButton,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import { iconAdd, iconClose } from '../../dimi-ui-kit/icons';
import {
  Breadcrumbs,
  CardTitle,
  FieldGroup,
  OptionCard,
  Stack,
  TextArea,
  TextField,
  useToast,
} from '../../components/ui/index.ts';
import { useAction } from '../../lib/useAction.ts';
import { isDisclosed, listInquiries } from '../inquiries/api.ts';
import { listDepartments, listMembers } from '../members/api.ts';
import { DepartmentSelect, MemberSelect } from '../members/fields.tsx';
import {
  activityScopes,
  createActivity,
  getActivityDraft,
  saveActivityDraft,
  type ActivityScope,
  type NewActivity,
} from './api.ts';
import * as S from './styles.ts';

/**
 * ?inquiry=128: 그 질의를 연결해 시작한다 (SGT-U2). 공개되지 않은 질의의 내용은 채우지 않는다.
 * ?draft: 임시 저장한 내용을 불러온다 (AGD-C2).
 */
export async function activityNewLoader({ request }: LoaderFunctionArgs) {
  const params = new URL(request.url).searchParams;
  const [inquiries, members, departments, draft] = await Promise.all([
    listInquiries(),
    listMembers(),
    listDepartments(),
    params.has('draft') ? getActivityDraft() : null,
  ]);
  const from = inquiries.find(({ id }) => String(id) === params.get('inquiry'));
  const initial: Partial<NewActivity> =
    draft ??
    (from
      ? {
          inquiryIds: [from.id],
          ...(isDisclosed(from)
            ? { title: from.title, firstRecord: from.body.slice(0, 100).trim() }
            : { scope: '학생회' }),
        }
      : {});
  return { inquiries, members, departments, initial };
}

const InquiryRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[200]};

  > :first-child {
    flex: 1;
    min-width: 0;
  }
`;

/** 활동 등록 (AGD-C1) */
export function ActivityNewPage() {
  const { inquiries, members, departments, initial } =
    useLoaderData<typeof activityNewLoader>();
  const session = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const { busy, error, run } = useAction('활동을 등록하지 못했어요.');
  const [tried, setTried] = useState(false);
  const [values, setValues] = useState<NewActivity>({
    title: '',
    description: '',
    scope: '전체 공개',
    departmentId: session.departmentId ?? null,
    ownerId: session.id,
    firstRecord: '',
    inquiryIds: [],
    ...initial,
  });
  /** 고르기 칸 하나가 연결된 질의 하나. 0은 아직 고르지 않은 칸이다. */
  const [linked, setLinked] = useState(
    values.inquiryIds.length > 0 ? values.inquiryIds : [0],
  );
  const update = (patch: Partial<NewActivity>) =>
    setValues((current) => ({ ...current, ...patch }));

  const body: NewActivity = {
    ...values,
    title: values.title.trim(),
    firstRecord: values.firstRecord.trim(),
    inquiryIds: linked.filter((id) =>
      inquiries.some((inquiry) => inquiry.id === id),
    ),
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!body.title || !body.firstRecord || !body.ownerId) return;
    void run(async () => {
      const { id } = await createActivity(body);
      await navigate(`/work/activities/${id}`);
    });
  };
  const onDraft = () =>
    void run(async () => {
      await saveActivityDraft(body);
      toast('임시 저장했어요. 활동 목록에서 불러올 수 있어요.');
    });

  return (
    <>
      <Breadcrumbs
        items={[
          { label: '활동', to: '/work/activities' },
          { label: '활동 등록' },
        ]}
      />
      <PageHeader title="활동 등록" />
      <S.Form onSubmit={onSubmit} noValidate>
        <S.FormGrid>
          <S.FormCard aria-labelledby="activity-info">
            <CardTitle id="activity-info">활동 정보</CardTitle>
            <TextField
              label="제목"
              required
              maxLength={60}
              value={values.title}
              error={tried && !body.title ? '제목을 적어 주세요.' : ''}
              onClear={() => update({ title: '' })}
              onChange={(event) => update({ title: event.target.value })}
            />
            <FieldGroup
              label="연결된 질문과 건의"
              hint="질의를 연결하면 추진 이력에 자동으로 남아요."
            >
              {(labelId) => (
                <Stack $gap={200} role="group" aria-labelledby={labelId}>
                  {linked.map((value, index) => (
                    <InquiryRow key={index}>
                      <Dropdown
                        aria-label={`연결된 질문과 건의 ${index + 1}`}
                        value={value}
                        onChange={(event) =>
                          setLinked(
                            linked.with(index, Number(event.target.value)),
                          )
                        }
                      >
                        <option value={0}>연결 안 함</option>
                        {inquiries
                          .filter(
                            ({ id }) => id === value || !linked.includes(id),
                          )
                          .map((inquiry) => (
                            <option key={inquiry.id} value={inquiry.id}>
                              질의 #{inquiry.id} · {inquiry.title}
                            </option>
                          ))}
                      </Dropdown>
                      {linked.length > 1 && (
                        <IconButton
                          theme="plain"
                          size="medium"
                          icon={iconClose}
                          label={`질의 ${index + 1} 연결 빼기`}
                          onClick={() => setLinked(linked.toSpliced(index, 1))}
                        />
                      )}
                    </InquiryRow>
                  ))}
                  {!linked.includes(0) && (
                    <div>
                      <TextButton
                        size="small"
                        leadingIcon={iconAdd}
                        onClick={() => setLinked([...linked, 0])}
                      >
                        질의 더 연결하기
                      </TextButton>
                    </div>
                  )}
                </Stack>
              )}
            </FieldGroup>
            <TextField
              label="첫 추진 기록"
              required
              maxLength={100}
              hint="추진 이력의 첫 항목이 돼요."
              value={values.firstRecord}
              error={
                tried && !body.firstRecord ? '첫 추진 기록을 적어 주세요.' : ''
              }
              onChange={(event) => update({ firstRecord: event.target.value })}
            />
            <TextArea
              label="설명"
              maxLength={500}
              placeholder="활동의 배경과 목적을 적어 주세요"
              value={values.description}
              onChange={(event) => update({ description: event.target.value })}
            />
          </S.FormCard>

          <S.FormCard aria-labelledby="activity-manage">
            <CardTitle id="activity-manage">관리 설정</CardTitle>
            <DepartmentSelect
              departments={departments}
              value={values.departmentId}
              onChange={(departmentId) => update({ departmentId })}
            />
            <MemberSelect
              label="담당자"
              required
              members={members}
              value={values.ownerId}
              error={tried && !values.ownerId ? '담당자를 골라 주세요.' : ''}
              onChange={(ownerId) => update({ ownerId })}
            />
            <ScopeField
              value={values.scope}
              onChange={(scope) => update({ scope })}
            />
          </S.FormCard>
        </S.FormGrid>

        {error && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
        <S.FormButtons>
          <Button disabled={busy} onClick={onDraft}>
            임시 저장
          </Button>
          <Button
            type="submit"
            theme="accent"
            variant="primary"
            disabled={busy}
          >
            활동 등록
          </Button>
        </S.FormButtons>
      </S.Form>
    </>
  );
}

function ScopeField({
  value,
  onChange,
}: {
  value: ActivityScope;
  onChange: (scope: ActivityScope) => void;
}) {
  return (
    <FieldGroup
      label="공개 범위"
      required
      hint="전체 공개는 모든 유저가, 학생회는 학생회만 볼 수 있어요."
    >
      {(labelId) => (
        <Stack $gap={300} role="radiogroup" aria-labelledby={labelId}>
          {activityScopes.map((scope) => (
            <OptionCard
              key={scope}
              name="new-activity-scope"
              title={scope}
              checked={value === scope}
              onChange={() => onChange(scope)}
            />
          ))}
        </Stack>
      )}
    </FieldGroup>
  );
}
