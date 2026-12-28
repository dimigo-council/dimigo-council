import { useRef, useState } from 'react';
import {
  redirect,
  useLoaderData,
  useNavigate,
  type LoaderFunctionArgs,
} from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import {
  Banner,
  Button,
  Chip,
  Control,
  IconButton,
  Input,
  Option,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import { iconAdd, iconClose, iconDelete } from '../../dimi-ui-kit/icons';
import {
  ActionBar,
  Breadcrumbs,
  CardHead,
  CardTitle,
  ChipSelect,
  ConfirmDialog,
  ControlMark,
  DateField,
  FieldGroup,
  Note,
  OptionCard,
  Select,
  Stack,
  TextArea,
  TextField,
  useToast,
} from '../../components/ui/index.ts';
import { ApiError, errorMessage } from '../../lib/api.ts';
import { fromDateTime, toDateTime, toDay } from '../../lib/date.ts';
import { numberOf } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { listActivities } from '../activities/api.ts';
import * as A from '../activities/styles.ts';
import {
  deleteSurvey,
  getSurvey,
  hasOptions,
  publishSurvey,
  questionTypes,
  saveSurvey,
  type ChoiceQuestion,
  type Question,
  type SurveyDetail,
  type SurveyDraft,
} from './api.ts';
import * as S from './styles.ts';

/** /surveys/new는 빈 설문, /surveys/:id/edit은 임시 저장한 설문을 이어서 쓴다. */
export async function surveyEditLoader({ params }: LoaderFunctionArgs) {
  const [survey, activities] = await Promise.all([
    params.surveyId ? getSurvey(params.surveyId) : null,
    listActivities(),
  ]);
  // 게시한 설문은 고칠 수 없다.
  if (survey && survey.status !== '작성 중')
    throw redirect(`/work/surveys/${survey.id}/results`);
  return { survey, activities };
}

const allGrades = [1, 2, 3];
const MAX_QUESTIONS = 50;
const MAX_OPTIONS = 30;

const newQuestion = (questions: Question[]): ChoiceQuestion => ({
  id: `q${Math.max(0, ...questions.map(({ id }) => Number(id.slice(1)) || 0)) + 1}`,
  type: 'single',
  title: '',
  required: true,
  options: ['', ''],
});

function draftOf(survey: SurveyDetail | null): SurveyDraft {
  if (!survey)
    return {
      title: '',
      intro: '',
      activityId: null,
      grades: allGrades,
      collectsClass: false,
      opensAt: null,
      closesAt: null,
      questions: [newQuestion([])],
    };
  const { title, intro, grades, collectsClass, opensAt, questions } = survey;
  return {
    title,
    intro,
    activityId: survey.activity?.id ?? null,
    grades,
    collectsClass,
    opensAt,
    closesAt: survey.deadline,
    questions,
  };
}

/** 게시하려면 채워야 하는 것 (SRV-C1) */
function problemsOf(draft: SurveyDraft) {
  const problems: string[] = [];
  if (!draft.title.trim()) problems.push('제목을 적어 주세요.');
  if (!draft.activityId) problems.push('연결 활동을 골라 주세요.');
  if (!draft.opensAt) problems.push('시작 일시를 골라 주세요.');
  if (!draft.closesAt) problems.push('마감 일시를 골라 주세요.');
  else if (
    new Date(draft.closesAt) <= new Date() ||
    (draft.opensAt && draft.closesAt <= draft.opensAt)
  )
    problems.push('마감 일시는 시작 일시와 지금보다 뒤여야 해요.');
  if (draft.questions.length === 0)
    problems.push('문항을 하나 이상 넣어 주세요.');
  draft.questions.forEach((question, index) => {
    const name = `${index + 1}번 문항`;
    if (!question.title.trim()) problems.push(`${name}의 질문을 적어 주세요.`);
    if (!hasOptions(question)) return;
    const options = question.options.map((option) => option.trim());
    if (options.length < 2 || options.some((option) => !option))
      problems.push(`${name}에 옵션을 두 개 이상 빈칸 없이 넣어 주세요.`);
    else if (new Set(options).size < options.length)
      problems.push(`${name}의 옵션이 서로 겹쳐요.`);
  });
  return problems;
}

export function SurveyEditPage() {
  const { survey } = useLoaderData<typeof surveyEditLoader>();
  return <SurveyEditor key={survey?.id ?? 'new'} />;
}

/** 설문 만들기 (SRV-C1, SRV-C2) */
function SurveyEditor() {
  const { survey, activities } = useLoaderData<typeof surveyEditLoader>();
  const navigate = useNavigate();
  const toast = useToast();
  const isMobile = useMobile();
  const [draft, setDraft] = useState(() => draftOf(survey));
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const remove = useAction('설문을 지우지 못했어요.');
  const update = (patch: Partial<SurveyDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setProblems([]);
  };

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setProblems([]);
    try {
      await action();
    } catch (caught) {
      const message = errorMessage(caught, fallback);
      setProblems(caught instanceof ApiError ? message.split('\n') : [message]);
    } finally {
      setBusy(false);
    }
  };
  /** 새 설문은 처음 저장할 때 만들어진다. 게시에 실패해도 다음에는 그 설문을 이어서 저장한다. */
  const savedId = useRef(survey?.id ?? null);
  const save = async () => {
    const saved = await saveSurvey(savedId.current, {
      ...draft,
      title: draft.title.trim(),
      intro: draft.intro.trim(),
    });
    savedId.current = saved.id;
    return saved;
  };

  const onSave = () =>
    run(async () => {
      const saved = await save();
      toast('임시 저장했어요. 설문 목록에서 불러올 수 있어요.');
      if (!survey)
        await navigate(`/work/surveys/${saved.id}/edit`, { replace: true });
    }, '임시 저장하지 못했어요.');

  const onPublish = async () => {
    const found = problemsOf(draft);
    setProblems(found);
    if (found.length > 0) return;
    await run(async () => {
      const saved = await save();
      await publishSurvey(saved.id);
      toast('설문을 게시했어요.');
      await navigate('/work/surveys');
    }, '설문을 게시하지 못했어요.');
  };

  const setQuestion = (index: number, question: Question) =>
    update({ questions: draft.questions.with(index, question) });
  const toggleGrade = (grade: number) => {
    const grades = draft.grades.includes(grade)
      ? draft.grades.filter((item) => item !== grade)
      : [...draft.grades, grade].sort((a, b) => a - b);
    if (grades.length > 0) update({ grades });
  };

  const onAdd = () =>
    update({
      questions: [...draft.questions, newQuestion(draft.questions)],
    });
  const titleField = (
    <TextField
      label="제목"
      required
      maxLength={60}
      value={draft.title}
      onChange={(event) => update({ title: event.target.value })}
    />
  );
  const introField = (
    <TextArea
      label="설명"
      maxLength={200}
      placeholder="설문을 왜 하는지 적어 주세요"
      value={draft.intro}
      onChange={(event) => update({ intro: event.target.value })}
    />
  );
  const activityField = (
    <Select
      label="연결 활동"
      required
      value={draft.activityId ?? ''}
      onChange={(event) =>
        update({ activityId: Number(event.target.value) || null })
      }
    >
      <option value="">선택해 주세요</option>
      {activities.map((activity) => (
        <option key={activity.id} value={activity.id}>
          {numberOf(activity.id)} {activity.title}
        </option>
      ))}
    </Select>
  );
  const startField = (
    <DateField
      type="datetime"
      label="시작 일시"
      required
      value={draft.opensAt ? toDateTime(draft.opensAt) : ''}
      onChange={(value) => update({ opensAt: fromDateTime(value) })}
    />
  );
  const endField = (
    <DateField
      type="datetime"
      label="마감 일시"
      required
      min={draft.opensAt ? toDay(draft.opensAt) : undefined}
      value={draft.closesAt ? toDateTime(draft.closesAt) : ''}
      hint="시간을 바꾸지 않으면 밤 11시 59분에 마감해요."
      onChange={(value) =>
        update({
          // 날짜를 처음 고르면 입력칸은 0시를 준다. 마감은 그날 끝으로 시작한다.
          closesAt: fromDateTime(
            draft.closesAt ? value : value.replace('T00:00', 'T23:59'),
          ),
        })
      }
    />
  );
  const problemBanner = problems.length > 0 && (
    <Banner
      theme="negative"
      role="alert"
      title="아직 저장하거나 게시하지 못했어요"
    >
      {problems.map((problem) => (
        <div key={problem}>{problem}</div>
      ))}
    </Banner>
  );
  const deleteDialog = deleting && survey && (
    <ConfirmDialog
      danger
      title="설문을 삭제할까요?"
      confirmLabel="삭제하기"
      busy={remove.busy}
      error={remove.error}
      onConfirm={() =>
        void remove.run(async () => {
          await deleteSurvey(survey.id);
          await navigate('/work/surveys', { replace: true });
        })
      }
      onClose={() => setDeleting(false)}
    >
      삭제한 설문은 되돌릴 수 없어요.
    </ConfirmDialog>
  );

  if (isMobile)
    return (
      <>
        <PageHeader title="설문 만들기" />
        <S.Sheet aria-label="설문 정보">
          {titleField}
          {introField}
          {activityField}
          {startField}
          {endField}
          <FieldGroup label="응답 학년">
            {(labelId) => (
              <S.ChipRow role="group" aria-labelledby={labelId}>
                {allGrades.map((grade) => (
                  <Chip
                    key={grade}
                    selected={draft.grades.includes(grade)}
                    aria-pressed={draft.grades.includes(grade)}
                    onClick={() => toggleGrade(grade)}
                  >
                    {grade}학년
                  </Chip>
                ))}
              </S.ChipRow>
            )}
          </FieldGroup>
          <S.Between>
            <div>
              학년과 반 수집
              <Note>결과에 학년·반별 투표 수를 보여 줘요.</Note>
            </div>
            <Control
              type="toggle"
              label="학년과 반 수집"
              checked={draft.collectsClass}
              onChange={(collectsClass) => update({ collectsClass })}
            />
          </S.Between>
        </S.Sheet>
        {draft.questions.map((question, index) => (
          <MobileQuestionEditor
            key={question.id}
            number={index + 1}
            question={question}
            onChange={(next) => setQuestion(index, next)}
            onDelete={
              draft.questions.length > 1
                ? () =>
                    update({ questions: draft.questions.toSpliced(index, 1) })
                : undefined
            }
          />
        ))}
        <Button
          fullWidth
          disabled={draft.questions.length >= MAX_QUESTIONS}
          onClick={onAdd}
        >
          문항 추가
        </Button>
        {survey && (
          <Button fullWidth theme="negative" onClick={() => setDeleting(true)}>
            작성 중인 설문 삭제
          </Button>
        )}
        {problemBanner}
        <ActionBar>
          <Button disabled={busy} onClick={() => void onSave()}>
            임시 저장
          </Button>
          <Button
            theme="accent"
            variant="primary"
            disabled={busy}
            onClick={() => void onPublish()}
          >
            게시하기
          </Button>
        </ActionBar>
        {deleteDialog}
      </>
    );

  return (
    <>
      <Breadcrumbs
        items={[
          { label: '설문', to: '/work/surveys' },
          { label: '설문 만들기' },
        ]}
      />
      <PageHeader title="설문 만들기" />
      <A.FormGrid>
        <S.Sheet aria-labelledby="content-title">
          <CardTitle id="content-title">설문 내용</CardTitle>
          {titleField}
          {introField}
          {activityField}
          {draft.questions.map((question, index) => (
            <QuestionEditor
              key={question.id}
              number={index + 1}
              question={question}
              onChange={(next) => setQuestion(index, next)}
              onDelete={
                draft.questions.length > 1
                  ? () =>
                      update({ questions: draft.questions.toSpliced(index, 1) })
                  : undefined
              }
            />
          ))}
          <div>
            <Button
              leadingIcon={iconAdd}
              disabled={draft.questions.length >= MAX_QUESTIONS}
              onClick={onAdd}
            >
              문항 추가
            </Button>
          </div>
        </S.Sheet>

        <Stack $gap={500}>
          <S.Sheet aria-labelledby="settings-title">
            <CardTitle id="settings-title">설문 설정</CardTitle>
            {startField}
            {endField}
            <FieldGroup label="학년/반 수집 여부" required>
              {(labelId) => (
                <Stack $gap={300} role="radiogroup" aria-labelledby={labelId}>
                  {[false, true].map((collects) => (
                    <OptionCard
                      key={String(collects)}
                      name="collects-class"
                      title={collects ? '학년/반 수집' : '학년/반 비수집'}
                      description={
                        collects &&
                        '회원가입할 때 학년과 반을 입력한 사람만 응답할 수 있어요.'
                      }
                      checked={draft.collectsClass === collects}
                      onChange={() => update({ collectsClass: collects })}
                    />
                  ))}
                </Stack>
              )}
            </FieldGroup>
            <FieldGroup
              label="응답 학년"
              required
              hint="선택한 학년의 학생만 응답할 수 있어요."
            >
              {(labelId) => (
                <S.GradePicker role="group" aria-labelledby={labelId}>
                  {allGrades.map((grade) => {
                    const selected = draft.grades.includes(grade);
                    return (
                      <Option
                        key={grade}
                        role="checkbox"
                        aria-checked={selected}
                        selected={selected}
                        onClick={() => toggleGrade(grade)}
                      >
                        {grade}학년
                      </Option>
                    );
                  })}
                </S.GradePicker>
              )}
            </FieldGroup>
          </S.Sheet>
          {problemBanner}
          <S.EditorButtons>
            <Button size="large" disabled={busy} onClick={() => void onSave()}>
              임시 저장
            </Button>
            <Button
              size="large"
              theme="accent"
              variant="primary"
              disabled={busy}
              onClick={() => void onPublish()}
            >
              설문 게시
            </Button>
          </S.EditorButtons>
          {survey && (
            <div>
              <TextButton theme="negative" onClick={() => setDeleting(true)}>
                작성 중인 설문 삭제
              </TextButton>
            </div>
          )}
        </Stack>
      </A.FormGrid>
      {deleteDialog}
    </>
  );
}

/** 형식을 바꿔도 질문은 그대로 두고, 옵션은 단일·복수 선택 사이에서 이어 쓴다. */
function withType(question: Question, type: Question['type']): Question {
  const { id, title, required } = question;
  if (type === 'single' || type === 'multiple')
    return {
      id,
      title,
      required,
      type,
      options: hasOptions(question) ? question.options : ['', ''],
    };
  return {
    id,
    title,
    required,
    type,
    maxLength: type === 'short' ? 100 : 1000,
  };
}

function QuestionEditor({
  question,
  number,
  onChange,
  onDelete,
}: {
  question: Question;
  number: number;
  onChange: (question: Question) => void;
  /** 마지막 남은 문항은 지울 수 없다 */
  onDelete?: () => void;
}) {
  const name = `문항 ${number}`;
  return (
    <S.QuestionBox aria-label={name}>
      <S.EditorRow>
        <Input
          aria-label={`${name} 질문`}
          maxLength={100}
          placeholder="질문을 적어 주세요"
          value={question.title}
          onClear={() => onChange({ ...question, title: '' })}
          onChange={(event) =>
            onChange({ ...question, title: event.target.value })
          }
        />
        <ChipSelect
          aria-label={`${name} 형식`}
          value={question.type}
          onChange={(event) =>
            onChange(withType(question, event.target.value as Question['type']))
          }
        >
          {Object.entries(questionTypes).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </ChipSelect>
        {onDelete && (
          <IconButton
            theme="plain"
            size="medium"
            icon={iconDelete}
            label={`${name} 삭제`}
            onClick={onDelete}
          />
        )}
      </S.EditorRow>
      {hasOptions(question) ? (
        <OptionsEditor name={name} question={question} onChange={onChange} />
      ) : (
        <Input
          disabled
          aria-label={`${name} 답 미리보기`}
          placeholder={
            question.type === 'short'
              ? '응답자가 짧게 답변해요'
              : '응답자가 자유롭게 답변해요'
          }
        />
      )}
      <S.Between>
        응답 필수
        <Control
          type="toggle"
          label={`${name} 응답 필수`}
          checked={question.required}
          onChange={(required) => onChange({ ...question, required })}
        />
      </S.Between>
    </S.QuestionBox>
  );
}

/** 모바일의 문항 카드. 칸마다 제목이 있고 한 줄에 하나씩 놓인다. */
function MobileQuestionEditor({
  question,
  number,
  onChange,
  onDelete,
}: Parameters<typeof QuestionEditor>[0]) {
  const name = `문항 ${number}`;
  return (
    <S.Sheet aria-label={name}>
      <CardHead>
        <CardTitle>{name}</CardTitle>
        {onDelete && (
          <IconButton
            theme="plain"
            icon={iconDelete}
            label={`${name} 삭제`}
            onClick={onDelete}
          />
        )}
      </CardHead>
      <TextField
        label="질문"
        required
        maxLength={100}
        placeholder="질문을 적어 주세요"
        value={question.title}
        onChange={(event) =>
          onChange({ ...question, title: event.target.value })
        }
      />
      <Select
        label="질문 형식"
        value={question.type}
        onChange={(event) =>
          onChange(withType(question, event.target.value as Question['type']))
        }
      >
        {Object.entries(questionTypes).map(([type, label]) => (
          <option key={type} value={type}>
            {label}
          </option>
        ))}
      </Select>
      {hasOptions(question) && (
        <OptionsEditor
          mobile
          name={name}
          question={question}
          onChange={onChange}
        />
      )}
      <S.Between>
        응답 필수
        <Control
          type="toggle"
          label={`${name} 응답 필수`}
          checked={question.required}
          onChange={(required) => onChange({ ...question, required })}
        />
      </S.Between>
    </S.Sheet>
  );
}

function OptionsEditor({
  name,
  question,
  mobile = false,
  onChange,
}: {
  name: string;
  question: ChoiceQuestion;
  mobile?: boolean;
  onChange: (question: ChoiceQuestion) => void;
}) {
  const { options, maxSelections } = question;
  const setOptions = (next: string[]) =>
    onChange({
      ...question,
      options: next,
      // 옵션이 줄면 최대 선택 수도 넘지 않게 한다.
      ...(maxSelections && {
        maxSelections: Math.min(maxSelections, next.length),
      }),
    });
  const rows = (
    <>
      {options.map((option, index) => (
        <S.EditorRow key={index}>
          {!mobile && (
            <ControlMark
              type={question.type === 'single' ? 'radio' : 'checkfill'}
              checked={false}
            />
          )}
          <Input
            aria-label={`${name} 옵션 ${index + 1}`}
            maxLength={60}
            placeholder={`옵션 ${index + 1}`}
            value={option}
            onChange={(event) =>
              setOptions(options.with(index, event.target.value))
            }
          />
          {options.length > 2 && (
            <IconButton
              theme="plain"
              size="medium"
              icon={iconClose}
              label={`${name} 옵션 ${index + 1} 삭제`}
              onClick={() => setOptions(options.toSpliced(index, 1))}
            />
          )}
        </S.EditorRow>
      ))}
      <div>
        <Button
          size={mobile ? 'medium' : 'small'}
          fullWidth={mobile}
          leadingIcon={mobile ? undefined : iconAdd}
          disabled={options.length >= MAX_OPTIONS}
          onClick={() => setOptions([...options, ''])}
        >
          옵션 추가
        </Button>
      </div>
    </>
  );
  return (
    <>
      {mobile ? (
        <FieldGroup label="옵션">
          {() => <Stack $gap={200}>{rows}</Stack>}
        </FieldGroup>
      ) : (
        rows
      )}
      {question.type === 'multiple' && (
        <Select
          label="최대 선택 수"
          value={maxSelections ?? ''}
          onChange={(event) =>
            onChange({
              ...question,
              maxSelections: Number(event.target.value) || undefined,
            })
          }
        >
          <option value="">제한 없음</option>
          {options.map((_, index) => (
            <option key={index} value={index + 1}>
              {index + 1}개
            </option>
          ))}
        </Select>
      )}
    </>
  );
}
