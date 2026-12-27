import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useIsCouncil } from '../../app/mode.ts';
import { iconAdd } from '../../dimi-ui-kit/icons';
import {
  ButtonLink,
  Card,
  ChipSelect,
  EmptyState,
  Stack,
} from '../../components/ui/index.ts';
import { useQueryOption } from '../../lib/useParams.ts';
import { getLatestDraft, listSurveys, type SurveySort } from './api.ts';
import { SurveyCard } from './SurveyCard.tsx';
import * as S from './styles.ts';

const sorts: SurveySort[] = ['closing', 'participation'];

const sortOf = (request: Request) =>
  sorts.find((sort) => sort === new URL(request.url).searchParams.get('sort'));

export async function surveyListLoader({ request }: LoaderFunctionArgs) {
  return {
    surveys: await listSurveys({ mode: 'visitor', sort: sortOf(request) }),
    draftId: null as number | null,
  };
}

export async function councilSurveyListLoader({ request }: LoaderFunctionArgs) {
  const [surveys, draft] = await Promise.all([
    listSurveys({ sort: sortOf(request) }),
    getLatestDraft(),
  ]);
  return { surveys, draftId: draft?.id ?? null };
}

/** 설문 목록 (SRV-R1) */
export function SurveyListPage() {
  const { surveys, draftId } = useLoaderData<typeof surveyListLoader>();
  const council = useIsCouncil();
  const [sort, setSort] = useQueryOption('sort', sorts, 'closing');

  return (
    <>
      <PageHeader
        title="설문"
        actions={
          <>
            <ChipSelect
              aria-label="정렬"
              value={sort}
              onChange={(event) => setSort(event.target.value as SurveySort)}
            >
              <option value="closing">마감 임박순</option>
              <option value="participation">참여율 높은순</option>
            </ChipSelect>
            {council && draftId !== null && (
              <ButtonLink to={`/work/surveys/${draftId}/edit`}>
                불러오기
              </ButtonLink>
            )}
            {council && (
              <ButtonLink
                theme="accent"
                variant="primary"
                leadingIcon={iconAdd}
                to="/work/surveys/new"
              >
                설문 만들기
              </ButtonLink>
            )}
          </>
        }
      />
      {surveys.length > 0 ? (
        <S.Grid aria-label="설문 목록">
          {surveys.map((survey) => (
            <li key={survey.id}>
              <SurveyCard survey={survey} />
            </li>
          ))}
        </S.Grid>
      ) : (
        <Card>
          <EmptyState>아직 게시된 설문이 없어요.</EmptyState>
        </Card>
      )}
      <S.InquiryCta aria-labelledby="inquiry-cta">
        <Stack $gap={200}>
          <h2 id="inquiry-cta">설문 기간이 아니어도 괜찮아요</h2>
          <p>
            질문과 건의에 의견을 남기시면 학생회가 검토하고 처리 결과를
            알려드려요.
          </p>
        </Stack>
        {/* 학생회 모드의 질의함에서는 질의를 쓸 수 없다. */}
        <ButtonLink to={council ? '/inquiries/new' : '/inquiries'}>
          질의하러 가기
        </ButtonLink>
      </S.InquiryCta>
    </>
  );
}
