import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import styled, { css, type DefaultTheme } from 'styled-components';
import { Button, ButtonRoot, type ButtonProps } from './Button';
import { Control } from './Control';
import { Icon, type KitIcon } from './Icon';
import { IconSize } from './IconSize';
import { Input, type InputProps } from './Input';
import {
  Option,
  OptionRoot,
  PickCardSub,
  Segment,
  pickCardStyles,
  pickedCardStyles,
} from './Misc';
import { SkeletonBar } from './Skeleton';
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
  /* Equal widths, and wide enough for the longest label where the control hugs. */
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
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
  subLabel?: ReactNode;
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
          subLabel={item.subLabel}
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
  subLabel?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** DIMI UI KIT "ChoiceItem": a Radio or Checkbox with its label in a card. */
export function ChoiceItem({
  type = 'radio',
  selected,
  onChange,
  disabled = false,
  subLabel,
  children,
  className,
}: ChoiceItemProps) {
  const labelId = useId();
  const subId = `${labelId}-sub`;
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
        aria-describedby={subLabel ? subId : undefined}
      />
      <span>
        <span id={labelId}>{children}</span>
        {subLabel && <PickCardSub id={subId}>{subLabel}</PickCardSub>}
      </span>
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
  color: ${({ theme }) => theme.colors.core.glyph.negative};
`;

const InputFieldSub = styled.p<{ $error?: boolean }>`
  ${({ theme: t, $error }) => css`
    ${t.text.footnoteRegular}
    margin: 0;
    padding: ${t.spacing[200]} ${t.spacing[100]} 0;
    color: ${$error ? t.colors.core.glyph.negative : t.colors.core.glyph.secondary};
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

/** DIMI UI KIT "InputField" (Type=TextInput): title, input and helper text. */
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

/** InputField with two inputs side by side (학년과 반). Drawn on the sign-up screen, not in the kit. */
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
  /** Left out only while `skeleton` is on. */
  title?: ReactNode;
  content?: ReactNode;
  /** Heading level for the title. */
  as?: 'h1' | 'h2' | 'h3';
  /** Gray bars in place of the text while it loads. */
  skeleton?: boolean;
}

/** [width, height, line height] of each bar: sub-title, title, two content lines. */
const pageHeaderBars = {
  large: [
    [80, 10, 18],
    [180, 20, 34],
    [300, 14, 28.8],
    [200, 14, 28.8],
  ],
  small: [
    [80, 10, 16],
    [180, 16, 28],
    [300, 14, 24],
    [200, 14, 24],
  ],
};

const PageHeaderLines = styled.span`
  display: block;
`;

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
  skeleton = false,
  ...rest
}: PageHeaderProps) {
  const large = size === 'large';
  if (skeleton) {
    const [subBar, titleBar, ...lines] = pageHeaderBars[size].map(
      ([width, height, line]) => (
        <SkeletonBar
          key={width}
          $width={width}
          $height={height}
          $line={line}
          aria-hidden
        />
      ),
    );
    return (
      <PageHeaderRoot aria-busy {...rest}>
        {subBar}
        {titleBar}
        <PageHeaderLines>{lines}</PageHeaderLines>
      </PageHeaderRoot>
    );
  }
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
  leadingIcon?: KitIcon;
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

const SectionHeaderTitle = styled.span`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[200]};
  min-width: 0;
  color: ${({ theme }) => theme.colors.core.glyph.primary};
`;

/** DIMI UI KIT "SectionHeader". */
export function SectionHeader({
  size = 'medium',
  leadingIcon,
  title,
  text,
  trailing,
  as: heading = 'h2',
  ...rest
}: SectionHeaderProps) {
  const medium = size === 'medium';
  const name = (
    <StyledText
      as={heading}
      $style={medium ? 'headlineStrong' : 'calloutRegular'}
      $tone={medium ? 'primary' : 'secondary'}
    >
      {title}
    </StyledText>
  );
  return (
    <SectionHeaderRoot {...rest}>
      {leadingIcon ? (
        <SectionHeaderTitle as="div">
          <Icon icon={leadingIcon} size={medium ? 20 : 16} />
          {name}
        </SectionHeaderTitle>
      ) : (
        name
      )}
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
  /** Left out only while `skeleton` is on. */
  title?: ReactNode;
  subTitle?: ReactNode;
  content?: ReactNode;
  selected?: boolean;
  /** With it the item is a button. */
  onClick?: () => void;
  /** Gray bars in place of the text while it loads. */
  skeleton?: boolean;
}

/** DIMI UI KIT "ValueItem". */
export function ValueItem({
  direction = 'row',
  title,
  subTitle,
  content,
  selected = false,
  onClick,
  skeleton = false,
  className,
  ...rest
}: ValueItemProps) {
  const row = direction === 'row';
  if (skeleton) {
    return (
      <ValueItemRoot
        className={className}
        $row={row}
        $selected={false}
        aria-busy
      >
        {row ? (
          <>
            <SkeletonBar $width={64} $height={12} $line={20} aria-hidden />
            <ValueItemTitle $style="bodyStrong" aria-hidden>
              <SkeletonBar $width={112} $height={14} $line={24} />
            </ValueItemTitle>
            <SkeletonBar $width={40} $height={12} $line={20} aria-hidden />
          </>
        ) : (
          <>
            <ValueItemHead aria-hidden>
              <SkeletonBar $width={128} $height={16} $line={28} />
              <SkeletonBar $width={56} $height={10} $line={18} />
            </ValueItemHead>
            <SkeletonBar $width={200} $height={12} $line={20} aria-hidden />
          </>
        )}
      </ValueItemRoot>
    );
  }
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

const ListItemTrailingText = styled(StyledText)`
  flex: none;
`;

const ListItemSlot = styled.span<{ $trailing?: boolean }>`
  display: inline-flex;
  flex: none;
  color: ${({ theme, $trailing }) =>
    $trailing ? theme.colors.core.glyph.secondary : 'inherit'};
`;

/** Placeholder for the Icon or Avatar of a loading item. */
const SkeletonLeading = styled.span<{ $size: number; $round: boolean }>`
  ${({ theme: t, $size, $round }) => css`
    flex: none;
    width: ${$size}px;
    height: ${$size}px;
    border-radius: ${$round ? t.radius.circle : t.radius.s};
    background: ${t.colors.components.translucent.secondary};
  `}
`;

/** [width, height, line height] of each bar. */
const listItemBars = {
  large: [
    [80, 12, 20],
    [144, 16, 28],
    [200, 14, 24],
  ],
  small: [
    [80, 10, 18],
    [144, 14, 24],
    [200, 12, 20],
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
  /** Short text on the right, before `trailing`. */
  trailingText?: ReactNode;
  trailing?: ReactNode;
  /** With it the item is a button. */
  onClick?: () => void;
  /** Gray bars while it loads. `'icon'` or `'avatar'` also holds that leading place. */
  skeleton?: boolean | 'icon' | 'avatar';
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
  trailingText,
  trailing,
  onClick,
  skeleton = false,
  className,
}: ListItemProps) {
  const large = size === 'large';
  if (skeleton) {
    return (
      <ListItemRoot className={className} $large={large} aria-busy>
        {skeleton !== true && (
          <SkeletonLeading
            aria-hidden
            $size={skeleton === 'avatar' ? 36 : large ? 24 : 20}
            $round={skeleton === 'avatar'}
          />
        )}
        <ListItemBody aria-hidden>
          {listItemBars[size].map(([width, height, line]) => (
            <SkeletonBar
              key={width}
              $width={width}
              $height={height}
              $line={line}
            />
          ))}
        </ListItemBody>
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
      {trailingText !== undefined && (
        <ListItemTrailingText $style="footnoteRegular" $tone="secondary">
          {trailingText}
        </ListItemTrailingText>
      )}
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
