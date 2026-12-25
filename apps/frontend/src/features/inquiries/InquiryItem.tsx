import type { ReactNode } from 'react';
import { Avatar, Badge, Icon, Stepper } from '../../dimi-ui-kit/index.ts';
import { iconArrowForwardIos } from '../../dimi-ui-kit/icons';
import {
  Like,
  PersonAvatar,
  ScopeBadge,
  statusTone,
} from '../../components/ui/index.ts';
import { formatShortDate } from '../../lib/date.ts';
import { inquiryMeta, inquirySteps } from './format.ts';
import type { InquiryView } from './types.ts';
import * as S from './styles.ts';

export function StatusBadge({ inquiry }: { inquiry: InquiryView }) {
  return (
    <Badge theme={statusTone.inquiry[inquiry.status]}>{inquiry.status}</Badge>
  );
}

/** 공감: 학생은 하트로 켜고 끄고, 학생회는 수만 본다. */
export function LikeToggle({
  inquiry,
  onToggle,
}: {
  inquiry: InquiryView;
  onToggle?: () => void;
}) {
  return (
    <Like
      count={inquiry.likes}
      liked={inquiry.liked}
      onToggle={onToggle}
      subject={inquiry.title}
      showLabel
    />
  );
}

/** 처리 단계, 질의 원문, 답변 */
export function InquiryThread({
  inquiry,
  showQuestion = true,
  questionFirst = false,
}: {
  inquiry: InquiryView;
  showQuestion?: boolean;
  /** 학생 화면은 원문을 처리 단계보다 먼저 보여준다. */
  questionFirst?: boolean;
}) {
  const question = showQuestion && (
    <S.Bubble>
      <PersonAvatar name={inquiry.author ?? '익명'} aria-hidden="true" />
      <S.BubbleBody>
        <span>
          {inquiry.author ?? '익명'} · {formatShortDate(inquiry.submittedAt)}
        </span>
        <p>{inquiry.body}</p>
      </S.BubbleBody>
    </S.Bubble>
  );
  return (
    <>
      {questionFirst && question}
      <Stepper aria-label="처리 단계" items={inquirySteps(inquiry)} />
      {!questionFirst && question}
      {inquiry.answer ? (
        <S.Bubble $tinted={!showQuestion}>
          <Avatar type="classroom" size="small" aria-hidden="true" />
          <S.BubbleBody>
            <span>
              {inquiry.answer.department} · {formatShortDate(inquiry.answer.at)}
            </span>
            <p>{inquiry.answer.body}</p>
          </S.BubbleBody>
        </S.Bubble>
      ) : (
        inquiry.status !== '접수' && (
          <S.Hidden>답변은 질의한 학생에게만 보여요.</S.Hidden>
        )
      )}
    </>
  );
}

/**
 * 질의 목록의 한 줄. 고른 질의는 그 자리에서 펼쳐 처리 단계와 내용을 보여준다.
 * 학생회 화면은 공감 수를 meta 끝에 글자로 붙인다. 학생은 펼친 내용의 하트로 공감한다.
 */
export function InquiryItem({
  inquiry,
  open,
  to,
  council = false,
  footer,
}: {
  inquiry: InquiryView;
  open: boolean;
  to: string;
  /** 학생회 질의함: 공감 수를 글자로, 펼친 내용에 제목을 보여준다. */
  council?: boolean;
  footer?: ReactNode;
}) {
  const meta = inquiryMeta(inquiry);
  if (council) meta.push(`공감 ${inquiry.likes}개`);

  return (
    <S.Item $open={open}>
      <S.Row $open={open}>
        <S.RowMain>
          <S.RowTitle>
            <S.RowLink to={to} aria-expanded={open}>
              {inquiry.title}
            </S.RowLink>
            <StatusBadge inquiry={inquiry} />
            <ScopeBadge scope={inquiry.scope} />
          </S.RowTitle>
          <S.RowMeta>{meta.join(' · ')}</S.RowMeta>
        </S.RowMain>
        <S.RowAside>
          <time dateTime={inquiry.submittedAt}>
            {formatShortDate(inquiry.submittedAt)}
          </time>
          <Icon
            icon={iconArrowForwardIos}
            size={16}
            style={{ transform: open ? 'rotate(90deg)' : undefined }}
          />
        </S.RowAside>
      </S.Row>
      {open && (
        <S.Detail>
          {council && (
            <S.DetailTitle>
              <StatusBadge inquiry={inquiry} />
              {inquiry.title}
            </S.DetailTitle>
          )}
          <InquiryThread inquiry={inquiry} questionFirst={!council} />
          {footer && <S.DetailFoot>{footer}</S.DetailFoot>}
        </S.Detail>
      )}
    </S.Item>
  );
}
