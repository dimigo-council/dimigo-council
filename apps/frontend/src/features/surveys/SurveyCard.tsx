import { useState } from 'react';
import { useNavigate } from 'react-router';
import styled from 'styled-components';
import { useBasePath, useIsCouncil } from '../../app/mode.ts';
import { Badge, Button, ProgressBar } from '../../dimi-ui-kit/index.ts';
import { ButtonLink, Card, ConfirmDialog } from '../../components/ui/index.ts';
import { formatShortDate } from '../../lib/date.ts';
import { useAction } from '../../lib/useAction.ts';
import { ddayOf, percent, unpublishSurvey, type Survey } from './api.ts';
import * as S from './styles.ts';

const Item = styled(Card).attrs({ as: 'article' })`
  height: 100%;
`;

/** 설문 목록의 카드 (SRV-R1). 방문자 모드에는 결과 보기가 없다. */
export function SurveyCard({ survey }: { survey: Survey }) {
  const council = useIsCouncil();
  const scheduled = survey.status === '예정';
  return (
    <Item>
      <S.SurveyBody>
        <div>
          {survey.status === '진행 중' && survey.closesAt ? (
            <Badge theme="accent">{ddayOf(survey.closesAt)}</Badge>
          ) : (
            <Badge>{survey.status}</Badge>
          )}
        </div>
        <h3>{survey.title}</h3>
        <p>
          {scheduled && survey.opensAt
            ? `${formatShortDate(survey.opensAt)}에 시작해요.`
            : survey.intro}
        </p>
        {!scheduled && <Participation survey={survey} />}
        <S.CardButtons>
          {scheduled ? (
            <UnpublishButton survey={survey} />
          ) : (
            <>
              {council && (
                <ButtonLink to={`/work/surveys/${survey.id}/results`}>
                  결과 보기
                </ButtonLink>
              )}
              {(survey.status === '진행 중' || !council) && (
                <RespondLink survey={survey} />
              )}
            </>
          )}
        </S.CardButtons>
      </S.SurveyBody>
    </Item>
  );
}

export function Participation({ survey }: { survey: Survey }) {
  return (
    <ProgressBar
      direction="column"
      label="참여율"
      aria-label={`${survey.title} 참여율`}
      value={Math.min(1, survey.participationRate) * 100}
      valueLabel={percent(survey.participationRate)}
    />
  );
}

/** 참여하기. 응답할 수 없으면 문항만 볼 수 있다. */
export function RespondLink({ survey }: { survey: Survey }) {
  const base = useBasePath();
  const to = base(`/surveys/${survey.id}`);
  if (survey.myStatus === 'submitted')
    return <Button disabled>응답 완료</Button>;
  if (!survey.canRespond) return <ButtonLink to={to}>설문 보기</ButtonLink>;
  return (
    <ButtonLink theme="accent" to={to}>
      참여하기
    </ButtonLink>
  );
}

/** 게시 취소 (SRV-U2): 작성 중으로 되돌리고 바로 고칠 수 있게 연다. */
function UnpublishButton({ survey }: { survey: Survey }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { busy, error, setError, run } = useAction('게시를 취소하지 못했어요.');
  return (
    <>
      <Button
        onClick={() => {
          setError('');
          setOpen(true);
        }}
      >
        게시 취소
      </Button>
      {open && (
        <ConfirmDialog
          title="설문 게시를 취소할까요?"
          confirmLabel="게시 취소"
          busy={busy}
          error={error}
          onConfirm={() =>
            void run(async () => {
              await unpublishSurvey(survey.id);
              await navigate(`/work/surveys/${survey.id}/edit`);
            })
          }
          onClose={() => setOpen(false)}
        >
          작성 중으로 돌아가 내용을 고칠 수 있어요. 다시 게시해야 응답을 받아요.
        </ConfirmDialog>
      )}
    </>
  );
}
