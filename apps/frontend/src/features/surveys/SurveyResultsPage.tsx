import { useState } from 'react';
import {
  redirect,
  useLoaderData,
  useRevalidator,
  type LoaderFunctionArgs,
} from 'react-router';
import styled from 'styled-components';
import { PageHeader, TabTitle } from '../../app/PageHeader.tsx';
import {
  Badge,
  Banner,
  Button,
  ProgressBar,
  SegmentedControl,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import {
  ActionBar,
  Breadcrumbs,
  ButtonLink,
  Buttons,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  FilterChips,
  Note,
  statusTone,
} from '../../components/ui/index.ts';
import { formatShortDate } from '../../lib/date.ts';
import { useRealtime } from '../../lib/realtime.ts';
import { numberOf } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import {
  getSurvey,
  getSurveyResults,
  percent,
  questionTypes,
  setAccepting,
  type ChoiceResult,
  type SurveyDetail,
  type TextResult,
} from './api.ts';
import * as S from './styles.ts';

export async function surveyResultsLoader({ params }: LoaderFunctionArgs) {
  const id = params.surveyId ?? '';
  const survey = await getSurvey(id);
  // 활동과 업무에는 작성 중인 설문도 연결되어 있다. 아직 결과가 없으니 이어서 작성하게 한다.
  if (survey.status === '작성 중')
    throw redirect(`/work/surveys/${survey.id}/edit`);
  return { results: await getSurveyResults(id), survey };
}

type View = 'all' | 'class';

const PageTitle = styled.h1`
  ${({ theme }) => theme.text.titleStrong}
  margin: 0;
  color: ${({ theme }) => theme.colors.core.glyph.primary};
`;

const isChoice = (
  question: ChoiceResult | TextResult,
): question is ChoiceResult => 'rows' in question;

/** 설문 결과 (SRV-R2). 새 응답은 새로고침하지 않아도 반영된다. */
export function SurveyResultsPage() {
  const { survey } = useLoaderData<typeof surveyResultsLoader>();
  return <Results key={survey.id} />;
}

function Results() {
  const { results, survey } = useLoaderData<typeof surveyResultsLoader>();
  const revalidator = useRevalidator();
  const [view, setView] = useState<View>('all');
  const [grade, setGrade] = useState('all');
  const isMobile = useMobile();
  useRealtime((event) => {
    if (
      event.type === 'reconnected' ||
      (event.type === 'survey.results' && event.surveyId === survey.id)
    )
      void revalidator.revalidate();
  });

  // 누를 것이 없으면 아래 버튼 줄을 두지 않는다.
  const bar = isMobile && (survey.activity || canChangeAccepting(survey));
  const buttons = (
    <>
      <AcceptingButton survey={survey} />
      {survey.activity && (
        <ButtonLink
          theme="accent"
          variant="primary"
          to={`/work/activities/${survey.activity.id}`}
        >
          활동 {numberOf(survey.activity.id)} 보기
        </ButtonLink>
      )}
    </>
  );
  const { daysLeft } = results;
  const left =
    survey.status === '마감' || daysLeft === null || daysLeft < 0
      ? '마감'
      : daysLeft === 0
        ? '오늘 마감'
        : `${daysLeft}일`;

  return (
    <>
      <Breadcrumbs
        items={[{ label: '설문', to: '/work/surveys' }, { label: '설문 결과' }]}
      />
      {isMobile ? (
        <TabTitle>설문 결과</TabTitle>
      ) : (
        <PageHeader title="설문 결과" />
      )}
      <S.Sheet aria-labelledby="summary-title">
        <S.QuestionTitle>
          {isMobile && (
            <Buttons>
              <Badge theme={statusTone.survey[survey.status]}>
                {survey.status}
              </Badge>
              {survey.status === '진행 중' && (
                <Note as="span">실시간으로 반영돼요</Note>
              )}
            </Buttons>
          )}
          {isMobile ? (
            <PageTitle id="summary-title">{survey.title}</PageTitle>
          ) : (
            <CardTitle id="summary-title">{survey.title}</CardTitle>
          )}
          <Note>
            {survey.opensAt &&
              survey.closesAt &&
              `응답 기간 ${formatShortDate(survey.opensAt)}–${formatShortDate(survey.closesAt)} · `}
            총 {results.questionCount}문항
          </Note>
        </S.QuestionTitle>
        <S.Stats>
          <div>
            <dt>응답자</dt>
            <dd>{results.respondents}명</dd>
          </div>
          <div>
            <dt>참여율</dt>
            <dd>{percent(results.participationRate)}</dd>
          </div>
          <div>
            <dt>마감까지</dt>
            <dd>{left}</dd>
          </div>
        </S.Stats>
      </S.Sheet>

      {survey.collectsClass && (
        <S.Toolbar>
          <SegmentedControl<View>
            label="결과 보기"
            value={view}
            onChange={setView}
            items={[
              { value: 'all', label: '전체' },
              { value: 'class', label: '학년·반별' },
            ]}
          />
          {view === 'class' && (
            <FilterChips
              aria-label="학년"
              value={grade}
              onChange={setGrade}
              items={[
                { value: 'all', label: '전체 학년' },
                ...survey.grades.map((item) => ({
                  value: String(item),
                  label: `${item}학년`,
                })),
              ]}
            />
          )}
        </S.Toolbar>
      )}

      {results.questions.map((question, index) => {
        const props = { number: index + 1 };
        if (!isChoice(question))
          return (
            view === 'all' && (
              <TextCard key={question.id} question={question} {...props} />
            )
          );
        return view === 'all' ? (
          <ChoiceCard key={question.id} question={question} {...props} />
        ) : (
          <ClassCard
            key={question.id}
            question={question}
            grades={survey.grades}
            grade={Number(grade) || null}
            {...props}
          />
        );
      })}

      {survey.collectsClass && (
        <Note>
          학년과 반은 통계로만 보여 줘요. 누가 응답했는지는 볼 수 없어요.
        </Note>
      )}
      {bar ? <ActionBar>{buttons}</ActionBar> : <Buttons>{buttons}</Buttons>}
    </>
  );
}

/** 진행 중이거나, 원래 마감일 전에 조기 마감한 설문 */
const canChangeAccepting = ({ status, deadline }: SurveyDetail) =>
  status === '진행 중' ||
  (status === '마감' && deadline !== null && new Date(deadline) > new Date());

/** 조기 마감과 재개 (SRV-U1). 원래 마감일이 지나면 다시 열 수 없다. */
function AcceptingButton({ survey }: { survey: SurveyDetail }) {
  const revalidator = useRevalidator();
  const [confirming, setConfirming] = useState(false);
  const { busy, error, setError, run } =
    useAction('설문 상태를 바꾸지 못했어요.');
  const change = async (accepting: boolean) => {
    const ok = await run(async () => {
      await setAccepting(survey.id, accepting);
      await revalidator.revalidate();
    });
    if (ok) setConfirming(false);
  };
  if (survey.status === '진행 중')
    return (
      <>
        <Button
          onClick={() => {
            setError('');
            setConfirming(true);
          }}
        >
          조기 마감
        </Button>
        {confirming && (
          <ConfirmDialog
            title="설문을 지금 마감할까요?"
            confirmLabel="조기 마감"
            busy={busy}
            error={error}
            onConfirm={() => void change(false)}
            onClose={() => setConfirming(false)}
          >
            더 이상 응답을 받지 않아요. 원래 마감일이 지나기 전까지 다시 열 수
            있어요.
          </ConfirmDialog>
        )}
      </>
    );
  if (!canChangeAccepting(survey)) return null;
  return (
    <>
      <Button disabled={busy} onClick={() => void change(true)}>
        다시 열기
      </Button>
      {error && (
        <Banner theme="negative" role="alert">
          {error}
        </Banner>
      )}
    </>
  );
}

function Title({
  number,
  question,
  note,
}: {
  number: number;
  question: ChoiceResult | TextResult;
  note: string;
}) {
  return (
    <S.QuestionTitle>
      <h2>
        문항 {number} · {question.title}
      </h2>
      <Note>
        {questionTypes[question.type]} · {note}
      </Note>
    </S.QuestionTitle>
  );
}

function ChoiceCard({
  number,
  question,
}: {
  number: number;
  question: ChoiceResult;
}) {
  const isMobile = useMobile();
  return (
    <S.Sheet>
      <Title
        number={number}
        question={question}
        note={`${question.answered}명 응답${
          question.type === 'multiple'
            ? ' · 여러 개를 고를 수 있어 합계가 100%를 넘을 수 있어요'
            : ''
        }`}
      />
      {isMobile && (
        <S.MobileBars>
          {question.rows.map((row) => (
            <ProgressBar
              key={row.label}
              direction="column"
              label={row.label}
              value={Math.min(1, row.ratio) * 100}
              valueLabel={`${row.count}표 · ${percent(row.ratio)}`}
            />
          ))}
        </S.MobileBars>
      )}
      {!isMobile && (
        <S.Bars>
          {question.rows.map((row) => (
            <li key={row.label}>
              <span>{row.label}</span>
              <S.Bar $ratio={row.ratio} aria-hidden="true" />
              <span>
                {row.count}표 · {percent(row.ratio)}
              </span>
            </li>
          ))}
        </S.Bars>
      )}
    </S.Sheet>
  );
}

/** 학년·반별 투표 수. 학년을 고르면 그 학년의 반별로 나눈다. */
function ClassCard({
  number,
  question,
  grades,
  grade,
}: {
  number: number;
  question: ChoiceResult;
  grades: number[];
  grade: number | null;
}) {
  const counts = question.rows.map((row) => row.byClass ?? []);
  const classes = [
    ...new Set(
      counts
        .flat()
        .filter((item) => item.grade === grade)
        .map((item) => item.classNumber),
    ),
  ].sort((a, b) => a - b);
  const lines = grade
    ? classes.map((classNumber) => ({ grade, classNumber }))
    : grades.map((item) => ({ grade: item, classNumber: null }));
  return (
    <S.Sheet>
      <Title number={number} question={question} note="옵션별 투표 수" />
      {lines.length > 0 ? (
        <S.TableScroll>
          <S.ClassTable>
            <thead>
              <tr>
                <th scope="col" aria-label={grade ? '반' : '학년'} />
                {question.rows.map((row) => (
                  <th key={row.label} scope="col">
                    {row.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.classNumber ?? line.grade}>
                  <th scope="row">
                    {line.classNumber
                      ? `${line.classNumber}반`
                      : `${line.grade}학년`}
                  </th>
                  {counts.map((items, index) => (
                    <td key={index}>
                      {items
                        .filter(
                          (item) =>
                            item.grade === line.grade &&
                            (line.classNumber === null ||
                              item.classNumber === line.classNumber),
                        )
                        .reduce((sum, item) => sum + item.count, 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </S.ClassTable>
        </S.TableScroll>
      ) : (
        <EmptyState compact>아직 이 학년의 응답이 없어요.</EmptyState>
      )}
    </S.Sheet>
  );
}

/** 처음에 보여주는 답의 수 */
const TEXT_PAGE = 3;

function TextCard({
  number,
  question,
}: {
  number: number;
  question: TextResult;
}) {
  const [shown, setShown] = useState(TEXT_PAGE);
  const { answers } = question;
  return (
    <S.Sheet>
      <Title
        number={number}
        question={question}
        note={`${question.answered}명 응답`}
      />
      {answers.length > 0 ? (
        <S.TextAnswers>
          {answers.slice(0, shown).map((answer, index) => (
            <li key={index}>{answer}</li>
          ))}
        </S.TextAnswers>
      ) : (
        <EmptyState compact>아직 적힌 답이 없어요.</EmptyState>
      )}
      {answers.length > shown && (
        <div>
          <TextButton onClick={() => setShown(shown + 10)}>더보기</TextButton>
        </div>
      )}
    </S.Sheet>
  );
}
