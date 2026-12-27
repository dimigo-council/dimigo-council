import { useId, type ReactNode } from 'react';
import styled, { css } from 'styled-components';
import {
  DateTimeInput,
  Dropdown,
  Input,
  RequiredMark,
  TextArea as KitTextArea,
  type DateTimeInputProps,
  type DropdownProps,
  type InputProps,
  type TextAreaProps as KitTextAreaProps,
} from '../../dimi-ui-kit/index.ts';

/* ---------- Field: kit InputField의 제목·도움말 ---------- */

export const FieldRoot = styled.div`
  display: grid;
  /* 선택 칸의 긴 항목이 칸을 밀어 늘리지 않게 한다. */
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: ${({ theme }) => theme.spacing[200]};
  min-width: 0;
`;

/** Figma Field 제목: Callout/Strong, 입력칸보다 4 안쪽 */
export const FieldLabel = styled.label`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    display: flex;
    gap: ${t.spacing[100]};
    padding-inline: ${t.spacing[100]};
    color: ${t.colors.core.glyph.primary};
  `}
`;

/** kit InputField 도움말: Footnote/Regular, Secondary */
export const FieldHint = styled.span<{ $error?: boolean }>`
  ${({ theme: t, $error }) => css`
    ${t.text.footnoteRegular}
    padding-inline: ${t.spacing[100]};
    color: ${$error ? t.colors.core.glyph.negative : t.colors.core.glyph.secondary};
  `}
`;

/** Label, hint and error around a DIMI UI KIT input (the kit's InputField pattern). */
interface FieldFrameProps {
  label: ReactNode;
  /** 제목 옆에 *를 붙인다 */
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
}

interface FieldIds {
  id: string;
  hintId: string;
  errorId: string;
}

function useFieldIds(id?: string): FieldIds {
  const generated = useId();
  const base = id ?? generated;
  return { id: base, hintId: `${base}-hint`, errorId: `${base}-error` };
}

function describedBy(
  ids: FieldIds,
  { hint, error }: Pick<FieldFrameProps, 'hint' | 'error'>,
) {
  if (error) return ids.errorId;
  return hint ? ids.hintId : undefined;
}

function FieldFrame({
  ids,
  label,
  required,
  hint,
  error,
  children,
}: FieldFrameProps & {
  ids: FieldIds;
  children: ReactNode;
}) {
  return (
    <FieldRoot>
      <FieldLabel htmlFor={ids.id}>
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      {children}
      {error ? (
        <FieldHint $error id={ids.errorId} role="alert">
          {error}
        </FieldHint>
      ) : (
        hint && <FieldHint id={ids.hintId}>{hint}</FieldHint>
      )}
    </FieldRoot>
  );
}

export interface TextFieldProps
  extends FieldFrameProps, Omit<InputProps, 'error'> {}

export function TextField({
  label,
  required,
  hint,
  error,
  id,
  ...rest
}: TextFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldFrame
      ids={ids}
      label={label}
      required={required}
      hint={hint}
      error={error}
    >
      <Input
        id={ids.id}
        required={required}
        error={Boolean(error)}
        aria-describedby={describedBy(ids, { hint, error })}
        {...rest}
      />
    </FieldFrame>
  );
}

export interface TextAreaProps
  extends FieldFrameProps, Omit<KitTextAreaProps, 'error'> {}

export function TextArea({
  label,
  required,
  hint,
  error,
  id,
  ...rest
}: TextAreaProps) {
  const ids = useFieldIds(id);
  return (
    <FieldFrame
      ids={ids}
      label={label}
      required={required}
      hint={hint}
      error={error}
    >
      <KitTextArea
        id={ids.id}
        required={required}
        error={Boolean(error)}
        aria-describedby={describedBy(ids, { hint, error })}
        {...rest}
      />
    </FieldFrame>
  );
}

export interface DateFieldProps
  extends FieldFrameProps, Omit<DateTimeInputProps, 'error'> {}

/** 날짜·시간 입력: kit DateTimeInput (달력을 펼쳐 고른다) */
export function DateField({
  label,
  required,
  hint,
  error,
  id,
  ...rest
}: DateFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldFrame
      ids={ids}
      label={label}
      required={required}
      hint={hint}
      error={error}
    >
      <DateTimeInput
        id={ids.id}
        error={Boolean(error)}
        aria-describedby={describedBy(ids, { hint, error })}
        {...rest}
      />
    </FieldFrame>
  );
}

export interface SelectProps
  extends FieldFrameProps, Omit<DropdownProps, 'error'> {}

export function Select({
  label,
  required,
  hint,
  error,
  id,
  ...rest
}: SelectProps) {
  const ids = useFieldIds(id);
  return (
    <FieldFrame
      ids={ids}
      label={label}
      required={required}
      hint={hint}
      error={error}
    >
      <Dropdown
        id={ids.id}
        required={required}
        error={Boolean(error)}
        aria-describedby={describedBy(ids, { hint, error })}
        {...rest}
      />
    </FieldFrame>
  );
}

/** 라디오·칩처럼 입력칸이 여럿인 묶음. children은 role이 있는 요소에 aria-labelledby로 id를 쓴다. */
export function FieldGroup({
  label,
  required,
  hint,
  children,
}: Omit<FieldFrameProps, 'error'> & {
  children: (labelId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <FieldRoot>
      <FieldLabel as="span" id={id}>
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      {children(id)}
      {hint && <FieldHint>{hint}</FieldHint>}
    </FieldRoot>
  );
}
