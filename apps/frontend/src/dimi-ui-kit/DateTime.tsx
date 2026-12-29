import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import styled, { css, type DefaultTheme } from 'styled-components';
import { IconButton } from './Button';
import { floatingPanelStyles } from './Dropdown';
import { Icon, IconSvg } from './Icon';
import {
  iconCalendarToday,
  iconKeyboardArrowDown,
  iconKeyboardArrowLeft,
  iconKeyboardArrowRight,
  iconKeyboardArrowUp,
  iconSchedule,
} from './icons.generated';
import { inputBoxStyles } from './Input';
import { interactive, resetButton } from './styles';

/*
 * Dates are calendar days written 'YYYY-MM-DD', times 'HH:MM' (24h).
 * Both are the values native date and time inputs use.
 * "Today" is always the day in Seoul (KST), whatever the device's time zone is.
 */

const pad = (n: number) => String(n).padStart(2, '0');

const toDay = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Today in Seoul. KST is UTC+9 all year. */
const todayInSeoul = () =>
  new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);

const toDate = (day: string) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

const addDays = (day: string, amount: number) => {
  const date = toDate(day);
  date.setDate(date.getDate() + amount);
  return toDay(date);
};

/** The same day some months away, or that month's last day. */
const addMonths = (day: string, amount: number) => {
  const date = toDate(day);
  const last = new Date(
    date.getFullYear(),
    date.getMonth() + amount + 1,
    0,
  ).getDate();
  return toDay(
    new Date(
      date.getFullYear(),
      date.getMonth() + amount,
      Math.min(date.getDate(), last),
    ),
  );
};

const monthOf = (day: string) => day.slice(0, 7);

const clamp = (day: string, min?: string, max?: string) =>
  min && day < min ? min : max && day > max ? max : day;

/** Text of a text-only button that fills its box. */
const cellStyles = (t: DefaultTheme) => css`
  ${resetButton}
  ${interactive(t)}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border-radius: ${t.radius.circle};
`;

const Panel = styled.div`
  ${({ theme: t }) => css`
    ${floatingPanelStyles(t)}
    display: grid;
    width: 312px;
    padding: ${t.spacing[400]};
  `}
`;

/* ---------- Calendar ---------- */

const CalendarRoot = styled(Panel)`
  gap: ${({ theme }) => theme.spacing[200]};
`;

const CalendarHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
`;

const CalendarTitle = styled.button`
  ${({ theme: t }) => css`
    ${resetButton}
    ${interactive(t, { inset: '-4px', radius: 's' })}
    ${t.text.bodyStrong}
    display: inline-flex;
    align-items: center;
    gap: ${t.spacing[100]};
    margin-left: ${t.spacing[200]};
    color: ${t.colors.core.glyph.primary};

    ${IconSvg} {
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

const CalendarSteps = styled.span`
  display: inline-flex;

  > button {
    margin: ${({ theme }) => theme.spacing[200]};
  }
`;

const DayGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[100]};
`;

const Week = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 40px);
`;

const Weekday = styled.span`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    color: ${t.colors.core.glyph.secondary};
    text-align: center;
  `}
`;

const DayCell = styled.div<{ $band: 'none' | 'start' | 'middle' | 'end' }>`
  ${({ theme: t, $band }) => {
    const color = t.colors.core.status.translucent.accent;
    const bands = {
      none: 'none',
      start: `linear-gradient(to right, transparent 50%, ${color} 50%)`,
      middle: `linear-gradient(${color}, ${color})`,
      end: `linear-gradient(to right, ${color} 50%, transparent 50%)`,
    };
    return css`
      height: 40px;
      background: ${bands[$band]};
    `;
  }}
`;

const DayButton = styled.button<{
  $selected: boolean;
  $today: boolean;
  $outside: boolean;
}>`
  ${({ theme: t, $selected, $today, $outside }) => css`
    ${cellStyles(t)}
    ${$outside ? t.text.calloutWeak : t.text.calloutRegular}
    width: 40px;
    height: 40px;
    color: ${$outside ? t.colors.core.glyph.secondary : t.colors.core.glyph.primary};
    font-variant-numeric: tabular-nums;
    ${$today && `box-shadow: inset 0 0 0 1px ${t.colors.core.status.accent};`}
    ${
      $selected &&
      css`
        background: ${t.colors.core.status.accent};
        color: ${t.colors.core.onColor.primary};
      `
    }
    ${
      $selected &&
      $outside &&
      css`
        /* A picked day of the month before or after: a tint over the range band. */
        background:
          linear-gradient(${t.colors.core.status.translucent.accent} 0 0),
          linear-gradient(${t.colors.core.status.translucent.accent} 0 0),
          ${t.colors.background.primary};
        color: ${t.colors.core.glyph.secondary};
      `
    }

    &:disabled {
      opacity: ${t.disabledOpacity};
    }
  `}
`;

const PeriodGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 88px);
  justify-content: space-between;
  row-gap: ${({ theme }) => theme.spacing[200]};
`;

const PeriodButton = styled.button<{ $selected: boolean }>`
  ${({ theme: t, $selected }) => css`
    ${cellStyles(t)}
    ${t.text.calloutRegular}
    height: 40px;
    color: ${t.colors.core.glyph.primary};
    ${
      $selected &&
      css`
        background: ${t.colors.core.status.accent};
        color: ${t.colors.core.onColor.primary};
      `
    }

    &:disabled {
      opacity: ${t.disabledOpacity};
    }
  `}
`;

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
/** Years on one page of the year view. */
const yearCount = 15;

export interface DateRange {
  start: string;
  /** Empty until the second day is picked. */
  end: string;
}

interface CalendarBaseProps {
  min?: string;
  max?: string;
  /** Moves focus to the selected day (or today) when the calendar appears. */
  autoFocus?: boolean;
  /** Shown under the days in the same panel, such as a time row. */
  children?: ReactNode;
  className?: string;
}

export type CalendarProps = CalendarBaseProps &
  (
    | {
        range?: false;
        /** 'YYYY-MM-DD', or '' for none. */
        value: string;
        onChange: (value: string) => void;
      }
    | {
        range: true;
        value: DateRange;
        onChange: (value: DateRange) => void;
      }
  );

/** DIMI UI KIT "Calendar". The title opens the month view, then the year view. */
export function Calendar(props: CalendarProps) {
  const { min, max, autoFocus = false, children, className } = props;
  const today = todayInSeoul();
  const start = props.range ? props.value.start : props.value;
  const end = props.range ? props.value.end : '';
  const [view, setView] = useState<'day' | 'month' | 'year'>('day');
  /** The day the keyboard is on. Its month is the one shown. */
  const [cursor, setCursor] = useState(() => clamp(start || today, min, max));
  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(autoFocus);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
  }, [cursor, view]);

  const year = Number(cursor.slice(0, 4));
  const month = Number(cursor.slice(5, 7));
  const firstYear =
    year - ((((year - 2022) % yearCount) + yearCount) % yearCount);
  const outOfRange = (from: string, to: string) =>
    Boolean((min && to < min) || (max && from > max));

  const pick = (day: string) => {
    setCursor(day);
    if (!props.range) {
      props.onChange(day);
    } else if (!start || end || day < start) {
      props.onChange({ start: day, end: '' });
    } else {
      props.onChange({ start, end: day });
    }
  };

  const go = (event: KeyboardEvent, next: string) => {
    event.preventDefault();
    const day = clamp(next, min, max);
    if (day === cursor) return;
    moveFocus.current = true;
    setCursor(day);
  };

  const onDayKeyDown = (event: KeyboardEvent) => {
    const weekday = toDate(cursor).getDay();
    const targets: Record<string, string> = {
      ArrowLeft: addDays(cursor, -1),
      ArrowRight: addDays(cursor, 1),
      ArrowUp: addDays(cursor, -7),
      ArrowDown: addDays(cursor, 7),
      Home: addDays(cursor, -weekday),
      End: addDays(cursor, 6 - weekday),
      PageUp: addMonths(cursor, event.shiftKey ? -12 : -1),
      PageDown: addMonths(cursor, event.shiftKey ? 12 : 1),
    };
    if (targets[event.key]) go(event, targets[event.key]);
  };

  const onPeriodKeyDown = (event: KeyboardEvent) => {
    const unit = view === 'year' ? 12 : 1;
    const targets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -3,
      ArrowDown: 3,
    };
    if (targets[event.key])
      go(event, addMonths(cursor, targets[event.key] * unit));
  };

  const openView = (next: typeof view, day = cursor) => {
    moveFocus.current = true;
    setCursor(clamp(day, min, max));
    setView(next);
  };

  const step = { day: 1, month: 12, year: 12 * yearCount }[view];
  const unitName = { day: '달', month: '해', year: '15년' }[view];
  const title = {
    day: `${year}년 ${month}월`,
    month: `${year}년`,
    year: `${firstYear}–${firstYear + yearCount - 1}년`,
  }[view];

  const first = `${monthOf(cursor)}-01`;
  const gridStart = addDays(first, -toDate(first).getDay());
  const lastDay = addDays(addMonths(first, 1), -1);
  const weekCount = Math.ceil(
    (toDate(first).getDay() + Number(lastDay.slice(8))) / 7,
  );

  const bandOf = (day: string) => {
    if (!start || !end || start === end) return 'none';
    if (day === start) return 'start';
    if (day === end) return 'end';
    return day > start && day < end ? 'middle' : 'none';
  };

  return (
    <CalendarRoot className={className} ref={grid}>
      <CalendarHeader>
        <CalendarTitle
          type="button"
          aria-live="polite"
          onClick={() =>
            openView(
              view === 'day' ? 'month' : view === 'month' ? 'year' : 'day',
            )
          }
        >
          {title}
          <Icon
            icon={view === 'day' ? iconKeyboardArrowDown : iconKeyboardArrowUp}
            size={24}
          />
        </CalendarTitle>
        <CalendarSteps>
          <IconButton
            theme="plain"
            icon={iconKeyboardArrowLeft}
            label={`이전 ${unitName}`}
            onClick={() => setCursor(addMonths(cursor, -step))}
          />
          <IconButton
            theme="plain"
            icon={iconKeyboardArrowRight}
            label={`다음 ${unitName}`}
            onClick={() => setCursor(addMonths(cursor, step))}
          />
        </CalendarSteps>
      </CalendarHeader>

      {view === 'day' && (
        <>
          <Week aria-hidden>
            {weekdays.map((name) => (
              <Weekday key={name}>{name}</Weekday>
            ))}
          </Week>
          <DayGrid role="grid" aria-label={title} onKeyDown={onDayKeyDown}>
            {Array.from({ length: weekCount }, (_, week) => (
              <Week key={week} role="row">
                {weekdays.map((name, weekday) => {
                  const day = addDays(gridStart, week * 7 + weekday);
                  const selected = day === start || day === end;
                  return (
                    <DayCell
                      key={day}
                      role="gridcell"
                      aria-selected={selected}
                      $band={bandOf(day)}
                    >
                      <DayButton
                        type="button"
                        tabIndex={day === cursor ? 0 : -1}
                        disabled={outOfRange(day, day)}
                        aria-current={day === today ? 'date' : undefined}
                        aria-label={`${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일 ${name}요일`}
                        onClick={() => pick(day)}
                        $selected={selected}
                        $today={day === today}
                        $outside={monthOf(day) !== monthOf(cursor)}
                      >
                        {Number(day.slice(8))}
                      </DayButton>
                    </DayCell>
                  );
                })}
              </Week>
            ))}
          </DayGrid>
        </>
      )}

      {view === 'month' && (
        <PeriodGrid role="group" aria-label={title} onKeyDown={onPeriodKeyDown}>
          {Array.from({ length: 12 }, (_, index) => {
            const from = `${cursor.slice(0, 4)}-${pad(index + 1)}-01`;
            const on = index + 1 === month;
            return (
              <PeriodButton
                key={index}
                type="button"
                tabIndex={on ? 0 : -1}
                aria-pressed={on}
                disabled={outOfRange(from, addDays(addMonths(from, 1), -1))}
                onClick={() =>
                  openView('day', addMonths(cursor, index + 1 - month))
                }
                $selected={on}
              >
                {index + 1}월
              </PeriodButton>
            );
          })}
        </PeriodGrid>
      )}

      {view === 'year' && (
        <PeriodGrid role="group" aria-label={title} onKeyDown={onPeriodKeyDown}>
          {Array.from({ length: yearCount }, (_, index) => {
            const item = firstYear + index;
            const on = item === year;
            return (
              <PeriodButton
                key={item}
                type="button"
                tabIndex={on ? 0 : -1}
                aria-pressed={on}
                disabled={outOfRange(`${item}-01-01`, `${item}-12-31`)}
                onClick={() =>
                  openView('month', addMonths(cursor, (item - year) * 12))
                }
                $selected={on}
              >
                {item}
              </PeriodButton>
            );
          })}
        </PeriodGrid>
      )}
      {view === 'day' && children}
    </CalendarRoot>
  );
}

/* ---------- TimePicker ---------- */

const TimeRoot = styled(Panel)`
  gap: ${({ theme }) => theme.spacing[400]};
`;

const TimeRow = styled.div`
  display: flex;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[200]};
`;

const TimeColon = styled.span`
  ${({ theme: t }) => css`
    ${t.text.displayRegular}
    color: ${t.colors.core.glyph.primary};
  `}
`;

const timeCellStyles = (t: DefaultTheme) => css`
  ${t.text.displayRegular}
  box-sizing: border-box;
  width: 88px;
  height: 64px;
  border: 0;
  border-radius: ${t.radius.m};
  background: ${t.colors.components.fill.primary};
  color: ${t.colors.core.glyph.primary};
  text-align: center;
  font-variant-numeric: tabular-nums;
`;

const timeCellActive = (t: DefaultTheme) => css`
  background: ${t.colors.core.status.translucent.accent};
  box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};
  color: ${t.colors.core.onTranslucent.accent};
`;

const TimeCell = styled.button<{ $active: boolean }>`
  ${({ theme: t, $active }) => css`
    ${resetButton}
    ${interactive(t)}
    ${timeCellStyles(t)}
    ${$active && timeCellActive(t)}
  `}
`;

const TimeField = styled.label`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    display: grid;
    gap: ${t.spacing[100]};
    color: ${t.colors.core.glyph.secondary};

    > input {
      ${timeCellStyles(t)}
      padding: 0;
      outline: none;

      &:focus {
        ${timeCellActive(t)}
      }
    }
  `}
`;

const PeriodToggle = styled.div<{ $inline?: boolean }>`
  ${({ theme: t, $inline }) => css`
    display: grid;
    ${
      $inline
        ? 'grid-auto-flow: column; grid-auto-columns: 1fr; width: 88px; height: 40px;'
        : 'width: 52px; height: 64px;'
    }
    overflow: hidden;
    border-radius: ${t.radius.m};
    box-shadow: inset 0 0 0 1px ${t.colors.core.outline};
  `}
`;

const PeriodOption = styled.button<{ $on: boolean }>`
  ${({ theme: t, $on }) => css`
    ${resetButton}
    ${interactive(t)}
    ${t.text.calloutRegular}
    text-align: center;
    color: ${$on ? t.colors.core.onTranslucent.accent : t.colors.core.glyph.secondary};
    ${$on && `background: ${t.colors.core.status.translucent.accent};`}
  `}
`;

const Dial = styled.div`
  ${({ theme: t }) => css`
    position: relative;
    justify-self: center;
    width: 256px;
    height: 256px;
    border-radius: ${t.radius.circle};
    background: ${t.colors.components.fill.primary};

    &::after {
      content: '';
      position: absolute;
      inset: calc(50% - 4px);
      border-radius: ${t.radius.circle};
      background: ${t.colors.core.status.accent};
    }
  `}
`;

const DialHand = styled.i`
  position: absolute;
  bottom: 50%;
  left: calc(50% - 1px);
  width: 2px;
  background: ${({ theme }) => theme.colors.core.status.accent};
  transform-origin: bottom;
`;

const DialNumber = styled.button<{ $selected: boolean; $inner: boolean }>`
  ${({ theme: t, $selected, $inner }) => {
    const size = $inner ? 36 : 40;
    return css`
      ${cellStyles(t)}
      ${t.text.calloutRegular}
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      margin: -${size / 2}px;
      color: ${t.colors.core.glyph.primary};
      ${
        $selected &&
        css`
          background: ${t.colors.core.status.accent};
          color: ${t.colors.core.onColor.primary};
        `
      }
    `;
  }}
`;

const pickDigits = (text: string) => text.replace(/\D/g, '');

/** A typed hour or minute. Reports only valid numbers; shows the draft until blur. */
function TimeNumber({
  value,
  low,
  high,
  onChange,
  'aria-label': ariaLabel,
}: {
  value: number;
  low: number;
  high: number;
  onChange: (value: number) => void;
  'aria-label'?: string;
}) {
  const [draft, setDraft] = useState<string>();
  return (
    <input
      inputMode="numeric"
      maxLength={2}
      aria-label={ariaLabel}
      value={draft ?? pad(value)}
      onFocus={(event) => event.target.select()}
      onBlur={() => setDraft(undefined)}
      onChange={(event) => {
        const text = pickDigits(event.target.value);
        setDraft(text);
        const next = Number(text);
        if (text === '' || next < low || next > high) return;
        onChange(next);
      }}
    />
  );
}

function PeriodSwitch({
  afternoon,
  onChange,
  inline,
}: {
  afternoon: boolean;
  onChange: (afternoon: boolean) => void;
  inline?: boolean;
}) {
  return (
    <PeriodToggle role="group" aria-label="오전 오후" $inline={inline}>
      {['오전', '오후'].map((name, index) => (
        <PeriodOption
          key={name}
          type="button"
          aria-pressed={afternoon === Boolean(index)}
          onClick={() => onChange(Boolean(index))}
          $on={afternoon === Boolean(index)}
        >
          {name}
        </PeriodOption>
      ))}
    </PeriodToggle>
  );
}

const outerRadius = 104;
const innerRadius = 68;

export interface TimePickerProps {
  /** 'HH:MM' in 24 hours, or '' for none. */
  value: string;
  onChange: (value: string) => void;
  /** Dial picks on a clock face (minutes by 5). Input takes typed numbers. */
  type?: 'dial' | 'input';
  /** Shows 12 hours with 오전/오후. */
  hour12?: boolean;
  className?: string;
}

/** DIMI UI KIT "TimePicker". */
export function TimePicker({
  value,
  onChange,
  type = 'dial',
  hour12 = false,
  className,
}: TimePickerProps) {
  const [part, setPart] = useState<'hour' | 'minute'>('hour');
  const [hour, minute] = (value || '00:00').split(':').map(Number);
  const afternoon = hour >= 12;
  const shownHour = hour12 ? hour % 12 || 12 : hour;

  const set = (nextHour: number, nextMinute: number) =>
    onChange(`${pad(nextHour)}:${pad(nextMinute)}`);
  const to24 = (shown: number) =>
    hour12 ? (shown % 12) + (afternoon ? 12 : 0) : shown;

  const cell = (name: typeof part) => {
    const number = name === 'hour' ? shownHour : minute;
    const label = name === 'hour' ? '시' : '분';
    if (type === 'dial') {
      return (
        <TimeCell
          type="button"
          aria-pressed={part === name}
          aria-label={`${number}${label}`}
          onClick={() => setPart(name)}
          $active={part === name}
        >
          {pad(number)}
        </TimeCell>
      );
    }
    const low = name === 'hour' && hour12 ? 1 : 0;
    const high = name === 'minute' ? 59 : hour12 ? 12 : 23;
    return (
      <TimeField>
        <TimeNumber
          value={number}
          low={low}
          high={high}
          onChange={(next) =>
            name === 'hour' ? set(to24(next), minute) : set(hour, next)
          }
        />
        {label}
      </TimeField>
    );
  };

  const inner = part === 'hour' && !hour12 && (hour === 0 || hour > 12);
  const angle = part === 'hour' ? (hour % 12) * 30 : minute * 6;

  const numbers =
    part === 'minute'
      ? Array.from({ length: 12 }, (_, i) => ({ n: i * 5, inner: false }))
      : [
          ...Array.from({ length: 12 }, (_, i) => ({
            n: i || 12,
            inner: false,
          })),
          ...(hour12
            ? []
            : Array.from({ length: 12 }, (_, i) => ({
                n: i ? i + 12 : 0,
                inner: true,
              }))),
        ];

  return (
    <TimeRoot className={className}>
      <TimeRow>
        {cell('hour')}
        <TimeColon aria-hidden>:</TimeColon>
        {cell('minute')}
        {hour12 && (
          <PeriodSwitch
            afternoon={afternoon}
            onChange={(on) => set((hour % 12) + (on ? 12 : 0), minute)}
          />
        )}
      </TimeRow>
      {type === 'dial' && (
        <Dial role="group" aria-label={part === 'hour' ? '시' : '분'}>
          <DialHand
            style={{
              height: inner ? innerRadius : outerRadius,
              transform: `rotate(${angle}deg)`,
            }}
          />
          {numbers.map((item, index) => {
            const radians = ((index % 12) * Math.PI) / 6;
            const radius = item.inner ? innerRadius : outerRadius;
            const selected = item.n === (part === 'hour' ? shownHour : minute);
            return (
              <DialNumber
                key={item.n}
                type="button"
                aria-pressed={selected}
                style={{
                  left: `${128 + radius * Math.sin(radians)}px`,
                  top: `${128 - radius * Math.cos(radians)}px`,
                }}
                onClick={() => {
                  if (part === 'minute') {
                    set(hour, item.n);
                  } else {
                    set(to24(item.n), minute);
                    setPart('minute');
                  }
                }}
                $selected={selected}
                $inner={item.inner}
              >
                {part === 'minute' || item.inner ? pad(item.n) : item.n}
              </DialNumber>
            );
          })}
        </Dial>
      )}
    </TimeRoot>
  );
}

/* ---------- Calendar time row ---------- */

const CalendarTimeRoot = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    gap: ${t.spacing[200]};
    padding: ${t.spacing[100]} 0 0 ${t.spacing[200]};
    color: ${t.colors.core.glyph.primary};
    ${t.text.bodyRegular}

    > span:first-child {
      ${t.text.calloutRegular}
      flex: 1;
    }
    > input {
      ${timeCellStyles(t)}
      ${t.text.bodyRegular}
      width: 56px;
      height: 40px;
      padding: 0;
      outline: none;

      &:focus {
        ${timeCellActive(t)}
      }
    }
  `}
`;

/** The "시간" row under the days of a date-and-time Calendar. */
function CalendarTime({
  value,
  onChange,
  hour12 = false,
}: Pick<TimePickerProps, 'value' | 'onChange' | 'hour12'>) {
  const [hour, minute] = (value || '00:00').split(':').map(Number);
  const afternoon = hour >= 12;
  const set = (nextHour: number, nextMinute: number) =>
    onChange(`${pad(nextHour)}:${pad(nextMinute)}`);
  return (
    <CalendarTimeRoot role="group" aria-label="시간">
      <span aria-hidden>시간</span>
      <TimeNumber
        aria-label="시"
        value={hour12 ? hour % 12 || 12 : hour}
        low={hour12 ? 1 : 0}
        high={hour12 ? 12 : 23}
        onChange={(next) =>
          set(hour12 ? (next % 12) + (afternoon ? 12 : 0) : next, minute)
        }
      />
      <span aria-hidden>:</span>
      <TimeNumber
        aria-label="분"
        value={minute}
        low={0}
        high={59}
        onChange={(next) => set(hour, next)}
      />
      {hour12 && (
        <PeriodSwitch
          inline
          afternoon={afternoon}
          onChange={(on) => set((hour % 12) + (on ? 12 : 0), minute)}
        />
      )}
    </CalendarTimeRoot>
  );
}

/* ---------- DateTimeInput ---------- */

const FieldRoot = styled.div`
  position: relative;
  min-width: 0;
`;

const FieldButton = styled.button<{
  $open: boolean;
  $error: boolean;
  $empty: boolean;
}>`
  ${({ theme: t, $open, $error, $empty }) => css`
    ${resetButton}
    ${inputBoxStyles(t, { error: $error })}
    ${$empty ? t.text.bodyWeak : t.text.bodyRegular}
    color: ${$empty ? t.colors.core.glyph.secondary : t.colors.core.glyph.primary};
    text-align: left;
    cursor: pointer;
    font-variant-numeric: tabular-nums;

    ${$open && `box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};`}

    &:focus-visible {
      outline: none;
      box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};
    }
    &:disabled {
      opacity: ${t.disabledOpacity};
      cursor: not-allowed;
    }
    > span {
      display: flex;
      flex: 1;
      gap: ${t.spacing[200]};
      min-width: 0;
      white-space: nowrap;
    }
    > ${IconSvg} {
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

const FieldPopover = styled.div<{ $end: boolean }>`
  position: absolute;
  top: calc(100% + 4px);
  ${({ $end }) => ($end ? 'right: 0;' : 'left: 0;')}
  z-index: 20;
  display: grid;
  gap: ${({ theme }) => theme.spacing[100]};
`;

const panelWidth = 312;
const dotted = (day: string) => day.replaceAll('-', '.');

export interface DateTimeInputProps {
  /** Kit "Type". */
  type?: 'date' | 'time' | 'datetime' | 'range';
  /**
   * date: 'YYYY-MM-DD'. time: 'HH:MM'. datetime: 'YYYY-MM-DDTHH:MM'.
   * range: 'YYYY-MM-DD/YYYY-MM-DD'. '' when empty.
   */
  value: string;
  onChange: (value: string) => void;
  /** First and last day that can be picked. */
  min?: string;
  max?: string;
  placeholder?: string;
  timePicker?: Pick<TimePickerProps, 'type' | 'hour12'>;
  error?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

/** DIMI UI KIT "DateTimeInput": a field that opens a Calendar or TimePicker under it. */
export function DateTimeInput({
  type = 'date',
  value,
  onChange,
  min,
  max,
  placeholder = '선택해 주세요',
  timePicker,
  error = false,
  disabled = false,
  id,
  className,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
}: DateTimeInputProps) {
  const [open, setOpen] = useState(false);
  const [alignEnd, setAlignEnd] = useState(false);
  /** First day of a range while the second one is being picked. */
  const [pending, setPending] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const toggle = () => {
    const box = button.current?.getBoundingClientRect();
    setAlignEnd(
      box !== undefined &&
        box.left + panelWidth > document.documentElement.clientWidth - 16 &&
        box.right >= panelWidth,
    );
    setPending('');
    setOpen(!open);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const [day, time] =
    type === 'time' ? ['', value] : [value.slice(0, 10), value.slice(11, 16)];
  const [start = '', end = ''] = type === 'range' ? value.split('/') : [];

  let text: ReactNode = null;
  if (value !== '') {
    if (type === 'range') text = `${dotted(start)} ~ ${dotted(end)}`;
    else if (type === 'time') text = time;
    else
      text = (
        <>
          <span>{dotted(day)}</span>
          {type === 'datetime' && <span>{time}</span>}
        </>
      );
  }

  return (
    <FieldRoot
      ref={root}
      className={className}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <FieldButton
        ref={button}
        type="button"
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={error || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
        $open={open}
        $error={error}
        $empty={text === null}
      >
        <span>{text ?? placeholder}</span>
        <Icon
          icon={type === 'time' ? iconSchedule : iconCalendarToday}
          size={24}
        />
      </FieldButton>
      {open && (
        <FieldPopover
          id={panelId}
          role="dialog"
          aria-label={type === 'time' ? '시간 선택' : '날짜 선택'}
          $end={alignEnd}
        >
          {type === 'range' && (
            <Calendar
              range
              autoFocus
              min={min}
              max={max}
              value={pending ? { start: pending, end: '' } : { start, end }}
              onChange={(next) => {
                if (!next.end) {
                  setPending(next.start);
                  return;
                }
                onChange(`${next.start}/${next.end}`);
                close();
              }}
            />
          )}
          {(type === 'date' || type === 'datetime') && (
            <Calendar
              autoFocus
              min={min}
              max={max}
              value={day}
              onChange={(next) => {
                if (type === 'datetime') {
                  onChange(`${next}T${time || '00:00'}`);
                  return;
                }
                onChange(next);
                close();
              }}
            >
              {type === 'datetime' && (
                <CalendarTime
                  hour12={timePicker?.hour12}
                  value={time}
                  onChange={(next) =>
                    onChange(`${day || todayInSeoul()}T${next}`)
                  }
                />
              )}
            </Calendar>
          )}
          {type === 'time' && (
            <TimePicker {...timePicker} value={time} onChange={onChange} />
          )}
        </FieldPopover>
      )}
    </FieldRoot>
  );
}
