import { useId, type ReactNode } from 'react';
import styled, { css } from 'styled-components';
import {
  DateTimeInput,
  Dropdown,
  Input,
  TextArea as KitTextArea,
  type DateTimeInputProps,
  type DropdownProps,
  type InputProps,
  type TextAreaProps as KitTextAreaProps,
} from '../../dimi-ui-kit/index.ts';

/* ---------- Field: kit InputField의 제목·도움말 ---------- */

export const FieldRoot = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[200]};
  min-width: 0;
`;

/** Figma Field 제목: Callout/Strong, Primary */
export const FieldLabel = styled.label`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    color: ${t.colors.core.glyph.primary};
  `}
`;

export const FieldOptional = styled.span`
  ${({ theme: t }) => css`
    margin-left: ${t.spacing[100]};
    color: ${t.colors.core.glyph.secondary};
    font-weight: ${t.font.weight.weak};
  `}
`;

export const FieldFoot = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    justify-content: space-between;
    gap: ${t.spacing[300]};
    min-height: ${t.font.lineHeight.footnote};
    ${t.text.footnoteRegular}

    &:empty {
      display: none;
    }
  `}
`;

/** kit InputField 도움말: Footnote/Regular, Secondary */
export const FieldHint = styled.span`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    color: ${t.colors.core.glyph.secondary};
  `}
`;

export const FieldError = styled.span`
  color: ${({ theme }) => theme.colors.core.onTranslucent.negative};
`;

/** Label, hint and error around a DIMI UI KIT input (the kit's InputField pattern, plus 선택). */
interface FieldFrameProps {
  label: ReactNode;
  optional?: boolean;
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
  const parts = [error ? ids.errorId : null, hint ? ids.hintId : null];
  return parts.filter(Boolean).join(' ') || undefined;
}

function FieldFrame({
  ids,
  label,
  optional,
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
        {optional && <FieldOptional>선택</FieldOptional>}
      </FieldLabel>
      {children}
      <FieldFoot>
        {error ? (
          <FieldError id={ids.errorId}>{error}</FieldError>
        ) : (
          hint && <FieldHint id={ids.hintId}>{hint}</FieldHint>
        )}
      </FieldFoot>
    </FieldRoot>
  );
}

export interface TextFieldProps
  extends FieldFrameProps, Omit<InputProps, 'error'> {}

export function TextField({
  label,
  optional,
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
      optional={optional}
      hint={hint}
      error={error}
    >
      <Input
        id={ids.id}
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
  optional,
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
      optional={optional}
      hint={hint}
      error={error}
    >
      <KitTextArea
        id={ids.id}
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
  optional,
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
      optional={optional}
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
  optional,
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
      optional={optional}
      hint={hint}
      error={error}
    >
      <Dropdown
        id={ids.id}
        error={Boolean(error)}
        aria-describedby={describedBy(ids, { hint, error })}
        {...rest}
      />
    </FieldFrame>
  );
}
