import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import styled, { css, type DefaultTheme } from 'styled-components';
import { Button, ButtonRoot, type ButtonProps } from './Button';
import { Control } from './Control';
import type { KitIcon } from './Icon';
import { IconSize } from './IconSize';
import { Input, type InputProps } from './Input';
import {
  Option,
  OptionRoot,
  Segment,
  SegmentRoot,
  pickCardStyles,
  pickedCardStyles,
} from './Misc';
import { interactive, resetButton } from './styles';
import type { KitTextStyle } from './theme';

/** Text in one kit style and one glyph color. */
const StyledText = styled.span<{
  $style: KitTextStyle;
  $tone?: 'primary' | 'secondary';
}>`
  ${({ theme: t, $style, $tone = 'primary' }) => css`
    ${t.text[$style]}
    margin: 0;
    color: ${t.colors.core.glyph[$tone]};
  `}
`;

/* ---------- SegmentedControl ---------- */

export interface SegmentItem<T extends string> {
  value: T;
  label: ReactNode;
  icon?: KitIcon;
}

export interface SegmentedControlProps<T extends string> {
  items: SegmentItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  className?: string;
}

/** The track that holds Segments. */
export const segmentedTrackStyles = (t: DefaultTheme) => css`
  display: flex;
  gap: ${t.spacing[100]};
  padding: ${t.spacing[100]};
  border-radius: ${t.radius.m};
  background: ${t.colors.components.translucent.secondary};
`;

const SegmentedControlRoot = styled.div`
  ${({ theme: t }) => segmentedTrackStyles(t)}

  > ${SegmentRoot} {
    flex: 1 1 0;
    min-width: 0;
  }
`;

/** DIMI UI KIT "SegmentedControl". */
export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
}: SegmentedControlProps<T>) {
  return (
    <SegmentedControlRoot
      role="tablist"
      aria-label={label}
      className={className}
    >
      {items.map((item) => (
        <Segment
          key={item.value}
          selected={item.value === value}
          leadingIcon={item.icon}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </Segment>
      ))}
    </SegmentedControlRoot>
  );
}

/* ---------- OptionPicker ---------- */

export interface OptionPickerItem<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

export interface OptionPickerProps<T extends string> {
  items: OptionPickerItem<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Grid puts up to four options in two columns and more in three. */
  layout?: 'row' | 'column' | 'grid';
  label?: string;
  className?: string;
}

const OptionPickerRoot = styled.div<{ $columns: number }>`
  display: grid;
  grid-template-columns: repeat(${({ $columns }) => $columns}, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[200]};

  > ${OptionRoot} {
    min-width: 0;
  }
`;

/** DIMI UI KIT "OptionPicker". */
export function OptionPicker<T extends string>({
  items,
  value,
  onChange,
  layout = 'row',
  label,
  className,
}: OptionPickerProps<T>) {
  const columns = {
    row: items.length,
    column: 1,
    grid: items.length > 4 ? 3 : 2,
  }[layout];
  return (
    <OptionPickerRoot
      className={className}
      $columns={columns}
      role="radiogroup"
      aria-label={label}
    >
      {items.map((item) => (
        <Option
          key={item.value}
          selected={item.value === value}
          disabled={item.disabled}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </Option>
      ))}
    </OptionPickerRoot>
  );
}

/* ---------- ChoiceItem ---------- */

const ChoiceItemRoot = styled.label<{ $selected: boolean; $disabled: boolean }>`
  ${({ theme: t, $selected, $disabled }) => css`
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    cursor: pointer;
    ${pickCardStyles(t)}
    ${$selected && pickedCardStyles(t)}
    ${$disabled && `opacity: ${t.disabledOpacity}; cursor: not-allowed;`}
  `}
`;

export interface ChoiceItemProps {
  /** Radio picks one of a group, checkbox any number. */
  type?: 'radio' | 'checkbox';
  selected: boolean;
  onChange: (selected: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

/** DIMI UI KIT "ChoiceItem": a Radio or Checkbox with its label in a card. */
export function ChoiceItem({
  type = 'radio',
  selected,
  onChange,
  disabled = false,
  children,
  className,
}: ChoiceItemProps) {
  const labelId = useId();
  return (
    <ChoiceItemRoot
      className={className}
      $selected={selected}
      $disabled={disabled}
    >
      <Control
        type={type === 'radio' ? 'radio' : 'checkfill'}
        checked={selected}
        onChange={onChange}
        // The card fades as a whole, so the control must not fade again.
        aria-disabled={disabled || undefined}
        onClick={(event) => disabled && event.preventDefault()}
        aria-labelledby={labelId}
      />
      <span id={labelId}>{children}</span>
    </ChoiceItemRoot>
  );
}

/* ---------- InputField ---------- */

export interface InputFieldProps extends Omit<InputProps, 'title'> {
  title?: ReactNode;
  /** Marks the title with a red asterisk. The input itself takes `required`. */
  required?: boolean;
  /** Helper text under the input. Shown in Negative when `error` is set. */
  subLabel?: ReactNode;
}

const InputFieldGroup = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    padding: ${t.spacing[200]} ${t.spacing[400]};
  `}
`;

const InputFieldTitle = styled.label`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    display: flex;
    gap: ${t.spacing[100]};
    padding: 0 ${t.spacing[100]} ${t.spacing[200]};
    color: ${t.colors.core.glyph.primary};
  `}
`;

/** The red asterisk after a required field's title. */
export const RequiredMark = styled.span.attrs({
  'aria-hidden': true,
  children: '*',
})`
  color: ${({ theme }) => theme.colors.core.onTranslucent.negative};
`;

const InputFieldSub = styled.p<{ $error?: boolean }>`
  ${({ theme: t, $error }) => css`
    ${t.text.footnoteRegular}
    margin: 0;
    padding: ${t.spacing[200]} ${t.spacing[100]} 0;
    color: ${$error ? t.colors.core.onTranslucent.negative : t.colors.core.glyph.secondary};
  `}
`;

const InputFieldRow = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[200]};

  > * {
    flex: 1 1 0;
    min-width: 0;
  }
`;

/** DIMI UI KIT "InputField" (Type=Single): title, input and helper text. */
export function InputField({
  title,
  subLabel,
  required,
  error,
  id,
  className,
  ...rest
}: InputFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const helpId = subLabel ? `${inputId}-help` : undefined;
  return (
    <InputFieldGroup className={className}>
      {title && (
        <InputFieldTitle htmlFor={inputId}>
          {title}
          {required && <RequiredMark />}
        </InputFieldTitle>
      )}
      <Input
        id={inputId}
        required={required}
        error={error}
        aria-describedby={helpId}
        {...rest}
      />
      {subLabel && (
        <InputFieldSub id={helpId} $error={error}>
          {subLabel}
        </InputFieldSub>
      )}
    </InputFieldGroup>
  );
}

export interface InputFieldDoubleProps {
  title?: ReactNode;
  subLabel?: ReactNode;
  first: InputProps & { 'aria-label': string };
  second: InputProps & { 'aria-label': string };
  className?: string;
}

/** DIMI UI KIT "InputField" (Type=Double): two inputs side by side. */
export function InputFieldDouble({
  title,
  subLabel,
  first,
  second,
  className,
}: InputFieldDoubleProps) {
  return (
    <InputFieldGroup className={className} role="group">
      {title && <InputFieldTitle as="span">{title}</InputFieldTitle>}
      <InputFieldRow>
        <Input {...first} />
        <Input {...second} />
      </InputFieldRow>
      {subLabel && <InputFieldSub as="span">{subLabel}</InputFieldSub>}
    </InputFieldGroup>
  );
}

/* ---------- PageHeader ---------- */

export interface PageHeaderProps extends Omit<
  HTMLAttributes<HTMLElement>,
  'title' | 'content'
> {
  size?: 'large' | 'small';
  subTitle?: ReactNode;
  title: ReactNode;
  content?: ReactNode;
  /** Heading level for the title. */
  as?: 'h1' | 'h2' | 'h3';
}

const PageHeaderRoot = styled.header`
  display: grid;
  gap: ${({ theme }) => theme.spacing[100]};
  min-width: 0;
`;

/** DIMI UI KIT "PageHeader". */
export function PageHeader({
  size = 'large',
  subTitle,
  title,
  content,
  as: heading = 'h1',
  ...rest
}: PageHeaderProps) {
  const large = size === 'large';
  return (
    <PageHeaderRoot {...rest}>
      {subTitle && (
        <StyledText
          $style={large ? 'footnoteRegular' : 'captionRegular'}
          $tone="secondary"
        >
          {subTitle}
        </StyledText>
      )}
      <StyledText
        as={heading}
        $style={large ? 'titleStrong' : 'headlineStrong'}
      >
        {title}
      </StyledText>
      {content && (
        <StyledText
          as="p"
          $style={large ? 'paragraphLarge' : 'paragraphSmall'}
          $tone="secondary"
        >
          {content}
        </StyledText>
      )}
    </PageHeaderRoot>
  );
}

/* ---------- SectionHeader ---------- */

export interface SectionHeaderProps extends Omit<
  HTMLAttributes<HTMLElement>,
  'title'
> {
  size?: 'medium' | 'small';
  title: ReactNode;
  /** Short text on the right. */
  text?: ReactNode;
  /** Any element on the right, such as a TextButton. */
  trailing?: ReactNode;
  as?: 'h2' | 'h3' | 'h4';
}

const SectionHeaderRoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[300]};
  min-height: 24px;
`;

/** DIMI UI KIT "SectionHeader". */
export function SectionHeader({
  size = 'medium',
  title,
  text,
  trailing,
  as: heading = 'h2',
  ...rest
}: SectionHeaderProps) {
  const medium = size === 'medium';
  return (
    <SectionHeaderRoot {...rest}>
      <StyledText
        as={heading}
        $style={medium ? 'headlineStrong' : 'calloutRegular'}
        $tone={medium ? 'primary' : 'secondary'}
      >
        {title}
      </StyledText>
      {text !== undefined && (
        <StyledText
          $style={medium ? 'calloutRegular' : 'footnoteRegular'}
          $tone="secondary"
        >
          {text}
        </StyledText>
      )}
      {trailing}
    </SectionHeaderRoot>
  );
}

/* ---------- ValueItem ---------- */

const ValueItemRoot = styled.div<{ $row: boolean; $selected: boolean }>`
  ${({ theme: t, $row, $selected }) => css`
    ${resetButton}
    ${$row ? 'display: flex; align-items: center;' : 'display: grid;'}
    gap: ${$row ? t.spacing[300] : t.spacing[150]};
    box-sizing: border-box;
    width: 100%;
    padding: ${t.spacing[400]};
    border-radius: ${t.radius.m};
    background: ${t.colors.components.fill.primary};
    box-shadow: inset 0 0 0 1px ${t.colors.core.outline};
    text-align: left;
    ${$selected && `box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};`}

    &:disabled {
      opacity: ${t.disabledOpacity};
    }
  `}
`;

const ValueItemButton = styled(ValueItemRoot)`
  ${({ theme: t }) => interactive(t)}
`;

const ValueItemHead = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[300]};
`;

const ValueItemTitle = styled(StyledText)`
  flex: 1;
  min-width: 0;
`;

export interface ValueItemProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'title' | 'content' | 'onClick'
> {
  /** Row: sub-title, title and value on one line. Column: a title row over the content. */
  direction?: 'row' | 'column';
  title: ReactNode;
  subTitle?: ReactNode;
  content?: ReactNode;
  selected?: boolean;
  /** With it the item is a button. */
  onClick?: () => void;
}

/** DIMI UI KIT "ValueItem". */
export function ValueItem({
  direction = 'row',
  title,
  subTitle,
  content,
  selected = false,
  onClick,
  className,
  ...rest
}: ValueItemProps) {
  const row = direction === 'row';
  const sub = subTitle && (
    <StyledText
      $style={row ? 'calloutRegular' : 'footnoteRegular'}
      $tone="secondary"
    >
      {subTitle}
    </StyledText>
  );
  const name = (
    <ValueItemTitle $style={row ? 'bodyStrong' : 'headlineStrong'}>
      {title}
    </ValueItemTitle>
  );
  const body = (
    <>
      {row ? (
        <>
          {sub}
          {name}
        </>
      ) : (
        <ValueItemHead>
          {name}
          {sub}
        </ValueItemHead>
      )}
      {content && (
        <StyledText $style="calloutRegular" $tone="secondary">
          {content}
        </StyledText>
      )}
    </>
  );
  return onClick ? (
    <ValueItemButton
      as="button"
      type="button"
      className={className}
      aria-pressed={selected}
      onClick={onClick}
      $row={row}
      $selected={selected}
      {...rest}
    >
      {body}
    </ValueItemButton>
  ) : (
    <ValueItemRoot className={className} $row={row} $selected={selected}>
      {body}
    </ValueItemRoot>
  );
}

/* ---------- ListItem ---------- */

const ListItemRoot = styled.div<{ $large: boolean }>`
  ${({ theme: t, $large }) => css`
    ${resetButton}
    display: flex;
    align-items: center;
    gap: ${$large ? t.spacing[400] : t.spacing[300]};
    box-sizing: border-box;
    width: 100%;
    padding: ${$large ? t.spacing[400] : `${t.spacing[300]} ${t.spacing[400]}`};
    color: ${t.colors.core.glyph.primary};
    text-align: left;
  `}
`;

const ListItemButton = styled(ListItemRoot)`
  ${({ theme: t }) => interactive(t)}
`;

const ListItemBody = styled.span`
  display: grid;
  flex: 1;
  gap: ${({ theme }) => theme.spacing[50]};
  min-width: 0;
`;

const ListItemTitleRow = styled.span`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[200]};
`;

const ListItemSlot = styled.span<{ $trailing?: boolean }>`
  display: inline-flex;
  flex: none;
  color: ${({ theme, $trailing }) =>
    $trailing ? theme.colors.core.glyph.secondary : 'inherit'};
`;

/** One gray bar of a loading placeholder. */
export const SkeletonBar = styled.span<{ $width: number; $height: number }>`
  display: block;
  width: ${({ $width }) => $width}px;
  max-width: 100%;
  height: ${({ $height }) => $height}px;
  border-radius: ${({ theme }) => theme.radius.xs};
  background: ${({ theme }) => theme.colors.components.translucent.secondary};
`;

const ListItemSkeleton = styled(ListItemBody)`
  gap: ${({ theme }) => theme.spacing[200]};
`;

const skeletonBars = {
  large: [
    [80, 12],
    [144, 16],
    [200, 14],
  ],
  small: [
    [80, 10],
    [144, 14],
    [200, 12],
  ],
};

export interface ListItemProps {
  size?: 'large' | 'small';
  title?: ReactNode;
  subTitle?: ReactNode;
  content?: ReactNode;
  /** Badge next to the title: Large in a large item, Small in a small one. */
  badge?: ReactNode;
  /** An Icon or an Avatar. */
  leading?: ReactNode;
  trailing?: ReactNode;
  /** With it the item is a button. */
  onClick?: () => void;
  /** Gray bars in place of the text while it loads. */
  skeleton?: boolean;
  className?: string;
}

/** DIMI UI KIT "ListItem". */
export function ListItem({
  size = 'large',
  title,
  subTitle,
  content,
  badge,
  leading,
  trailing,
  onClick,
  skeleton = false,
  className,
}: ListItemProps) {
  const large = size === 'large';
  if (skeleton) {
    return (
      <ListItemRoot className={className} $large={large} aria-busy>
        <ListItemSkeleton aria-hidden>
          {skeletonBars[size].map(([width, height]) => (
            <SkeletonBar key={width} $width={width} $height={height} />
          ))}
        </ListItemSkeleton>
      </ListItemRoot>
    );
  }
  const inner = (
    <IconSize value={large ? 24 : 20}>
      {leading && <ListItemSlot>{leading}</ListItemSlot>}
      <ListItemBody>
        {subTitle && (
          <StyledText
            $style={large ? 'calloutRegular' : 'footnoteRegular'}
            $tone="secondary"
          >
            {subTitle}
          </StyledText>
        )}
        <ListItemTitleRow>
          <StyledText $style={large ? 'headlineStrong' : 'bodyStrong'}>
            {title}
          </StyledText>
          {badge}
        </ListItemTitleRow>
        {content && (
          <StyledText
            $style={large ? 'bodyRegular' : 'calloutRegular'}
            $tone="secondary"
          >
            {content}
          </StyledText>
        )}
      </ListItemBody>
      {trailing && <ListItemSlot $trailing>{trailing}</ListItemSlot>}
    </IconSize>
  );
  return onClick ? (
    <ListItemButton
      as="button"
      type="button"
      className={className}
      $large={large}
      onClick={onClick}
    >
      {inner}
    </ListItemButton>
  ) : (
    <ListItemRoot className={className} $large={large}>
      {inner}
    </ListItemRoot>
  );
}

/* ---------- ButtonGroup ---------- */

const ButtonGroupRoot = styled.div`
  display: grid;
`;

const ButtonGroupButtons = styled.div<{ $row: boolean }>`
  display: flex;
  flex-direction: ${({ $row }) => ($row ? 'row' : 'column')};
  gap: ${({ theme }) => theme.spacing[200]};

  > ${ButtonRoot} {
    ${({ $row }) => $row && 'flex: 1 1 0; min-width: 0;'}
  }
`;

const ButtonGroupSub = styled.span`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    padding: ${t.spacing[200]} ${t.spacing[100]} 0;
    color: ${t.colors.core.glyph.secondary};
  `}
`;

export interface ButtonGroupProps {
  /** Action: Large Accent buttons, the first one solid. Neutral: Medium gray buttons. */
  type?: 'action' | 'neutral';
  /** One to three buttons in order. The group sets their size, theme and variant. */
  buttons: Array<Omit<ButtonProps, 'size' | 'theme' | 'variant' | 'fullWidth'>>;
  direction?: 'row' | 'column';
  subLabel?: ReactNode;
  className?: string;
}

/** DIMI UI KIT "ButtonGroup". */
export function ButtonGroup({
  type = 'neutral',
  buttons,
  direction = 'row',
  subLabel,
  className,
}: ButtonGroupProps) {
  const action = type === 'action';
  return (
    <ButtonGroupRoot className={className}>
      <ButtonGroupButtons $row={direction === 'row'}>
        {buttons.map((button, index) => (
          <Button
            key={index}
            size={action ? 'large' : 'medium'}
            theme={action ? 'accent' : 'grayscale'}
            variant={action && index === 0 ? 'primary' : 'secondary'}
            fullWidth
            {...button}
          />
        ))}
      </ButtonGroupButtons>
      {subLabel && <ButtonGroupSub>{subLabel}</ButtonGroupSub>}
    </ButtonGroupRoot>
  );
}
