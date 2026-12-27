/* 채팅: 채팅방 목록 360 · 대화 · 옆 패널 320, 사이 16 */
import styled, { css } from 'styled-components';
import { interactive, resetButton } from '../../dimi-ui-kit/index.ts';
import { visuallyHidden } from '../../components/ui/index.ts';
import { mobile } from '../../lib/useMobile.ts';

/** 이보다 좁으면 목록과 대화를 따로 보여준다. */
export const narrow = '@media (max-width: 960px)';

export const Layout = styled.div<{ $panel: boolean; $room: boolean }>`
  ${({ theme: t, $panel, $room }) => css`
    position: relative;
    display: grid;
    grid-template-columns: ${
      $panel ? '300px minmax(0, 1fr) 320px' : '360px minmax(0, 1fr)'
    };
    gap: ${t.spacing[400]};
    height: clamp(480px, 100dvh - 152px, 760px);

    > * {
      min-width: 0;
      min-height: 0;
    }
    ${narrow} {
      grid-template-columns: minmax(0, 1fr);
      height: calc(100dvh - 176px);
      min-height: 420px;

      > :nth-child(${$room ? 1 : 2}) {
        display: none;
      }
      /* 옆 패널만. 창(dialog)도 셋째 자식일 수 있다. */
      > aside {
        position: absolute;
        inset: 0;
        z-index: 2;
      }
    }
  `}
`;

const box = css`
  ${({ theme: t }) => css`
    box-sizing: border-box;
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.l};
    background: ${t.colors.background.primary};
  `}
`;

export const ListPane = styled.section`
  ${box}
  ${({ theme: t }) => css`
    display: flex;
    flex-direction: column;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[400]};

    h1 {
      ${t.text.titleStrong}
      margin: 0;
    }
    > ul {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
    }
  `}
`;

/** 옆 패널. 내용이 길면 스크롤된다. */
export const SidePane = styled.aside`
  ${box}
  ${({ theme: t }) => css`
    display: flex;
    flex-direction: column;
    gap: ${t.spacing[400]};
    padding: ${t.spacing[500]};
    overflow-y: auto;

    > * {
      flex: none;
    }
  `}
`;

export const RoomRow = styled.li<{ $current: boolean }>`
  ${({ theme: t, $current }) => css`
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[300]};
    border-bottom: 1px solid ${t.colors.core.line};
    ${
      $current &&
      css`
        border-color: transparent;
        border-radius: ${t.radius.l};
        background: ${t.colors.background.secondary};
      `
    }

    &:last-child {
      border-bottom: 0;
    }
    ${mobile} {
      padding: ${t.spacing[300]} 0;
    }
  `}
`;

/** 두 줄 글: 굵은 제목과 작은 설명. 한 줄씩 자른다. */
export const TwoLines = styled.span<{ $wrap?: boolean }>`
  ${({ theme: t, $wrap }) => css`
    display: grid;
    flex: 1;
    gap: ${t.spacing[50]};
    min-width: 0;

    > strong {
      ${t.text.bodyStrong}
      color: ${t.colors.core.glyph.primary};
    }
    > span {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    > * {
      ${
        $wrap
          ? 'overflow-wrap: anywhere;'
          : 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;'
      }
    }
    svg {
      margin-left: ${t.spacing[100]};
      vertical-align: -2px;
    }
  `}
`;

export const RoomStatus = styled.span`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    display: grid;
    justify-items: end;
    gap: ${t.spacing[100]};
    align-self: start;
    color: ${t.colors.core.glyph.secondary};

    > span {
      display: flex;
      align-items: center;
      gap: ${t.spacing[100]};
      min-height: 20px;
      color: ${t.colors.core.glyph.accent};
    }
    b {
      ${t.text.captionStrong}
      min-width: 8px;
      padding: 2px ${t.spacing[150]};
      border-radius: ${t.radius.circle};
      background: ${t.colors.components.fill.negative};
      color: ${t.colors.core.onColor.primary};
      text-align: center;
    }
  `}
`;

/* ---------- 대화 ---------- */

export const Conversation = styled.section`
  ${box}
  ${({ theme: t }) => css`
    position: relative;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: ${t.colors.background.secondary};
  `}
`;

export const RoomHead = styled.header`
  ${({ theme: t }) => css`
    display: flex;
    flex: none;
    align-items: center;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[300]} ${t.spacing[500]};
    border-bottom: 1px solid ${t.colors.core.line};
    background: ${t.colors.background.primary};

    h2 {
      ${t.text.headlineStrong}
      margin: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    > div:first-of-type {
      flex: 1;
      min-width: 0;
    }
  `}
`;

export const HeadButtons = styled.div`
  position: relative;
  display: flex;
  gap: ${({ theme }) => theme.spacing[100]};
`;

export const BackButton = styled.span`
  display: none;

  ${narrow} {
    display: inline-flex;
  }
`;

export const Messages = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: ${t.spacing[300]};
    min-height: 0;
    padding: ${t.spacing[400]} ${t.spacing[500]};
    overflow-y: auto;
    /* 앞의 메시지를 불러와도 보던 곳은 직접 지킨다. */
    overflow-anchor: none;
    overscroll-behavior: contain;

    ${mobile} {
      padding: ${t.spacing[400]};
    }

    > :first-child {
      margin-top: auto;
    }
  `}
`;

export const Line = styled.div<{ $accent?: boolean }>`
  ${({ theme: t, $accent }) => css`
    ${t.text.footnoteRegular}
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    color: ${$accent ? t.colors.core.glyph.accent : t.colors.core.glyph.secondary};

    &::before,
    &::after {
      content: '';
      flex: 1;
      height: 1px;
      background: ${$accent ? t.colors.core.status.accent : t.colors.core.line};
    }
  `}
`;

export const MessageRow = styled.article<{ $mine: boolean; $flash: boolean }>`
  ${({ theme: t, $mine, $flash }) => css`
    display: grid;
    grid-template-columns: ${$mine ? 'minmax(0, 1fr)' : '24px minmax(0, 1fr)'};
    gap: ${t.spacing[200]};
    justify-items: ${$mine ? 'end' : 'start'};
    border-radius: ${t.radius.l};
    ${
      $flash &&
      css`
        outline: 2px solid ${t.colors.core.status.accent};
        outline-offset: 4px;
      `
    }

    /* 메뉴 버튼은 메시지에 다가갔을 때만 보인다. */
    [data-actions] {
      opacity: 0;
    }
    &:hover [data-actions],
    &:focus-within [data-actions] {
      opacity: 1;
    }
    @media (hover: none) {
      [data-actions] {
        opacity: 1;
      }
    }
    /* 모바일에서는 메시지를 길게 눌러 메뉴를 연다. 버튼은 스크린 리더와 키보드를 위해 남긴다. */
    ${mobile} {
      [data-actions]:not(:focus-within) {
        ${visuallyHidden}
      }
    }
  `}
`;

export const MessageContent = styled.div<{ $mine: boolean }>`
  ${({ theme: t, $mine }) => css`
    display: grid;
    justify-items: ${$mine ? 'end' : 'start'};
    gap: ${t.spacing[100]};
    max-width: min(100%, 520px);

    > small {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

export const BubbleRow = styled.div<{ $mine: boolean }>`
  display: flex;
  flex-direction: ${({ $mine }) => ($mine ? 'row-reverse' : 'row')};
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing[150]};
  max-width: 100%;
`;

export const Bubble = styled.div<{ $mine: boolean; $deleted: boolean }>`
  ${({ theme: t, $mine, $deleted }) => css`
    ${t.text.bodyRegular}
    box-sizing: border-box;
    display: grid;
    gap: ${t.spacing[150]};
    min-width: 0;
    padding: ${t.spacing[200]} ${t.spacing[300]};
    border: 1px solid ${$mine ? 'transparent' : t.colors.core.outline};
    border-radius: ${t.radius['2xl']};
    background: ${
      $mine
        ? t.colors.core.status.translucent.accent
        : t.colors.background.primary
    };
    color: ${$deleted ? t.colors.core.glyph.secondary : t.colors.core.glyph.primary};

    > p {
      margin: 0;
      overflow-wrap: anywhere;
      white-space: pre-wrap;
      word-break: normal;
    }
    p a {
      color: inherit;
    }
    ${mobile} {
      -webkit-touch-callout: none;
      user-select: none;
    }
    p b {
      ${t.text.bodyStrong}
      color: ${t.colors.core.glyph.accent};
    }
    img,
    video {
      display: block;
      max-width: 100%;
      max-height: 320px;
      border-radius: ${t.radius.m};
    }
  `}
`;

export const Reply = styled.button`
  ${({ theme: t }) => css`
    ${interactive(t, { radius: 's' })}
    ${resetButton}
    ${t.text.footnoteRegular}
    display: grid;
    padding-left: ${t.spacing[200]};
    border-left: 2px solid ${t.colors.components.fill.tertiary};
    color: ${t.colors.core.glyph.secondary};

    > strong {
      ${t.text.footnoteStrong}
    }
    > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `}
`;

export const FileBox = styled.button`
  ${({ theme: t }) => css`
    ${interactive(t, { inset: '-4px', radius: 'm' })}
    ${resetButton}
    display: flex;
    align-items: center;
    gap: ${t.spacing[200]};
    max-width: 100%;
  `}
`;

export const Preview = styled.a`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    display: grid;
    gap: ${t.spacing[200]};
    max-width: 320px;
    padding: ${t.spacing[200]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.m};
    background: ${t.colors.background.primary};
    color: ${t.colors.core.glyph.primary};
    text-decoration: none;
  `}
`;

export const MessageMeta = styled.div<{ $mine: boolean }>`
  ${({ theme: t, $mine }) => css`
    ${t.text.captionRegular}
    display: grid;
    flex: none;
    justify-items: ${$mine ? 'end' : 'start'};
    color: ${t.colors.core.glyph.secondary};

    > b {
      ${t.text.captionStrong}
      color: ${t.colors.core.glyph.accent};
    }
  `}
`;

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[100]};
`;

export const Pinned = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    flex: none;
    gap: ${t.spacing[200]};
    max-height: 40%;
    padding: ${t.spacing[300]} ${t.spacing[500]} 0;
    overflow-y: auto;

    ${mobile} {
      padding: ${t.spacing[400]} ${t.spacing[400]} 0;
    }

    > div {
      ${box}
      display: flex;
      align-items: center;
      gap: ${t.spacing[200]};
      padding: ${t.spacing[300]};
    }
    > div > svg {
      flex: none;
      color: ${t.colors.core.status.accent};
    }
    > div > button:first-of-type {
      ${interactive(t, { inset: '-4px', radius: 'm' })}
      ${resetButton}
      display: flex;
      flex: 1;
      min-width: 0;
    }
  `}
`;

/* ---------- 메시지 쓰기 ---------- */

export const Composer = styled.form`
  ${({ theme: t }) => css`
    position: relative;
    display: grid;
    flex: none;
    gap: ${t.spacing[200]};
    padding: ${t.spacing[300]} ${t.spacing[400]};
    border-top: 1px solid ${t.colors.core.line};
    background: ${t.colors.background.primary};

    ${mobile} {
      padding-bottom: max(${t.spacing[300]}, env(safe-area-inset-bottom));
    }
  `}
`;

export const ComposerRow = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    align-items: flex-end;
    gap: ${t.spacing[200]};

    > button {
      margin-bottom: ${t.spacing[300]};
    }
    > div {
      ${t.text.bodyRegular}
      box-sizing: border-box;
      display: flex;
      flex: 1;
      align-items: flex-end;
      gap: ${t.spacing[200]};
      padding: ${t.spacing[300]} ${t.spacing[400]};
      border-radius: ${t.radius.m};
      background: ${t.colors.components.fill.primary};
      box-shadow: inset 0 0 0 1px ${t.colors.core.outline};
    }
    > div:focus-within {
      box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};
    }
    textarea {
      ${t.text.bodyRegular}
      flex: 1;
      min-width: 0;
      max-height: 120px;
      margin: 0;
      padding: 0;
      border: 0;
      background: none;
      color: ${t.colors.core.glyph.primary};
      field-sizing: content;
      outline: none;
      resize: none;
    }
    textarea::placeholder {
      color: ${t.colors.core.glyph.secondary};
      opacity: 1;
    }
  `}
`;

/** 입력칸 위에 붙는 답글·수정 안내, 올린 파일 */
export const ComposerNote = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[200]};
`;

export const MentionList = styled.ul`
  ${({ theme: t }) => css`
    position: absolute;
    bottom: calc(100% + ${t.spacing[100]});
    left: ${t.spacing[400]};
    z-index: 2;
    box-sizing: border-box;
    width: min(320px, 100% - 32px);
    max-height: 240px;
    margin: 0;
    padding: ${t.spacing[100]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.xl};
    overflow-y: auto;
    background: ${t.colors.background.primary};
    box-shadow: ${t.shadow.floating};
    list-style: none;
  `}
`;

/* ---------- 떠 있는 메뉴 ---------- */

export const Floating = styled.div<{ $width: number }>`
  ${({ theme: t, $width }) => css`
    position: fixed;
    z-index: 10;
    box-sizing: border-box;
    display: grid;
    gap: ${t.spacing[200]};
    width: ${$width}px;
    max-width: calc(100vw - 32px);
    max-height: calc(100dvh - 32px);
    padding: ${t.spacing[300]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius['2xl']};
    overflow-y: auto;
    background: ${t.colors.background.primary};
    box-shadow: ${t.shadow.floating};
  `}
`;

export const MenuItems = styled.div`
  ${({ theme: t }) => css`
    display: grid;

    &:not(:first-child) {
      padding-top: ${t.spacing[100]};
      border-top: 1px solid ${t.colors.core.line};
    }
    ${mobile} {
      &:not(:first-child) {
        border-top: 0;
      }
    }
  `}
`;

export const MenuButton = styled.button<{ $danger?: boolean }>`
  ${({ theme: t, $danger }) => css`
    ${interactive(t, { inset: '0 -4px', radius: 'm' })}
    ${resetButton}
    ${t.text.bodyRegular}
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[200]} 0;
    color: ${$danger ? t.colors.core.glyph.negative : t.colors.core.glyph.primary};

    ${mobile} {
      width: 100%;
      min-height: 48px;
    }
  `}
`;

/** 모바일 메시지 메뉴 위의 이모지 */
export const QuickEmoji = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    justify-content: space-between;

    > button {
      ${interactive(t)}
      ${resetButton}
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: ${t.radius.circle};
      background: ${t.colors.components.fill.primary};
      font-size: 24px;
    }
    > [aria-pressed='true'] {
      background: ${t.colors.core.status.translucent.accent};
    }
  `}
`;

/** 멘션 후보. 방향키로 고른 사람은 바탕으로 표시한다. */
export const MentionButton = styled(MenuButton)`
  ${({ theme: t }) => css`
    box-sizing: border-box;
    width: 100%;
    padding: ${t.spacing[200]};
    border-radius: ${t.radius.m};

    &[aria-selected='true'] {
      background: ${t.colors.components.interaction.hover};
    }
  `}
`;

export const EmojiGrid = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: ${t.spacing[100]};

    ${mobile} {
      grid-template-columns: repeat(7, minmax(0, 1fr));

      > button {
        height: 44px;
      }
    }

    > button {
      ${interactive(t, { radius: 'm' })}
      ${resetButton}
      height: 36px;
      border-radius: ${t.radius.m};
      font-size: 24px;
      text-align: center;
    }
    > [aria-pressed='true'] {
      background: ${t.colors.core.status.translucent.accent};
    }
  `}
`;

/* ---------- 옆 패널 ---------- */

export const PersonRow = styled.li`
  ${({ theme: t }) => css`
    position: relative;
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[200]} 0;
    border-bottom: 1px solid ${t.colors.core.line};

    &:last-child {
      border-bottom: 0;
    }
  `}
`;

export const PhotoGrid = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: ${t.spacing[200]};

    > button {
      ${interactive(t, { radius: 'm' })}
      ${resetButton}
      display: grid;
      place-items: center;
      height: 84px;
      border-radius: ${t.radius.m};
      overflow: hidden;
      background: ${t.colors.components.fill.secondary};
    }
    img {
      width: 100%;
      height: 84px;
      object-fit: cover;
    }
  `}
`;

export const Subtitle = styled.h3`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    margin: 0;
    color: ${t.colors.core.glyph.primary};
  `}
`;

/* ---------- 모바일 ---------- */

/** 상단 바 아래를 꽉 채우는 대화 화면. 메시지만 스크롤된다. */
export const MobileRoom = styled.section<{ $covered: boolean }>`
  ${({ theme: t, $covered }) => css`
    display: flex;
    flex-direction: column;
    height: calc(100dvh - 66px - env(safe-area-inset-top));
    margin: -${t.spacing[400]};
    ${
      // 크기가 남아 있어야 스크롤 위치와 읽음을 바르게 센다.
      $covered &&
      css`
        position: fixed;
        inset: 0 0 auto;
        margin: 0;
        visibility: hidden;
      `
    }

    > header {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: space-between;
      gap: ${t.spacing[300]};
      padding: 0 ${t.spacing[400]} ${t.spacing[300]};
      background: ${t.colors.background.primary};
    }
    > header > h1 {
      ${t.text.headlineStrong}
      min-width: 0;
      margin: 0;
      overflow: hidden;
      color: ${t.colors.core.glyph.primary};
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `}
`;

/** 대화 위의 업무 요약 */
export const TaskSummary = styled.div`
  flex: none;
  padding: ${({ theme }) => `${theme.spacing[400]} ${theme.spacing[400]} 0`};
`;

/** 채팅방 정보의 제목 */
export const RoomTitle = styled.div`
  ${({ theme: t }) => css`
    h1 {
      ${t.text.titleStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
    p {
      ${t.text.bodyRegular}
      margin: 0;
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;
