import { useId } from 'react';
import { Input, TextArea, TextButton } from '../../dimi-ui-kit/index.ts';
import { FieldHint, Note, OptionCard } from '../../components/ui/index.ts';
import {
  hasOptions,
  type AnswerValue,
  type ChoiceQuestion,
  type Question,
} from './api.ts';
import { useMobile } from '../../lib/useMobile.ts';
import * as S from './styles.ts';

/** 설문 참여의 문항 하나 */
export function QuestionCard({
  question,
  number,
  total,
  value,
  onChange,
  disabled,
  error,
}: {
  question: Question;
  /** 1부터 */
  number: number;
  total: number;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue) => void;
  disabled: boolean;
  error?: string;
}) {
  const isMobile = useMobile();
  const id = useId();
  const errorId = `${id}-error`;
  const aria = {
    'aria-labelledby': id,
    'aria-describedby': error ? errorId : undefined,
  };
  const text = {
    ...aria,
    disabled,
    error: Boolean(error),
    placeholder: disabled ? undefined : '답을 적어 주세요',
    value: typeof value === 'string' ? value : '',
  };
  const note = [
    question.type === 'multiple' &&
      (question.maxSelections
        ? `최대 ${question.maxSelections}개까지 고를 수 있어요.`
        : '여러 개를 고를 수 있어요.'),
    !question.required && '답하지 않아도 돼요.',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <S.Question
      {...(hasOptions(question) && {
        role: question.type === 'single' ? 'radiogroup' : 'group',
        ...aria,
      })}
    >
      <S.QuestionTitle>
        {isMobile && (
          <S.QuestionNumber>
            {number} / {total}
          </S.QuestionNumber>
        )}
        <h3 id={id}>
          {!isMobile && `${number} / ${total} · `}
          {question.title}
        </h3>
        {note && <Note>{note}</Note>}
      </S.QuestionTitle>
      {hasOptions(question) ? (
        <Options
          name={id}
          question={question}
          value={value}
          disabled={disabled}
          onChange={onChange}
        />
      ) : question.type === 'short' ? (
        <Input
          {...text}
          maxLength={question.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <TextArea
          {...text}
          showCount
          maxLength={question.maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {error && (
        <FieldHint $error id={errorId} role="alert">
          {error}
        </FieldHint>
      )}
    </S.Question>
  );
}

function Options({
  name,
  question,
  value,
  disabled,
  onChange,
}: {
  name: string;
  question: ChoiceQuestion;
  value: AnswerValue | undefined;
  disabled: boolean;
  onChange: (value: AnswerValue) => void;
}) {
  const single = question.type === 'single';
  const picked = Array.isArray(value) ? value : value ? [value] : [];
  const full =
    question.maxSelections !== undefined &&
    picked.length >= question.maxSelections;
  const options = question.options.map((option) => {
    const checked = picked.includes(option);
    return (
      <OptionCard
        key={option}
        type={single ? 'radio' : 'checkbox'}
        name={name}
        title={option}
        checked={checked}
        disabled={disabled || (!single && !checked && full)}
        onChange={() =>
          onChange(
            single
              ? option
              : checked
                ? picked.filter((item) => item !== option)
                : [...picked, option],
          )
        }
      />
    );
  });
  return (
    <>
      {options}
      {/* 라디오는 다시 눌러도 풀리지 않는다. */}
      {single && !question.required && !disabled && picked.length > 0 && (
        <TextButton
          style={{ justifySelf: 'start' }}
          onClick={() => onChange('')}
        >
          선택 취소
        </TextButton>
      )}
    </>
  );
}
