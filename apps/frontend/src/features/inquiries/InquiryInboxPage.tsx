import { useEffect, useRef, useState } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { PageHeader, TabTitle } from '../../app/PageHeader.tsx';
import { useSession } from '../../app/session.ts';
import {
  Banner,
  Button,
  Icon,
  Input,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import {
  iconArrowForwardIos,
  iconCampaign,
  iconSearch,
} from '../../dimi-ui-kit/icons';
import {
  ActionBar,
  ButtonLink,
  Buttons,
  Card,
  CardHead,
  CardTitle,
  ConfirmDialog,
  Dialog,
  EmptyState,
  FilterChips,
  ItemRow,
  List,
  NavPage,
  Note,
  OptionCard,
  Stack,
  TextArea,
  TwoColumn,
} from '../../components/ui/index.ts';
import { numberOf, type DepartmentRef } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { useQueryOption } from '../../lib/useParams.ts';
import { listActivities, type Activity } from '../activities/api.ts';
import { listDepartments } from '../members/api.ts';
import { DepartmentSelect } from '../members/fields.tsx';
import {
  answerInquiry,
  inquiryStatuses,
  isFinal,
  linkActivity,
  listInquiries,
  setInquiryDepartment,
  unlinkActivity,
  type Inquiry,
} from './api.ts';
import * as A from '../activities/styles.ts';
import {
  InquiryItem,
  InquiryThread,
  MobileInquiryRow,
  MobileThread,
  StatusBadge,
} from './InquiryItem.tsx';
import * as S from './styles.ts';
import { useInquiryBack, useSelectedInquiry } from './useSelected.ts';

export async function inquiryInboxLoader() {
  const [inquiries, activities, departments] = await Promise.all([
    listInquiries(),
    listActivities(),
    listDepartments(),
  ]);
  return { inquiries, activities, departments };
}

const filters = ['전체', ...inquiryStatuses] as const;

/** 학생회 질의함 (SGT-R3): 왼쪽에서 고르고 오른쪽에서 처리한다. */
export function InquiryInboxPage() {
  const { inquiries, activities, departments } =
    useLoaderData<typeof inquiryInboxLoader>();
  const [filter, setFilter] = useQueryOption('status', filters, '전체');
  const { selected, missing, linkTo } = useSelectedInquiry(inquiries);
  const visible = inquiries.filter(
    (inquiry) => filter === '전체' || inquiry.status === filter,
  );
  const shown = selected ?? visible[0];

  // 한 줄로 쌓이는 좁은 화면에서는 고른 질의의 처리 카드로 내려간다.
  const panel = useRef<HTMLDivElement>(null);
  const selectedId = selected?.id;
  useEffect(() => {
    if (selectedId && window.matchMedia('(max-width: 960px)').matches)
      panel.current?.scrollIntoView();
  }, [selectedId]);

  const isMobile = useMobile();
  const back = useInquiryBack(linkTo(null));
  if (isMobile && selected)
    return (
      <>
        <NavPage onBack={back} />
        <TabTitle>{selected.title}</TabTitle>
        <MobileThread inquiry={selected} />
        {!isFinal(selected) && (
          <Card key={selected.id}>
            <Stack $gap={400}>
              <CardTitle>질의 처리</CardTitle>
              <ProcessForm inquiry={selected} departments={departments} />
            </Stack>
          </Card>
        )}
        <Card>
          <Stack $gap={300}>
            <CardTitle>활동 연결</CardTitle>
            {selected.activity ? (
              <List>
                <ItemRow
                  icon={iconCampaign}
                  title={selected.activity.title}
                  text={numberOf(selected.activity.id)}
                  to={`/work/activities/${selected.activity.id}`}
                  aside={<Icon icon={iconArrowForwardIos} size={16} />}
                />
              </List>
            ) : (
              <Note>아직 연결된 활동이 없어요.</Note>
            )}
            <LinkButtons inquiry={selected} activities={activities} />
          </Stack>
        </Card>
      </>
    );
  if (isMobile)
    return (
      <>
        <PageHeader title="질문과 건의" />
        <FilterChips
          aria-label="처리 상태"
          value={filter}
          onChange={setFilter}
          items={filters.map((value) => ({ value, label: value }))}
        />
        {missing && <Banner theme="warning">찾을 수 없는 질의예요.</Banner>}
        <Card>
          {visible.length > 0 ? (
            <List>
              {visible.map((inquiry) => (
                <MobileInquiryRow
                  key={inquiry.id}
                  inquiry={inquiry}
                  to={linkTo(inquiry.id)}
                />
              ))}
            </List>
          ) : (
            <EmptyState>
              {filter === '전체'
                ? '아직 접수된 질의가 없어요.'
                : `${filter} 상태인 질의가 없어요.`}
            </EmptyState>
          )}
        </Card>
      </>
    );

  return (
    <>
      <PageHeader title="질문과 건의" />
      <TwoColumn $aside="480px">
        <S.ListCard aria-labelledby="inbox-title">
          <CardHead>
            <CardTitle id="inbox-title">질의 목록</CardTitle>
            <FilterChips
              aria-label="처리 상태"
              value={filter}
              onChange={setFilter}
              items={filters.map((value) => ({ value, label: value }))}
            />
          </CardHead>
          {missing && <Banner theme="warning">찾을 수 없는 질의예요.</Banner>}
          {visible.length > 0 ? (
            <List>
              {visible.map((inquiry) => (
                <InquiryItem
                  key={inquiry.id}
                  council
                  inquiry={inquiry}
                  selected={inquiry.id === shown?.id}
                  to={linkTo(inquiry.id)}
                />
              ))}
            </List>
          ) : (
            <EmptyState>
              {filter === '전체'
                ? '아직 접수된 질의가 없어요.'
                : `${filter} 상태인 질의가 없어요.`}
            </EmptyState>
          )}
        </S.ListCard>
        {shown && (
          <S.SideCard ref={panel} key={shown.id} aria-labelledby="panel-title">
            <Stack $gap={200}>
              <CardHead>
                <StatusBadge status={shown.status} />
                <Note as="span">#{shown.id}</Note>
              </CardHead>
              <CardTitle id="panel-title">{shown.title}</CardTitle>
            </Stack>
            <InquiryThread tinted inquiry={shown} />
            <LinkedActivity inquiry={shown} />
            {!isFinal(shown) && (
              <>
                <S.Divider />
                <ProcessForm inquiry={shown} departments={departments} />
              </>
            )}
            <LinkButtons inquiry={shown} activities={activities} />
          </S.SideCard>
        )}
      </TwoColumn>
    </>
  );
}

/** 질의 처리 (SGT-U1) */
function ProcessForm({
  inquiry,
  departments,
}: {
  inquiry: Inquiry;
  departments: DepartmentRef[];
}) {
  const revalidator = useRevalidator();
  const session = useSession();
  const isMobile = useMobile();
  const { busy, error, setError, run } = useAction('질의를 처리하지 못했어요.');
  const [departmentId, setDepartmentId] = useState(
    inquiry.department?.id ?? session.departmentId ?? null,
  );
  const [answer, setAnswer] = useState('');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const [open, setOpen] = useState<'reject' | 'complete' | null>(null);

  const process = async (
    status: '답변 완료' | '처리 완료' | '반려',
    body: string,
  ) => {
    const ok = await run(async () => {
      await answerInquiry(inquiry.id, {
        status,
        ...(body.trim() && { body: body.trim() }),
        ...(departmentId && { departmentId }),
      });
      await revalidator.revalidate();
    });
    if (!ok) return;
    setAnswer('');
    setOpen(null);
  };
  /** 담당 부서는 고르면 바로 지정되고 그 부서에 알림이 간다. */
  const onDepartment = (next: number | null) => {
    const before = departmentId;
    setDepartmentId(next);
    void run(async () => {
      await setInquiryDepartment(inquiry.id, next);
      await revalidator.revalidate();
    }).then((ok) => !ok && setDepartmentId(before));
  };
  const show = (dialog: 'reject' | 'complete') => {
    setError('');
    setTried(false);
    setOpen(dialog);
  };

  const sendButtons = (
    <>
      <Button
        disabled={busy || !answer.trim()}
        onClick={() => void process('답변 완료', answer)}
      >
        답변 보내기
      </Button>
      <Button
        theme="accent"
        variant="primary"
        disabled={busy || (!answer.trim() && !inquiry.answer)}
        onClick={() => show('complete')}
      >
        처리 완료
      </Button>
    </>
  );

  return (
    <>
      <DepartmentSelect
        departments={departments}
        value={departmentId}
        onChange={onDepartment}
      />
      <TextArea
        label="답변"
        rows={4}
        maxLength={1000}
        placeholder="질의한 사람에게 보낼 답변을 적어 주세요"
        hint={[
          inquiry.scope === '전체 공개' &&
            '전체 공개 질의라 답변이 다른 유저에게도 보여요.',
          inquiry.answer && '다시 보내면 이전 답변을 대신해요.',
        ]
          .filter(Boolean)
          .join(' ')}
        value={answer}
        onChange={(event) => setAnswer(event.target.value)}
      />
      {error && !open && (
        <Banner theme="negative" role="alert">
          {error}
        </Banner>
      )}
      {isMobile ? (
        <>
          <Button fullWidth theme="negative" onClick={() => show('reject')}>
            반려하기
          </Button>
          <ActionBar>{sendButtons}</ActionBar>
        </>
      ) : (
        <CardHead>
          <TextButton theme="negative" onClick={() => show('reject')}>
            반려하기
          </TextButton>
          <Buttons>{sendButtons}</Buttons>
        </CardHead>
      )}
      {open === 'complete' && (
        <ConfirmDialog
          title="질의를 처리 완료할까요?"
          confirmLabel="처리 완료"
          busy={busy}
          error={error}
          onConfirm={() => void process('처리 완료', answer)}
          onClose={() => setOpen(null)}
        >
          {answer.trim() && '적은 답변도 함께 보내요. '}처리 완료로 바꾸면
          되돌릴 수 없어요.
        </ConfirmDialog>
      )}
      {open === 'reject' && (
        <Dialog
          title="질의를 반려할까요?"
          description="반려하면 되돌릴 수 없고, 다른 유저에게 공개되지 않아요."
          submitLabel="반려하기"
          submitProps={{ disabled: busy, theme: 'negative' }}
          error={error}
          onSubmit={() => {
            setTried(true);
            if (reason.trim()) void process('반려', reason);
          }}
          onClose={() => setOpen(null)}
        >
          <TextArea
            label="반려 사유"
            required
            autoFocus
            maxLength={1000}
            placeholder="질의한 사람에게 보일 사유를 적어 주세요"
            value={reason}
            error={tried && !reason.trim() ? '반려 사유를 적어 주세요.' : ''}
            onChange={(event) => setReason(event.target.value)}
          />
        </Dialog>
      )}
    </>
  );
}

function LinkedActivity({ inquiry: { activity } }: { inquiry: Inquiry }) {
  if (!activity) return null;
  return (
    <Buttons $end>
      <S.ActivityLink to={`/work/activities/${activity.id}`}>
        연결된 활동 보기
        <Icon icon={iconArrowForwardIos} size={20} />
      </S.ActivityLink>
    </Buttons>
  );
}

/** 활동 연결 (SGT-U2): 질의 하나는 활동 하나에만 연결된다. */
function LinkButtons({
  inquiry,
  activities,
}: {
  inquiry: Inquiry;
  activities: Activity[];
}) {
  const revalidator = useRevalidator();
  const [open, setOpen] = useState<'link' | 'unlink' | null>(null);
  const unlink = useAction('연결을 해제하지 못했어요.');
  const { activity } = inquiry;
  const isMobile = useMobile();
  const buttons = (
    <>
      {activity && <Button onClick={() => setOpen('unlink')}>연결 해제</Button>}
      <Button onClick={() => setOpen('link')}>
        {activity ? '다른 활동에 연결' : '기존 활동에 연결'}
      </Button>
      {!activity && (
        <ButtonLink to={`/work/activities/new?inquiry=${inquiry.id}`}>
          활동으로 등록
        </ButtonLink>
      )}
    </>
  );
  return (
    <>
      {isMobile ? (
        <A.HeadButtons>{buttons}</A.HeadButtons>
      ) : (
        <Buttons $end>{buttons}</Buttons>
      )}
      {open === 'link' && (
        <LinkDialog
          inquiry={inquiry}
          activities={activities}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'unlink' && activity && (
        <ConfirmDialog
          title="활동 연결을 해제할까요?"
          confirmLabel="연결 해제"
          busy={unlink.busy}
          error={unlink.error}
          onConfirm={() =>
            void unlink
              .run(async () => {
                await unlinkActivity(inquiry.id);
                await revalidator.revalidate();
              })
              .then((ok) => ok && setOpen(null))
          }
          onClose={() => setOpen(null)}
        >
          ‘{activity.title}’ 활동의 추진 이력에 남은 기록은 지워지지 않아요.
        </ConfirmDialog>
      )}
    </>
  );
}

function LinkDialog({
  inquiry,
  activities,
  onClose,
}: {
  inquiry: Inquiry;
  activities: Activity[];
  onClose: () => void;
}) {
  const revalidator = useRevalidator();
  const { busy, error, run } = useAction('활동에 연결하지 못했어요.');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const found = activities.filter(
    (activity) =>
      activity.id !== inquiry.activity?.id &&
      activity.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const onSubmit = async () => {
    if (!picked) return;
    const ok = await run(async () => {
      await linkActivity(inquiry.id, picked);
      await revalidator.revalidate();
    });
    if (ok) onClose();
  };

  return (
    <Dialog
      title="기존 활동에 연결"
      submitLabel="연결하기"
      submitProps={{ disabled: busy || !picked }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      <Input
        type="search"
        leadingIcon={iconSearch}
        aria-label="활동 찾기"
        placeholder="활동 제목으로 찾기"
        value={query}
        onClear={() => setQuery('')}
        onChange={(event) => setQuery(event.target.value)}
      />
      {found.length > 0 ? (
        <Stack $gap={200} role="radiogroup" aria-label="연결할 활동">
          {found.map((activity) => (
            <OptionCard
              key={activity.id}
              name="linked-activity"
              title={activity.title}
              description={[
                numberOf(activity.id),
                activity.department?.name,
                activity.status,
              ]
                .filter(Boolean)
                .join(' · ')}
              checked={picked === activity.id}
              onChange={() => setPicked(activity.id)}
            />
          ))}
        </Stack>
      ) : (
        <EmptyState compact>찾는 활동이 없어요.</EmptyState>
      )}
    </Dialog>
  );
}
