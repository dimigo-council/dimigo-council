import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import styled, { css } from 'styled-components';
import { Badge } from './Badge';
import { textButtonStyles } from './Button';
import { Icon, IconSvg } from './Icon';
import { iconArrowForwardIos, iconCheck } from './icons.generated';
import { SkeletonBar } from './Skeleton';

/** Where a step or record stands. */
export type ProgressState = 'done' | 'current' | 'upcoming';

/* ---------- ProgressBar ---------- */

const ProgressTrack = styled.div<{ $height: number; $skeleton?: boolean }>`
  ${({ theme: t, $height, $skeleton }) => css`
    flex: 1;
    height: ${$height}px;
    overflow: hidden;
    border-radius: ${t.radius.circle};
    background: ${
      $skeleton
        ? t.colors.components.translucent.secondary
        : t.colors.components.translucent.primary
    };
  `}
`;

const ProgressActive = styled.div`
  ${({ theme: t }) => css`
    height: 100%;
    border-radius: ${t.radius.circle};
    background: ${t.colors.core.status.accent};
    transition: width 200ms ease-out;

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `}
`;

const ProgressRoot = styled.div<{ $row: boolean }>`
  ${({ theme: t, $row }) =>
    $row
      ? css`
          display: flex;
          align-items: center;
          gap: ${t.spacing[400]};
        `
      : css`
          display: grid;
          gap: ${t.spacing[200]};
        `}
`;

const ProgressHead = styled.div`
  display: flex;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[200]};
`;

const ProgressLabel = styled.span<{ $row: boolean }>`
  ${({ theme: t, $row }) =>
    $row
      ? css`
          ${t.text.calloutRegular}
          flex: none;
          width: 120px;
          color: ${t.colors.core.glyph.primary};
        `
      : css`
          ${t.text.footnoteRegular}
          color: ${t.colors.core.glyph.secondary};
        `}
`;

const ProgressValue = styled.span<{ $row: boolean }>`
  ${({ theme: t, $row }) => css`
    ${$row ? t.text.calloutStrong : t.text.footnoteStrong}
    flex: none;
    color: ${t.colors.core.glyph.primary};
    font-variant-numeric: tabular-nums;
    ${$row && 'min-width: 40px; text-align: right;'}
  `}
`;

const SkeletonValue = styled.span`
  display: flex;
  flex: none;
  justify-content: flex-end;
  width: 40px;
`;

export interface ProgressBarProps {
  value: number;
  max?: number;
  /** Row puts the label, bar and value on one line. Column puts the text above the bar. */
  direction?: 'row' | 'column';
  label?: ReactNode;
  /** Defaults to the percentage. Pass null to leave it out. */
  valueLabel?: ReactNode;
  /** Accessible name when `label` is not text or is left out. */
  'aria-label'?: string;
  /** Gray bars in place of the text and progress while it loads. */
  skeleton?: boolean;
  className?: string;
}

/** DIMI UI KIT "ProgressBar". */
export function ProgressBar({
  value,
  max = 100,
  direction = 'row',
  label,
  valueLabel,
  'aria-label': ariaLabel,
  skeleton = false,
  className,
}: ProgressBarProps) {
  const row = direction === 'row';
  if (skeleton) {
    const bar = <ProgressTrack $height={row ? 12 : 6} $skeleton />;
    return (
      <ProgressRoot $row={row} className={className} aria-busy>
        {row ? (
          <>
            <ProgressLabel $row aria-hidden>
              <SkeletonBar $width={72} $height={12} $line={20} />
            </ProgressLabel>
            {bar}
            <SkeletonValue aria-hidden>
              <SkeletonBar $width={32} $height={12} $line={20} />
            </SkeletonValue>
          </>
        ) : (
          <>
            <ProgressHead aria-hidden>
              <SkeletonBar $width={72} $height={10} $line={18} />
              <SkeletonBar $width={27} $height={10} $line={18} />
            </ProgressHead>
            {bar}
          </>
        )}
      </ProgressRoot>
    );
  }
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const text =
    valueLabel === undefined ? `${Math.round(percent)}%` : valueLabel;
  const track = (
    <ProgressTrack
      $height={row ? 12 : 6}
      role="progressbar"
      aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <ProgressActive style={{ width: `${percent}%` }} />
    </ProgressTrack>
  );
  const name = label && <ProgressLabel $row={row}>{label}</ProgressLabel>;
  const amount = text !== null && (
    <ProgressValue $row={row}>{text}</ProgressValue>
  );
  return (
    <ProgressRoot $row={row} className={className}>
      {row ? (
        <>
          {name}
          {track}
          {amount}
        </>
      ) : (
        <>
          {(name || amount) && (
            <ProgressHead>
              {name}
              {amount}
            </ProgressHead>
          )}
          {track}
        </>
      )}
    </ProgressRoot>
  );
}

/* ---------- Timeline ---------- */

const TimelineRoot = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
`;

const TimelineContent = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    flex: 1;
    justify-items: start;
    gap: ${t.spacing[150]};
    min-width: 0;
    padding-bottom: ${t.spacing[600]};
  `}
`;

const TimelineRail = styled.span<{ $state: ProgressState }>`
  ${({ theme: t, $state }) => css`
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    width: 16px;
    padding-top: ${t.spacing[100]};

    &::before {
      content: '';
      flex: none;
      box-sizing: border-box;
      width: 12px;
      height: 12px;
      border-radius: ${t.radius.circle};
      background: ${
        {
          done: t.colors.core.status.accent,
          current: t.colors.background.primary,
          upcoming: t.colors.components.translucent.primary,
        }[$state]
      };
      ${
        $state === 'current' &&
        `box-shadow: inset 0 0 0 3px ${t.colors.core.status.accent};`
      }
    }
    &::after {
      content: '';
      flex: 1;
      width: 2px;
      background: ${
        $state === 'done'
          ? t.colors.core.status.accent
          : t.colors.components.translucent.primary
      };
    }
  `}
`;

const TimelineRow = styled.li`
  display: flex;
  gap: ${({ theme }) => theme.spacing[500]};

  &:last-child {
    ${TimelineContent} {
      padding-bottom: 0;
    }
    ${TimelineRail}::after {
      display: none;
    }
  }
`;

const TimelineHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[200]};
`;

const TimelineDate = styled.span<{ $state: ProgressState }>`
  ${({ theme: t, $state }) => css`
    ${t.text.footnoteStrong}
    color: ${
      $state === 'current'
        ? t.colors.core.glyph.accent
        : t.colors.core.glyph.secondary
    };
    font-variant-numeric: tabular-nums;
  `}
`;

const TimelineTitle = styled.h3<{ $state: ProgressState }>`
  ${({ theme: t, $state }) => css`
    ${t.text.bodyStrong}
    margin: 0;
    color: ${
      $state === 'upcoming'
        ? t.colors.core.glyph.secondary
        : t.colors.core.glyph.primary
    };
  `}
`;

const TimelineText = styled.p`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    margin: 0;
    color: ${t.colors.core.glyph.secondary};
    white-space: pre-wrap;
  `}
`;

/** 줄 높이만큼 늘어나지 않게 위에 붙인다. */
const TimelineAction = styled.div`
  flex: none;
  align-self: flex-start;
`;

export interface TimelineItem {
  id: string;
  state?: ProgressState;
  date?: ReactNode;
  badge?: ReactNode;
  title: ReactNode;
  content?: ReactNode;
  /** Last line of the record (buttons, links). */
  footer?: ReactNode;
  /** Button on the right of the record. */
  action?: ReactNode;
}

/** DIMI UI KIT "Timeline": records joined by a line, oldest first. */
export function Timeline({
  items,
  headingLevel = 3,
  ...rest
}: {
  items: TimelineItem[];
  headingLevel?: 2 | 3 | 4;
} & HTMLAttributes<HTMLOListElement>) {
  return (
    <TimelineRoot {...rest}>
      {items.map(
        ({
          id,
          state = 'done',
          date,
          badge,
          title,
          content,
          footer,
          action,
        }) => (
          <TimelineRow
            key={id}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <TimelineRail $state={state} aria-hidden />
            <TimelineContent>
              {(date || badge) && (
                <TimelineHead>
                  {date && <TimelineDate $state={state}>{date}</TimelineDate>}
                  {badge && (
                    <Badge
                      size="small"
                      theme={state === 'current' ? 'accent' : 'grayscale'}
                    >
                      {badge}
                    </Badge>
                  )}
                </TimelineHead>
              )}
              <TimelineTitle as={`h${headingLevel}`} $state={state}>
                {title}
              </TimelineTitle>
              {content && <TimelineText>{content}</TimelineText>}
              {footer}
            </TimelineContent>
            {action && <TimelineAction>{action}</TimelineAction>}
          </TimelineRow>
        ),
      )}
    </TimelineRoot>
  );
}

/* ---------- Stepper ---------- */

const StepperRoot = styled.ol`
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const StepRoot = styled.li`
  display: grid;
  align-content: start;
  text-align: center;
`;

const StepTrack = styled.span`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    margin-bottom: ${t.spacing[200]};
  `}
`;

const StepLine = styled.i<{ $on: boolean; $hidden: boolean }>`
  ${({ theme: t, $on, $hidden }) => css`
    flex: 1;
    height: 2px;
    background: ${
      $on
        ? t.colors.core.status.accent
        : t.colors.components.translucent.primary
    };
    ${$hidden && 'visibility: hidden;'}
  `}
`;

const StepMarker = styled.span<{ $state: ProgressState }>`
  ${({ theme: t, $state }) => css`
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: ${t.radius.s};
    color: ${t.colors.core.onColor.primary};
    background: ${
      {
        done: t.colors.core.status.accent,
        current: t.colors.background.primary,
        upcoming: t.colors.components.translucent.primary,
      }[$state]
    };
    ${
      $state === 'current' &&
      css`
        box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};

        &::before {
          content: '';
          width: 8px;
          height: 8px;
          border-radius: ${t.radius.circle};
          background: ${t.colors.core.status.accent};
        }
      `
    }
  `}
`;

const StepLabel = styled.span<{ $state: ProgressState }>`
  ${({ theme: t, $state }) =>
    $state === 'upcoming'
      ? css`
          ${t.text.footnoteRegular}
          color: ${t.colors.core.glyph.secondary};
        `
      : css`
          ${t.text.footnoteStrong}
          color: ${t.colors.core.glyph.primary};
        `}
`;

const StepDate = styled.span`
  ${({ theme: t }) => css`
    ${t.text.captionRegular}
    color: ${t.colors.core.glyph.secondary};
  `}
`;

const StepStatus = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const stateNames: Record<ProgressState, string> = {
  done: '완료',
  current: '진행 중',
  upcoming: '예정',
};

export interface StepperItem {
  label: string;
  state: ProgressState;
  date?: ReactNode;
}

/** DIMI UI KIT "Stepper": the stages of a process, side by side. */
export function Stepper({
  items,
  'aria-label': ariaLabel,
  className,
}: {
  items: StepperItem[];
  'aria-label': string;
  className?: string;
}) {
  const reached = (index: number) =>
    index < items.length && items[index].state !== 'upcoming';
  return (
    <StepperRoot aria-label={ariaLabel} className={className}>
      {items.map((item, index) => (
        <StepRoot
          key={item.label}
          aria-current={item.state === 'current' ? 'step' : undefined}
        >
          <StepTrack aria-hidden>
            <StepLine $on={reached(index)} $hidden={index === 0} />
            <StepMarker $state={item.state}>
              {item.state === 'done' && <Icon icon={iconCheck} size={16} />}
            </StepMarker>
            <StepLine
              $on={reached(index + 1)}
              $hidden={index === items.length - 1}
            />
          </StepTrack>
          <StepLabel $state={item.state}>
            {item.label}
            <StepStatus>, {stateNames[item.state]}</StepStatus>
          </StepLabel>
          {item.date && <StepDate>{item.date}</StepDate>}
        </StepRoot>
      ))}
    </StepperRoot>
  );
}

/* ---------- Breadcrumb ---------- */

const BreadcrumbRoot = styled.nav`
  ${({ theme: t }) => css`
    > ol {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: ${t.spacing[150]};
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: inline-flex;
      align-items: center;
      gap: ${t.spacing[150]};
      min-width: 0;
    }
    ${IconSvg} {
      color: ${t.colors.core.glyph.tertiary};
    }
  `}
`;

const BreadcrumbLink = styled.a`
  ${({ theme: t }) => textButtonStyles(t, { size: 'small' })}
  /* 긴 이름은 화면 밖으로 나가지 않고 줄을 바꾼다. */
  min-width: 0;
  white-space: normal;
`;

const BreadcrumbCurrent = styled.span`
  ${({ theme: t }) => css`
    ${t.text.footnoteStrong}
    color: ${t.colors.core.glyph.primary};
  `}
`;

export interface BreadcrumbItem {
  label: string;
  /** Leave it out for the current page. */
  href?: string;
}

/** DIMI UI KIT "Breadcrumb". `linkAs` swaps the <a>, such as for a router link taking `to`. */
export function Breadcrumb({
  items,
  linkAs,
  className,
}: {
  items: BreadcrumbItem[];
  linkAs?: ElementType;
  className?: string;
}) {
  return (
    <BreadcrumbRoot aria-label="경로" className={className}>
      <ol>
        {items.map(({ label, href }, index) => (
          <li key={label}>
            {index > 0 && <Icon icon={iconArrowForwardIos} size={12} />}
            {href === undefined ? (
              <BreadcrumbCurrent aria-current="page">{label}</BreadcrumbCurrent>
            ) : linkAs ? (
              <BreadcrumbLink as={linkAs} {...{ to: href }}>
                {label}
              </BreadcrumbLink>
            ) : (
              <BreadcrumbLink href={href}>{label}</BreadcrumbLink>
            )}
          </li>
        ))}
      </ol>
    </BreadcrumbRoot>
  );
}
