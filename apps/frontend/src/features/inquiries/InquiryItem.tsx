import type { ReactNode } from 'react';
import {
  Avatar,
  Badge,
  Icon,
  Stepper,
  type StepperItem,
} from '../../dimi-ui-kit/index.ts';
import { iconArrowForwardIos } from '../../dimi-ui-kit/icons';
import {
  Card,
  CardTitle,
  Like,
  ListRow,
  Note,
  PersonAvatar,
  RowLink,
  Stack,
  ScopeBadge,
  statusTone,
} from '../../components/ui/index.ts';
import { formatShortDate } from '../../lib/date.ts';
import { isDisclosed, type Inquiry, type InquiryStatus } from './api.ts';
import * as A from '../activities/styles.ts';
import * as S from './styles.ts';

export function StatusBadge({ status }: { status: InquiryStatus }) {
  return <Badge theme={statusTone.inquiry[status]}>{status}</Badge>;
}

/** 익명 질의의 이름은 작성자 본인에게만 온다. 익명으로 냈다는 것을 함께 적는다. */
const authorOf = ({ author, anonymous }: Inquiry) =>
  author ? (anonymous ? `${author} (익명)` : author) : '익명';

/** #128 · 김호태 질의 · 생활스포츠부 답변 · 공감 86개 */
function metaOf(inquiry: Inquiry, council: boolean) {
  const { author, department, status, likes } = inquiry;
  return [
    `#${inquiry.id}`,
    author ? `${authorOf(inquiry)} 질의` : '익명',
    status === '접수'
      ? (department?.name ?? '담당자 배정 대기')
      : department && `${department.name} 답변`,
    council && isDisclosed(inquiry) && `공감 ${likes}개`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** 접수 → 답변 완료 → 처리 완료. 반려되면 반려에서 끝난다. */
function stepsOf({ status, statusDates }: Inquiry): StepperItem[] {
  const last = status === '반려' ? '반려' : '처리 완료';
  return (['접수', '답변 완료', last] as const)
    .filter(
      (step) => step !== '답변 완료' || status !== '반려' || statusDates[step],
    )
    .map((label) => {
      const at = statusDates[label];
      return {
        label,
        state: at ? 'done' : 'upcoming',
        date: at ? formatShortDate(at) : '예정',
      };
    });
}

/** 처리 단계, 질의 원문, 답변이나 반려 사유 */
export function InquiryThread({
  inquiry,
  tinted = false,
}: {
  inquiry: Inquiry;
  /** 흰 카드 위에 놓일 때 */
  tinted?: boolean;
}) {
  const { answer, rejectReason, department, statusDates } = inquiry;
  const replies = [
    answer && {
      from: answer.department?.name ?? '학생회',
      at: answer.at,
      body: answer.body,
    },
    rejectReason && {
      from: `${department?.name ?? '학생회'} · 반려 사유`,
      at: statusDates.반려 ?? inquiry.submittedAt,
      body: rejectReason,
    },
  ].filter((reply) => reply !== null && reply !== '');

  return (
    <>
      <Stepper aria-label="처리 단계" items={stepsOf(inquiry)} />
      <S.Bubble $tinted={tinted}>
        <PersonAvatar name={inquiry.author ?? '익명'} aria-hidden="true" />
        <div>
          <span>
            {[authorOf(inquiry), inquiry.authorClass]
              .filter(Boolean)
              .join(' · ')}{' '}
            · {formatShortDate(inquiry.submittedAt)}
          </span>
          <p>{inquiry.body}</p>
        </div>
      </S.Bubble>
      {replies.map((reply) => (
        <S.Bubble key={reply.from} $tinted={tinted}>
          <Avatar type="classroom" size="small" aria-hidden="true" />
          <div>
            <span>
              {reply.from} · {formatShortDate(reply.at)}
            </span>
            <p>{reply.body}</p>
          </div>
        </S.Bubble>
      ))}
    </>
  );
}

/** 질의 목록의 한 줄. children이 있으면 그 자리에서 펼친다. */
export function InquiryItem({
  inquiry,
  to,
  council = false,
  selected = false,
  children,
}: {
  inquiry: Inquiry;
  to: string;
  council?: boolean;
  selected?: boolean;
  children?: ReactNode;
}) {
  const open = Boolean(children);
  return (
    <S.Item $open={open} $selected={selected}>
      <S.Row>
        <div>
          <h3>
            <RowLink
              to={to}
              replace
              preventScrollReset
              aria-expanded={council ? undefined : open}
              aria-current={selected || undefined}
            >
              {inquiry.title}
            </RowLink>
            <StatusBadge status={inquiry.status} />
            <ScopeBadge scope={inquiry.scope} />
          </h3>
          <Note>{metaOf(inquiry, council)}</Note>
        </div>
        <time dateTime={inquiry.submittedAt}>
          {formatShortDate(inquiry.submittedAt)}
        </time>
        <Icon
          icon={iconArrowForwardIos}
          size={16}
          style={open ? { transform: 'rotate(90deg)' } : undefined}
        />
      </S.Row>
      {open && <S.Detail>{children}</S.Detail>}
    </S.Item>
  );
}

/* ---------- 모바일 ---------- */

/** 모바일 목록의 한 줄. 공개된 질의에는 공감이 붙는다. */
export function MobileInquiryRow({
  inquiry,
  to,
  onLike,
}: {
  inquiry: Inquiry;
  to: string;
  /** 없으면 수만 보여준다 (학생회) */
  onLike?: () => void;
}) {
  const { anonymous, department, status, mine } = inquiry;
  const text = [
    `#${inquiry.id}`,
    onLike && mine ? `내 질의${anonymous ? ' (익명)' : ''}` : authorOf(inquiry),
    department?.name ?? (onLike && status === '접수' && '담당자 배정 대기'),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <ListRow
      title={inquiry.title}
      to={to}
      badges={
        <>
          <StatusBadge status={status} />
          <ScopeBadge scope={inquiry.scope} />
        </>
      }
      date={
        <time dateTime={inquiry.submittedAt}>
          {formatShortDate(inquiry.submittedAt)}
        </time>
      }
      meta={
        <S.MobileMeta>
          {text}
          {isDisclosed(inquiry) && (
            <Like
              count={inquiry.likes}
              liked={inquiry.liked}
              subject={inquiry.title}
              onToggle={onLike}
            />
          )}
        </S.MobileMeta>
      }
    />
  );
}

function Message({
  avatar,
  from,
  at,
  children,
}: {
  avatar: ReactNode;
  from: string;
  at: string;
  children: string;
}) {
  return (
    <S.Message>
      {avatar}
      <div>
        <span>
          {from} · {formatShortDate(at)}
        </span>
        <p>{children}</p>
      </div>
    </S.Message>
  );
}

/** 모바일 질의 상세의 앞부분: 질의, 답변, 반려 사유 */
export function MobileThread({ inquiry }: { inquiry: Inquiry }) {
  const { answer, rejectReason, department, statusDates } = inquiry;
  const school = <Avatar type="classroom" size="medium" aria-hidden="true" />;
  return (
    <>
      <A.HeadCard as="header">
        <A.HeadMain>
          <A.Badges>
            <StatusBadge status={inquiry.status} />
            <ScopeBadge scope={inquiry.scope} />#{inquiry.id}
          </A.Badges>
          <h1>{inquiry.title}</h1>
          <Stepper aria-label="처리 단계" items={stepsOf(inquiry)} />
          <Message
            avatar={
              <PersonAvatar
                size="medium"
                name={inquiry.author ?? '익명'}
                aria-hidden="true"
              />
            }
            from={[authorOf(inquiry), inquiry.authorClass]
              .filter(Boolean)
              .join(' · ')}
            at={inquiry.submittedAt}
          >
            {inquiry.body}
          </Message>
        </A.HeadMain>
      </A.HeadCard>
      {answer && (
        <Card>
          <Stack $gap={300}>
            <CardTitle>답변</CardTitle>
            <Message
              avatar={school}
              from={answer.department?.name ?? '학생회'}
              at={answer.at}
            >
              {answer.body}
            </Message>
          </Stack>
        </Card>
      )}
      {rejectReason && (
        <Card>
          <Stack $gap={300}>
            <CardTitle>반려 사유</CardTitle>
            <Message
              avatar={school}
              from={department?.name ?? '학생회'}
              at={statusDates.반려 ?? inquiry.submittedAt}
            >
              {rejectReason}
            </Message>
          </Stack>
        </Card>
      )}
    </>
  );
}
