import { useState, type FormEvent } from 'react';
import {
  Link,
  redirect,
  useLoaderData,
  useLocation,
  useNavigate,
  useRevalidator,
  type LoaderFunctionArgs,
} from 'react-router';
import { PageHeader, TabTitle } from '../../app/PageHeader.tsx';
import { currentSession } from '../../app/session.ts';
import {
  Banner,
  Button,
  Control,
  Icon,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import {
  iconAdd,
  iconArrowForwardIos,
  iconCampaign,
} from '../../dimi-ui-kit/icons';
import {
  ActionBar,
  ButtonLink,
  Card,
  CardHead,
  CardTitle,
  Checkbox,
  ChoiceGroup,
  Dialog,
  EmptyState,
  FieldGroup,
  FilterChips,
  FloatingButton,
  ItemRow,
  Like,
  List,
  NavPage,
  Note,
  Stack,
  TextArea,
  TextField,
  TwoColumn,
} from '../../components/ui/index.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { numberOf } from '../../lib/types.ts';
import { useQueryOption, useQueryParams } from '../../lib/useParams.ts';
import {
  createInquiry,
  inquiryScopes,
  inquiryStatuses,
  isDisclosed,
  listInquiries,
  setInquiryScope,
  toggleLike,
  type Inquiry,
  type InquiryScope,
} from './api.ts';
import * as A from '../activities/styles.ts';
import {
  InquiryItem,
  InquiryThread,
  MobileInquiryRow,
  MobileThread,
} from './InquiryItem.tsx';
import * as S from './styles.ts';
import { useInquiryBack, useSelectedInquiry } from './useSelected.ts';

/** 공개된 질의와 내 질의. 학생회는 방문자에게 안 보이는 질의의 링크를 열면 학생회 모드로 간다. */
export async function inquiryListLoader({ request }: LoaderFunctionArgs) {
  const inquiries = await listInquiries({ mode: 'visitor' });
  const { searchParams, search } = new URL(request.url);
  const id = Number(searchParams.get('id'));
  if (
    id &&
    currentSession()?.isCouncil &&
    !inquiries.some((inquiry) => inquiry.id === id)
  )
    throw redirect(`/work/inquiries${search}`);
  return inquiries;
}

const filters = ['전체', ...inquiryStatuses] as const;

/** 방문자 질의함 (SGT-C1, SGT-R1, SGT-R2). /inquiries/new면 오른쪽에서 새 질의를 쓴다. */
export function InquiryPage() {
  const inquiries = useLoaderData<typeof inquiryListLoader>();
  const { pathname } = useLocation();
  const [params, setParams] = useQueryParams();
  const [filter, setFilter] = useQueryOption('status', filters, '전체');
  const { selected, missing, linkTo } = useSelectedInquiry(inquiries);
  const composing = pathname.endsWith('/new');
  const mine = params.has('mine');
  const visible = inquiries.filter(
    (inquiry) =>
      inquiry.id === selected?.id ||
      ((filter === '전체' || inquiry.status === filter) &&
        (!mine || inquiry.mine)),
  );

  const emptyList = (
    <EmptyState>
      {filter !== '전체'
        ? `${filter} 상태인 질의가 없어요.`
        : mine
          ? '아직 보낸 질의가 없어요.'
          : '아직 공개된 질의가 없어요.'}
    </EmptyState>
  );
  const isMobile = useMobile();
  const revalidator = useRevalidator();
  const like = useAction('공감하지 못했어요.');
  const back = useInquiryBack(linkTo(null));
  if (isMobile && composing) return <ComposeCard />;
  if (isMobile && selected)
    return (
      <>
        <NavPage onBack={back} />
        <TabTitle>{selected.title}</TabTitle>
        <MobileInquiryDetail key={selected.id} inquiry={selected} />
      </>
    );
  if (isMobile)
    return (
      <>
        <PageHeader title="질문과 건의" />
        <FloatingButton label="질의 작성하기" to="/inquiries/new" />
        <S.ToggleRow as="div">
          내 질의만 보기
          <Control
            type="toggle"
            label="내 질의만 보기"
            checked={mine}
            onChange={(on) => setParams({ mine: on ? '' : null })}
          />
        </S.ToggleRow>
        <FilterChips
          aria-label="처리 상태"
          value={filter}
          onChange={setFilter}
          items={filters.map((value) => ({ value, label: value }))}
        />
        {missing && (
          <Banner theme="warning">볼 수 없거나 없는 질의예요.</Banner>
        )}
        {like.error && (
          <Banner theme="negative" role="alert">
            {like.error}
          </Banner>
        )}
        <Card>
          {visible.length > 0 ? (
            <List>
              {visible.map((inquiry) => (
                <MobileInquiryRow
                  key={inquiry.id}
                  inquiry={inquiry}
                  to={linkTo(inquiry.id)}
                  onLike={() =>
                    void like.run(async () => {
                      await toggleLike(inquiry.id);
                      await revalidator.revalidate();
                    })
                  }
                />
              ))}
            </List>
          ) : (
            emptyList
          )}
        </Card>
      </>
    );

  const list = (
    <S.ListCard aria-labelledby="list-title">
      <CardHead>
        <CardTitle id="list-title">질의 목록</CardTitle>
        <S.Tools>
          <Checkbox
            label="내 질의만 보기"
            checked={mine}
            onChange={(event) =>
              setParams({ mine: event.target.checked ? '' : null })
            }
          />
          <FilterChips
            aria-label="처리 상태"
            value={filter}
            onChange={setFilter}
            items={filters.map((value) => ({ value, label: value }))}
          />
        </S.Tools>
      </CardHead>
      {missing && <Banner theme="warning">볼 수 없거나 없는 질의예요.</Banner>}
      {visible.length > 0 ? (
        <List>
          {visible.map((inquiry) => {
            const open = inquiry.id === selected?.id;
            return (
              <InquiryItem
                key={inquiry.id}
                inquiry={inquiry}
                to={linkTo(open ? null : inquiry.id)}
              >
                {open && <InquiryDetail inquiry={inquiry} />}
              </InquiryItem>
            );
          })}
        </List>
      ) : (
        emptyList
      )}
    </S.ListCard>
  );

  return (
    <>
      <PageHeader
        title="질문과 건의"
        actions={
          <ButtonLink
            leadingIcon={iconAdd}
            to="/inquiries/new"
            // 쓰는 중에는 제출하기가 이 화면의 주요 버튼이다.
            {...(!composing && { theme: 'accent', variant: 'primary' })}
          >
            질의 작성하기
          </ButtonLink>
        }
      />
      {composing ? (
        <TwoColumn $aside="480px">
          {list}
          <ComposeCard />
        </TwoColumn>
      ) : (
        list
      )}
    </>
  );
}

/** 모바일의 질의 상세 */
function MobileInquiryDetail({ inquiry }: { inquiry: Inquiry }) {
  const [changingScope, setChangingScope] = useState(false);
  const { activity } = inquiry;
  return (
    <>
      <MobileThread inquiry={inquiry} />
      {activity && (
        <Card>
          <Stack $gap={300}>
            <CardTitle>연결된 활동</CardTitle>
            <List>
              <ItemRow
                icon={iconCampaign}
                title={activity.title}
                text={numberOf(activity.id)}
                to={`/activities/${activity.id}`}
                aside={<Icon icon={iconArrowForwardIos} size={16} />}
              />
            </List>
          </Stack>
        </Card>
      )}
      {inquiry.mine && (
        <Button fullWidth onClick={() => setChangingScope(true)}>
          공개 범위 변경
        </Button>
      )}
      {changingScope && (
        <ScopeDialog
          inquiry={inquiry}
          onClose={() => setChangingScope(false)}
        />
      )}
    </>
  );
}

function InquiryDetail({ inquiry }: { inquiry: Inquiry }) {
  const revalidator = useRevalidator();
  const [changingScope, setChangingScope] = useState(false);
  const { error, run } = useAction('공감하지 못했어요.');
  const { activity } = inquiry;
  return (
    <>
      <InquiryThread inquiry={inquiry} />
      {error && (
        <Banner theme="negative" role="alert">
          {error}
        </Banner>
      )}
      <S.Foot>
        {isDisclosed(inquiry) ? (
          <Like
            showLabel
            count={inquiry.likes}
            liked={inquiry.liked}
            subject={inquiry.title}
            onToggle={() =>
              void run(async () => {
                await toggleLike(inquiry.id);
                await revalidator.revalidate();
              })
            }
          />
        ) : (
          <Note as="span">
            {inquiry.scope === '전체 공개' && inquiry.status === '접수'
              ? '학생회가 답변하면 다른 유저에게도 공개돼요.'
              : '나와 학생회만 볼 수 있어요.'}
          </Note>
        )}
        {inquiry.mine && (
          <TextButton onClick={() => setChangingScope(true)}>
            공개 범위 변경
          </TextButton>
        )}
        {activity && (
          <S.ActivityLink to={`/activities/${activity.id}`}>
            연결된 활동 보기
            <Icon icon={iconArrowForwardIos} size={20} />
          </S.ActivityLink>
        )}
      </S.Foot>
      {changingScope && (
        <ScopeDialog
          inquiry={inquiry}
          onClose={() => setChangingScope(false)}
        />
      )}
    </>
  );
}

const scopeItems = inquiryScopes.map((value) => ({ value, label: value }));

/** 공개 범위와 익명 여부 변경 (SGT-U3) */
function ScopeDialog({
  inquiry,
  onClose,
}: {
  inquiry: Inquiry;
  onClose: () => void;
}) {
  const revalidator = useRevalidator();
  const { busy, error, run } = useAction('공개 범위를 바꾸지 못했어요.');
  const [scope, setScope] = useState<InquiryScope>(inquiry.scope);
  const [anonymous, setAnonymous] = useState(inquiry.anonymous);
  const open = scope === '전체 공개';

  const onSubmit = async () => {
    const ok = await run(async () => {
      await setInquiryScope(inquiry.id, {
        scope,
        anonymous: open && anonymous,
      });
      await revalidator.revalidate();
    });
    if (ok) onClose();
  };

  return (
    <Dialog
      title="공개 범위 변경"
      submitLabel="변경하기"
      submitProps={{ disabled: busy }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      <FieldGroup
        label="공개 범위"
        hint={
          open
            ? '학생회가 답변한 뒤에 공개되고, 반려되면 공개되지 않아요.'
            : '나와 학생회만 볼 수 있어요.'
        }
      >
        {(labelId) => (
          <ChoiceGroup
            aria-labelledby={labelId}
            items={scopeItems}
            value={scope}
            onChange={setScope}
          />
        )}
      </FieldGroup>
      {open && (
        <AnonymousField
          title="익명으로 표시"
          checked={anonymous}
          onChange={setAnonymous}
        />
      )}
      {!open && inquiry.anonymous && (
        <Banner theme="warning">
          익명이 해제되어 학생회에 작성자가 표시돼요.
        </Banner>
      )}
    </Dialog>
  );
}

function AnonymousField({
  title,
  checked,
  onChange,
}: {
  title: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <S.AnonymousBox>
      <div>
        <strong>{title}</strong>
        <Note as="span">다른 유저와 학생회 임원에게 이름이 보이지 않아요.</Note>
      </div>
      <Control
        type="toggle"
        label={title}
        checked={checked}
        onChange={onChange}
      />
    </S.AnonymousBox>
  );
}

/** 새 질의 작성 (SGT-C1) */
function ComposeCard() {
  const navigate = useNavigate();
  const isMobile = useMobile();
  const { busy, error, run } = useAction('질의를 제출하지 못했어요.');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [scope, setScope] = useState<InquiryScope>('학생회만');
  const [anonymous, setAnonymous] = useState(false);
  const [tried, setTried] = useState(false);
  const open = scope === '전체 공개';

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!title.trim() || !body.trim()) return;
    void run(async () => {
      const { id } = await createInquiry({
        title: title.trim(),
        body: body.trim(),
        scope,
        anonymous: open && anonymous,
      });
      await navigate(`/inquiries?id=${id}`, { replace: true });
    });
  };

  const content = (
    <>
      <TextField
        label="제목"
        required
        autoFocus={!isMobile}
        maxLength={60}
        value={title}
        error={tried && !title.trim() ? '제목을 적어 주세요.' : ''}
        onChange={(event) => setTitle(event.target.value)}
      />
      <TextArea
        label="내용"
        required
        showCount
        rows={5}
        maxLength={1000}
        value={body}
        error={tried && !body.trim() ? '내용을 적어 주세요.' : ''}
        hint={
          <>
            부적절한 내용은 작성자를 확인해 학생부에 이관할 수 있어요.{' '}
            <Link to="/terms" target="_blank">
              약관 보기
            </Link>
          </>
        }
        onChange={(event) => setBody(event.target.value)}
      />
    </>
  );
  const visibility = (
    <>
      <FieldGroup
        label="공개 범위"
        hint={
          open
            ? '전체 공개로 제출해도 학생회가 답변한 뒤에 공개되고, 반려되면 공개되지 않아요.'
            : '나와 학생회만 질의와 답변을 볼 수 있어요.'
        }
      >
        {(labelId) => (
          <ChoiceGroup
            aria-labelledby={labelId}
            items={scopeItems}
            value={scope}
            onChange={setScope}
          />
        )}
      </FieldGroup>
      {open && (
        <AnonymousField
          title="익명으로 제출"
          checked={anonymous}
          onChange={setAnonymous}
        />
      )}
    </>
  );
  const errorBanner = error && (
    <Banner theme="negative" role="alert">
      {error}
    </Banner>
  );
  const submit = (
    <Button
      type="submit"
      size="large"
      theme="accent"
      variant="primary"
      fullWidth={!isMobile}
      disabled={busy}
    >
      질의 제출하기
    </Button>
  );
  if (isMobile)
    return (
      <A.Form onSubmit={onSubmit} noValidate aria-label="새 질의 작성">
        <PageHeader title="새 질의 작성" />
        <S.SideCard>{content}</S.SideCard>
        <S.SideCard>{visibility}</S.SideCard>
        {errorBanner}
        <ActionBar>{submit}</ActionBar>
      </A.Form>
    );
  return (
    <S.SideCard
      as="form"
      onSubmit={onSubmit}
      noValidate
      aria-labelledby="compose-title"
    >
      <CardTitle id="compose-title">새 질의 작성</CardTitle>
      {content}
      {visibility}
      {errorBanner}
      {submit}
    </S.SideCard>
  );
}
