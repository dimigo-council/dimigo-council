import { Badge } from '../../dimi-ui-kit/index.ts';
import {
  Card,
  CardHead,
  CardTitle,
  EmptyState,
  Note,
  Stack,
} from '../../components/ui/index.ts';
import { ddayOf, type Survey } from './api.ts';
import { Participation, RespondLink } from './SurveyCard.tsx';
import * as S from './styles.ts';

/** 홈의 마감 임박 설문 (HOM-03). surveys는 마감이 가까운 순이다. */
export function UrgentSurveyCard({ surveys }: { surveys: Survey[] }) {
  const open = surveys.filter((survey) => survey.status === '진행 중');
  const first = open[0];
  return (
    <Card aria-labelledby="urgent-survey-title">
      <Stack $gap={400}>
        <CardHead>
          <CardTitle id="urgent-survey-title">마감 임박 설문</CardTitle>
          {open.length > 0 && <Note as="span">{open.length}개 진행 중</Note>}
        </CardHead>
        {first?.closesAt ? (
          <S.SurveyBody>
            <div>
              <Badge theme="accent">{ddayOf(first.closesAt)}</Badge>
            </div>
            <h3>{first.title}</h3>
            {first.intro && <p>{first.intro}</p>}
            <Participation survey={first} />
            <S.CardButtons>
              <RespondLink survey={first} />
            </S.CardButtons>
          </S.SurveyBody>
        ) : (
          <EmptyState compact>진행 중인 설문이 없어요.</EmptyState>
        )}
      </Stack>
    </Card>
  );
}
