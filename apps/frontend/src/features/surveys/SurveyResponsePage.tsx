import { useState } from 'react';
import {
  redirect,
  useLoaderData,
  useNavigate,
  type LoaderFunctionArgs,
} from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useBasePath } from '../../app/mode.ts';
import { currentSession } from '../../app/session.ts';
import { Banner, Button } from '../../dimi-ui-kit/index.ts';
import {
  ActionBar,
  Breadcrumbs,
  Card,
  CardTitle,
  Note,
  useToast,
} from '../../components/ui/index.ts';
import { formatShortDate } from '../../lib/date.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import {
  getSurvey,
  isAnswered,
  submitResponse,
  type Answers,
  type Question,
  type Survey,
  type SurveyDetail,
} from './api.ts';
import { QuestionCard } from './QuestionCard.tsx';
import * as S from './styles.ts';

export async function surveyLoader({ params, request }: LoaderFunctionArgs) {
  const survey = await getSurvey(params.surveyId ?? '');
  // 작성 중인 설문은 학생회만 받는다. 응답할 화면이 없으니 이어서 작성하게 한다.
  if (survey.status === '작성 중')
    throw redirect(`/work/surveys/${survey.id}/edit`);
  // 예정인 설문은 학생회 모드에서만 보인다.
  if (
    survey.status === '예정' &&
    currentSession()?.isCouncil &&
    !new URL(request.url).pathname.startsWith('/work/')
  )
    throw redirect(`/work/surveys/${survey.id}`);
  return survey;
}

/** 한 화면에 보이는 문항 수 */
const PER_PAGE = 2;

export function SurveyResponsePage() {
  const survey = useLoaderData<typeof surveyLoader>();
  return <SurveyForm key={survey.id} survey={survey} />;
}

/** 응답할 수 없는 이유 (SRV-C3) */
function blockedText(survey: Survey): { title: string; text: string } | null {
  switch (survey.blockedReason) {
    case null:
      return null;
    case '시작 전':
      return {
        title: '아직 시작하지 않은 설문이에요',
        text: survey.opensAt
          ? `${formatShortDate(survey.opensAt)}부터 응답할 수 있어요.`
          : '문항만 볼 수 있어요.',
      };
    case '마감':
      return { title: '마감된 설문이에요', text: '문항만 볼 수 있어요.' };
    case '응답 완료':
      return {
        title: '이미 응답한 설문이에요',
        text: '제출한 응답은 고치거나 취소할 수 없어요.',
      };
    case '대상 학년 아님':
      return {
        title: `${survey.audience}만 응답할 수 있는 설문이에요`,
        text: '문항만 볼 수 있어요.',
      };
    case '학년/반 정보 없음':
      return {
        title: '학년과 반을 입력한 사람만 응답할 수 있어요',
        text: '회원가입할 때 학년과 반을 입력하지 않아 문항만 볼 수 있어요.',
      };
  }
}

/** 설문 참여 (SRV-C3): 두 문항씩 답하고, 마지막에 내 답변을 확인한 뒤 제출한다. */
function SurveyForm({ survey }: { survey: SurveyDetail }) {
  const navigate = useNavigate();
  const base = useBasePath();
  const toast = useToast();
  const isMobile = useMobile();
  const { busy, error, run } = useAction('응답을 제출하지 못했어요.');
  const [answers, setAnswers] = useState<Answers>({});
  const [page, setPage] = useState(0);
  const [tried, setTried] = useState(false);

  const { questions } = survey;
  const blocked = blockedText(survey);
  const pageCount = Math.ceil(questions.length / PER_PAGE);
  const reviewing = page === pageCount;
  const shown = questions.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  const missing = (question: Question) =>
    question.required && !isAnswered(answers[question.id]);

  const goTo = (next: number) => {
    setPage(next);
    setTried(false);
    window.scrollTo({ top: 0 });
  };
  const onNext = () => {
    if (!blocked && shown.some(missing)) setTried(true);
    else goTo(page + 1);
  };
  const onPrevious = () =>
    page === 0 ? void navigate(base('/surveys')) : goTo(page - 1);
  const onSubmit = () =>
    void run(async () => {
      await submitResponse(survey.id, answers);
      toast('응답을 제출했어요.');
      await navigate(base('/surveys'));
    });

  const breadcrumbs = (
    <Breadcrumbs
      items={[{ label: '설문', to: base('/surveys') }, { label: '설문 참여' }]}
    />
  );
  const errorBanner = error && (
    <Banner theme="negative" role="alert">
      {error}
    </Banner>
  );

  if (reviewing)
    return (
      <>
        {breadcrumbs}
        <PageHeader
          title={isMobile ? '답변을 확인해 주세요' : '답변 확인'}
          description="제출한 뒤에는 고치거나 취소할 수 없어요."
        />
        <Card>
          <S.Review>
            {questions.map((question, index) => {
              const value = answers[question.id];
              return (
                <div key={question.id}>
                  <dt>
                    {index + 1}. {question.title}
                  </dt>
                  <dd>
                    {!isAnswered(value)
                      ? '답하지 않음'
                      : Array.isArray(value)
                        ? value.join(', ')
                        : value}
                  </dd>
                </div>
              );
            })}
          </S.Review>
        </Card>
        {errorBanner}
        <ActionBar>
          <Button onClick={onPrevious}>이전</Button>
          <Button
            // '답변 확인' 버튼과 다른 버튼이다. key가 없으면 포커스가 옮겨 와 Enter를 두 번 누를 때 바로 제출된다.
            key="submit"
            theme="accent"
            variant="primary"
            disabled={busy}
            onClick={onSubmit}
          >
            제출하기
          </Button>
        </ActionBar>
      </>
    );

  const last = page === pageCount - 1;
  const cards = shown.map((question, index) => (
    <QuestionCard
      key={question.id}
      question={question}
      number={page * PER_PAGE + index + 1}
      total={questions.length}
      value={answers[question.id]}
      disabled={blocked !== null}
      error={tried && missing(question) ? '이 문항에 답해 주세요.' : undefined}
      onChange={(value) =>
        setAnswers((current) => ({ ...current, [question.id]: value }))
      }
    />
  ));
  return (
    <>
      {breadcrumbs}
      {isMobile ? (
        <S.QuestionTitle>
          <PageHeader title={survey.title} />
          <Note>
            {questions.length}문항
            {survey.closesAt && ` · ${formatShortDate(survey.closesAt)} 마감`}
          </Note>
          {page === 0 && survey.intro && <Note>{survey.intro}</Note>}
        </S.QuestionTitle>
      ) : (
        <PageHeader title="설문 참여" tabTitle={survey.title} />
      )}
      {blocked ? (
        <Banner theme="warning" title={blocked.title}>
          {blocked.text}
        </Banner>
      ) : (
        survey.collectsClass && (
          <Banner title="학년과 반을 함께 저장해요">
            누가 응답했는지는 학생회에도 보이지 않아요.
          </Banner>
        )
      )}
      {isMobile ? (
        cards.map((card) => <Card key={card.key}>{card}</Card>)
      ) : (
        <S.Sheet aria-labelledby="survey-title">
          <Note>
            {survey.status} · {questions.length}문항
            {survey.closesAt && ` · ${formatShortDate(survey.closesAt)} 마감`}
          </Note>
          <CardTitle id="survey-title">{survey.title}</CardTitle>
          {survey.intro && <Note>{survey.intro}</Note>}
          {cards}
        </S.Sheet>
      )}
      <ActionBar>
        <Button onClick={onPrevious}>이전</Button>
        {!(blocked && last) && (
          <Button theme="accent" variant="primary" onClick={onNext}>
            {last ? '답변 확인' : '다음'}
          </Button>
        )}
      </ActionBar>
      {!blocked && !isMobile && (
        <Note>
          {questions.length}문항을 모두 완료한 뒤 답변을 확인하고 제출할 수
          있어요.
        </Note>
      )}
    </>
  );
}
