import { useEffect, useState, type ReactNode } from 'react';
import styled, { css } from 'styled-components';
import * as allIcons from './icons.generated';
import {
  Avatar,
  Badge,
  Banner,
  BrandMark,
  Breadcrumb,
  Button,
  ButtonGroup,
  Calendar,
  Chip,
  ChoiceItem,
  Control,
  DateTimeInput,
  Divider,
  Dropdown,
  Icon,
  IconButton,
  Input,
  InputField,
  ListItem,
  Menu,
  MenuItem,
  Modal,
  OptionPicker,
  PageHeader,
  ProgressBar,
  SectionHeader,
  SegmentedControl,
  Slider,
  Stepper,
  Text,
  TextArea,
  TextButton,
  TimePicker,
  Timeline,
  Toast,
  ValueItem,
  useKitTheme,
  type ControlType,
  type DateRange,
  type KitMode,
} from './index';
import {
  iconAdd,
  iconArrowForwardIos,
  iconAssignment,
  iconFilter,
  iconGlobe,
  iconNotifications,
  iconSearch,
} from './icons';

// The preview is the one place that shows every icon, so it imports them all.
const kitIcons = Object.values(allIcons);

const Page = styled.div`
  ${({ theme: t }) => css`
    min-height: 100vh;
    padding: ${t.spacing[800]} ${t.spacing[900]};
    background: ${t.colors.background.secondary};
    color: ${t.colors.core.glyph.primary};
    font-family: ${t.font.family};
  `}
`;

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[400]};
`;

const TopBar = styled(Row)`
  justify-content: space-between;
  margin-bottom: ${({ theme }) => theme.spacing[800]};
`;

const Switches = styled(Row)`
  width: 240px;
  flex-wrap: nowrap;
`;

const TopRow = styled(Row)`
  align-items: flex-start;
`;

const Card = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-direction: column;
    gap: ${t.spacing[400]};
    padding: ${t.spacing[550]};
    border-radius: ${t.radius.xl};
    background: ${t.colors.background.primary};
    box-shadow: inset 0 0 0 1px ${t.colors.core.outline};
  `}
`;

const Column = styled.div`
  display: grid;
  align-content: start;
  gap: ${({ theme }) => theme.spacing[550]};
  width: 360px;
`;

const InputSlot = styled.div`
  width: 360px;
`;

const SectionRoot = styled.section`
  ${({ theme: t }) => css`
    display: flex;
    flex-direction: column;
    gap: ${t.spacing[400]};
    margin-bottom: ${t.spacing[850]};
  `}
`;

const Heading = styled(Text)`
  margin: 0;
`;

const IconGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: ${({ theme }) => theme.spacing[300]};
`;

const IconCell = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[100]};
`;

const IconName = styled(Text)`
  color: ${({ theme }) => theme.colors.core.glyph.secondary};
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SectionRoot>
      <Heading as="h2" $style="headlineStrong">
        {title}
      </Heading>
      <Card>{children}</Card>
    </SectionRoot>
  );
}

const textStyleNames = [
  'display',
  'title',
  'headline',
  'body',
  'callout',
  'footnote',
  'caption',
] as const;
const weightNames = ['Weak', 'Regular', 'Strong'] as const;

/** Dev-only page (/dimi-ui-kit) showing every DIMI UI KIT token and component. */
export default function DimiUiKitPreview() {
  const [theme, setTheme] = useState<KitMode>('light');
  const { modeOverride, setMode } = useKitTheme();
  const [controls, setControls] = useState<Record<ControlType, boolean>>({
    toggle: true,
    checkfill: true,
    radio: true,
    heart: true,
    star: false,
    check: true,
  });
  const [chips, setChips] = useState<Record<string, boolean>>({
    outline: true,
    grayscale: false,
    accent: true,
    info: false,
  });
  const [segment, setSegment] = useState('a');
  const [option, setOption] = useState<string | null>('a');
  const [text, setText] = useState('디미고');
  const [query, setQuery] = useState('');
  const [memo, setMemo] = useState('');
  const [date, setDate] = useState('2026-11-20');
  const [time, setTime] = useState('14:00');
  const [dateTime, setDateTime] = useState('');
  const [period, setPeriod] = useState('2026-11-20/2026-11-27');
  const [range, setRange] = useState<DateRange>({
    start: '2026-11-10',
    end: '2026-11-19',
  });
  const [amount, setAmount] = useState(60);
  const [modal, setModal] = useState<'alert' | 'content' | null>(null);

  // Pin the app theme to the switch (the provider follows the OS until a mode is set),
  // and give the previous mode back when leaving the page.
  const [previous] = useState(modeOverride);
  useEffect(() => setMode(theme), [theme, setMode]);
  useEffect(() => () => setMode(previous), [previous, setMode]);

  return (
    <Page>
      <TopBar>
        <Row>
          <BrandMark set="Logo/COUNCIL" size={40} label="디미고 학생회" />
          <Heading as="h1" $style="titleStrong">
            DIMI UI KIT
          </Heading>
        </Row>
        <Switches>
          <SegmentedControl
            label="테마"
            items={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={theme}
            onChange={setTheme}
          />
        </Switches>
      </TopBar>

      <Section title="Text styles">
        {textStyleNames.map((t) => (
          <Row key={t}>
            {weightNames.map((w) => (
              <Text key={w} $style={`${t}${w}`}>
                {t}/{w.toLowerCase()} 디미고
              </Text>
            ))}
          </Row>
        ))}
        <Heading as="p" $style="paragraphLarge">
          Paragraph/Large — 학생회가 모은 건의를 안건으로 올리고, 진행 과정을
          모두에게 공개해요.
        </Heading>
        <Heading as="p" $style="paragraphSmall">
          Paragraph/Small — 학생회가 모은 건의를 안건으로 올리고, 진행 과정을
          모두에게 공개해요.
        </Heading>
      </Section>

      <Section title="Button">
        {(['primary', 'secondary'] as const).map((variant) =>
          (['grayscale', 'accent', 'negative'] as const).map((t) => (
            <Row key={variant + t}>
              {(['large', 'medium', 'small'] as const).map((s) => (
                <Button
                  key={s}
                  size={s}
                  theme={t}
                  variant={variant}
                  leadingIcon={iconAdd}
                >
                  버튼
                </Button>
              ))}
              <Button theme={t} variant={variant} disabled>
                Disabled
              </Button>
            </Row>
          )),
        )}
      </Section>

      <Section title="TextButton · IconButton">
        {(['grayscale', 'accent', 'negative'] as const).map((t) => (
          <Row key={t}>
            {(['large', 'medium', 'small'] as const).map((s) => (
              <TextButton key={s} size={s} theme={t} leadingIcon={iconAdd}>
                이력 추가
              </TextButton>
            ))}
            <TextButton theme={t} disabled>
              Disabled
            </TextButton>
          </Row>
        ))}
        {(['large', 'medium'] as const).map((s) => (
          <Row key={s}>
            {(['outline', 'grayscale', 'accent', 'info', 'plain'] as const).map(
              (t) => (
                <IconButton
                  key={t}
                  size={s}
                  theme={t}
                  icon={iconNotifications}
                  label={t}
                />
              ),
            )}
            <IconButton
              size={s}
              theme="plain"
              badge="dot"
              icon={iconNotifications}
              label="dot"
            />
            <IconButton
              size={s}
              theme="plain"
              badge={3}
              icon={iconNotifications}
              label="3"
            />
            <IconButton
              size={s}
              theme="plain"
              badge={12}
              icon={iconNotifications}
              label="12"
            />
            <IconButton
              size={s}
              theme="outline"
              icon={iconNotifications}
              label="disabled"
              disabled
            />
          </Row>
        ))}
      </Section>

      <Section title="Badge · Chip">
        {(['large', 'small'] as const).map((s) => (
          <Row key={s}>
            {(['grayscale', 'accent', 'negative', 'info'] as const).map((t) => (
              <Badge key={t} size={s} theme={t} leadingIcon={iconGlobe}>
                전체 공개
              </Badge>
            ))}
          </Row>
        ))}
        <Row>
          {(['outline', 'grayscale', 'accent', 'info'] as const).map((t) => (
            <Chip
              key={t}
              theme={t}
              selected={chips[t]}
              onClick={() => setChips({ ...chips, [t]: !chips[t] })}
            >
              {t}
            </Chip>
          ))}
          <Chip
            theme="outline"
            selected
            leadingIcon={iconFilter}
            onRemove={() => undefined}
          >
            총무부
          </Chip>
        </Row>
      </Section>

      <Section title="TextInput · TextArea · Dropdown">
        <TopRow>
          <InputSlot>
            <Input
              leadingIcon={iconSearch}
              placeholder="플레이스홀더"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery('')}
            />
          </InputSlot>
          <InputSlot>
            <Input
              leadingIcon={iconSearch}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onClear={() => setText('')}
              error
            />
          </InputSlot>
          <InputSlot>
            <Input placeholder="Disabled" disabled />
          </InputSlot>
          <InputSlot>
            <TextArea
              aria-label="내용"
              placeholder="내용을 입력해 주세요"
              showCount
              maxLength={1000}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
          </InputSlot>
          <InputSlot>
            <Dropdown aria-label="부서" defaultValue="1">
              <option value="1">총무부</option>
              <option value="2">기획부</option>
              <option value="3">홍보부</option>
            </Dropdown>
          </InputSlot>
        </TopRow>
      </Section>

      <Section title="Control">
        <Row>
          {(Object.keys(controls) as ControlType[]).map((t) => (
            <Control
              key={t}
              type={t}
              label={t}
              checked={controls[t]}
              onChange={(c) =>
                setControls({
                  ...controls,
                  [t]: t === 'radio' ? !controls[t] : c,
                })
              }
            />
          ))}
        </Row>
        <Row>
          {(Object.keys(controls) as ControlType[]).map((t) => (
            <Control
              key={t}
              type={t}
              label={t + ' disabled'}
              checked={controls[t]}
              disabled
            />
          ))}
        </Row>
      </Section>

      <Section title="Avatar · Divider">
        <Row>
          {(['person', 'classroom'] as const).map((t) =>
            (['small', 'medium', 'large'] as const).map((s) => (
              <Avatar key={t + s} type={t} size={s} />
            )),
          )}
        </Row>
        {(['xsmall', 'small', 'medium', 'large'] as const).map((s) => (
          <Divider key={s} size={s} />
        ))}
      </Section>

      <Section title="DateTimeInput · Calendar · TimePicker">
        <TopRow>
          <Column>
            <DateTimeInput aria-label="날짜" value={date} onChange={setDate} />
            <DateTimeInput
              aria-label="시간"
              type="time"
              value={time}
              onChange={setTime}
            />
            <DateTimeInput
              aria-label="날짜와 시간"
              type="datetime"
              value={dateTime}
              onChange={setDateTime}
            />
            <DateTimeInput
              aria-label="기간"
              type="range"
              value={period}
              onChange={setPeriod}
            />
          </Column>
          <Calendar value={date} onChange={setDate} />
          <Calendar range value={range} onChange={setRange} />
        </TopRow>
        <TopRow>
          <TimePicker value={time} onChange={setTime} />
          <TimePicker hour12 value={time} onChange={setTime} />
          <TimePicker type="input" value={time} onChange={setTime} />
          <TimePicker type="input" hour12 value={time} onChange={setTime} />
        </TopRow>
      </Section>

      <Section title="Choosing">
        <TopRow>
          <Column>
            <SegmentedControl
              label="보기"
              items={[
                { value: 'a', label: '전체' },
                { value: 'b', label: '진행 중' },
                { value: 'c', label: '완료' },
              ]}
              value={segment}
              onChange={setSegment}
            />
            <OptionPicker
              label="공개 범위"
              items={[
                { value: 'a', label: '전체 공개' },
                { value: 'b', label: '학생회 내부' },
              ]}
              value={option}
              onChange={setOption}
            />
            <OptionPicker
              label="공개 범위와 설명"
              items={[
                { value: 'a', label: '전체 공개', subLabel: '누구나 봐요' },
                { value: 'b', label: '학생회 내부', subLabel: '임원만 봐요' },
              ]}
              value={option}
              onChange={setOption}
            />
            <ChoiceItem
              selected={option === 'a'}
              onChange={() => setOption('a')}
            >
              전체 공개
            </ChoiceItem>
            <ChoiceItem
              selected={option === 'b'}
              onChange={() => setOption('b')}
              subLabel="학생회 임원만 볼 수 있어요."
            >
              학생회 내부
            </ChoiceItem>
            <ChoiceItem
              type="checkbox"
              selected
              disabled
              onChange={() => undefined}
            >
              Disabled
            </ChoiceItem>
          </Column>
          <Column>
            <Menu>
              <MenuItem selected>총무부</MenuItem>
              <MenuItem selected={false}>기획부</MenuItem>
            </Menu>
            <Slider
              aria-label="진행률"
              value={amount}
              onChange={setAmount}
              valueLabel={`${amount}%`}
            />
            <InputField
              title="안건 제목"
              required
              placeholder="제목을 입력해 주세요"
              subLabel="30자 이내로 적어 주세요."
            />
            <InputField
              title="안건 제목"
              error
              defaultValue="디미고"
              subLabel="이미 있는 안건이에요."
            />
          </Column>
        </TopRow>
      </Section>

      <Section title="Headers · Lists">
        <TopRow>
          <Column>
            <Breadcrumb
              items={[{ label: '설문', href: '#' }, { label: '설문 참여' }]}
            />
            <PageHeader
              as="h2"
              subTitle="서브 타이틀"
              title="타이틀"
              content="학생회가 모은 건의를 안건으로 올리고, 진행 과정을 모두에게 공개해요."
            />
            <PageHeader
              as="h2"
              size="small"
              subTitle="서브 타이틀"
              title="타이틀"
              content="학생회가 모은 건의를 안건으로 올리고, 진행 과정을 모두에게 공개해요."
            />
            <SectionHeader
              title="타이틀"
              trailing={<TextButton>전체 보기</TextButton>}
            />
            <SectionHeader
              size="small"
              leadingIcon={iconAssignment}
              title="타이틀"
              text="서브 타이틀"
            />
            <PageHeader as="h2" skeleton />
            <PageHeader as="h2" size="small" skeleton />
          </Column>
          <Column>
            <ValueItem subTitle="서브" title="타이틀" content="내용" />
            <ValueItem
              selected
              subTitle="서브"
              title="타이틀"
              content="내용"
              onClick={() => undefined}
            />
            <ValueItem
              direction="column"
              subTitle="서브"
              title="타이틀"
              content="내용"
            />
            <ListItem
              leading={<Icon icon={iconAssignment} />}
              subTitle="서브 타이틀"
              title="타이틀"
              badge={<Badge>배지</Badge>}
              content="내용"
              trailing={<Icon icon={iconArrowForwardIos} />}
              onClick={() => undefined}
            />
            <ListItem
              size="small"
              leading={<Avatar size="small" />}
              subTitle="서브 타이틀"
              title="타이틀"
              badge={<Badge size="small">배지</Badge>}
              content="내용"
            />
            <ListItem size="small" title="타이틀" trailingText="11.10" />
            <ListItem skeleton="icon" />
            <ListItem size="small" skeleton="avatar" />
            <ValueItem skeleton />
            <ValueItem direction="column" skeleton />
          </Column>
        </TopRow>
      </Section>

      <Section title="Progress">
        <TopRow>
          <Column>
            <ProgressBar label="찬성" value={amount} />
            <ProgressBar direction="column" label="응답률" value={amount} />
            <ProgressBar value={0} skeleton />
            <ProgressBar direction="column" value={0} skeleton />
            <Stepper
              aria-label="처리 단계"
              items={[
                { label: '접수', state: 'done', date: '11.10' },
                { label: '답변 완료', state: 'current', date: '11.12' },
                { label: '처리 완료', state: 'upcoming', date: '예정' },
              ]}
            />
          </Column>
          <Column>
            <Timeline
              items={[
                {
                  id: '1',
                  date: '11.10',
                  badge: '회의',
                  title: '안건 등록',
                  content: '정기 회의에서 안건으로 올렸어요.',
                },
                {
                  id: '2',
                  state: 'current',
                  date: '11.12',
                  badge: '진행 중',
                  title: '담당 부서 배정',
                },
                {
                  id: '3',
                  state: 'upcoming',
                  date: '예정',
                  title: '결과 공유',
                },
              ]}
            />
          </Column>
        </TopRow>
      </Section>

      <Section title="Notices · Actions">
        <TopRow>
          <Column>
            {(['info', 'positive', 'negative', 'warning'] as const).map((t) => (
              <Banner key={t} theme={t} title="타이틀">
                학생회 안내 문구예요.
              </Banner>
            ))}
            <Banner
              action={{ label: '다시 시도', onClick: () => undefined }}
              onClose={() => undefined}
            >
              제목이 없는 배너예요.
            </Banner>
          </Column>
          <Column>
            <Toast>저장했어요</Toast>
            <Toast onClose={() => undefined}>저장했어요</Toast>
            <ButtonGroup
              buttons={[{ children: '이전' }, { children: '다음' }]}
              subLabel="서브 레이블"
            />
            <ButtonGroup
              type="action"
              direction="column"
              buttons={[{ children: '안건 등록' }, { children: '임시 저장' }]}
            />
            <ButtonGroup
              buttons={[
                { children: 'Alert', onClick: () => setModal('alert') },
                { children: 'Content', onClick: () => setModal('content') },
              ]}
            />
          </Column>
        </TopRow>
        <Modal
          open={modal !== null}
          type={modal ?? 'alert'}
          onClose={() => setModal(null)}
          title="설문을 마감할까요?"
          actions={[
            { children: '마감하기', onClick: () => setModal(null) },
            { children: '취소', onClick: () => setModal(null) },
          ]}
        >
          마감하면 더 이상 응답을 받을 수 없어요.
        </Modal>
      </Section>

      <Section title="Brand">
        <Row>
          <BrandMark set="Logo/COUNCIL" size={48} />
          <BrandMark set="Logo/COUNCIL" variant="mono" size={48} />
          <BrandMark set="Symbol/COUNCIL" size={48} />
          <BrandMark set="Symbol/COUNCIL" variant="mono" size={48} />
          <BrandMark set="Symbol/COUNCIL" variant="outlined" size={48} />
          <BrandMark set="Symbol/DIMIGO" size={48} />
          <BrandMark set="Symbol/DIMIGO" variant="mono" size={48} />
          <BrandMark set="Symbol/DIMIGOIN" size={48} />
          <BrandMark set="Symbol/DIMIGOIN" variant="mono" size={48} />
          <BrandMark set="Symbol/DIMIGOIN" variant="outlined" size={48} />
        </Row>
      </Section>

      <Section title={`Icons (${kitIcons.length})`}>
        <IconGrid>
          {kitIcons.map((i) => (
            <IconCell key={i.name} title={i.name}>
              <Icon icon={i} />
              <IconName $style="captionWeak">{i.name}</IconName>
            </IconCell>
          ))}
        </IconGrid>
      </Section>
    </Page>
  );
}
