/* 앱 셸 공용 조각 (AppLayout과 셸 바깥 단독 화면). */
import styled, { createGlobalStyle, css } from 'styled-components';

export const AppGlobalStyle = createGlobalStyle`
  html,
  body {
    overflow-x: clip;
  }

  /* 창이 열려 있는 동안 뒤 화면은 움직이지 않는다. */
  html:has(dialog[open]) {
    overflow: hidden;
    scrollbar-gutter: stable;
  }

  main:focus {
    outline: none;
  }

  /* 지우기 버튼은 KIT의 Input이 그린다. */
  input[type='search']::-webkit-search-cancel-button {
    display: none;
  }
`;

/** 한국어는 어절 단위로 줄바꿈하고, 긴 영단어·URL만 강제로 끊는다. */
export const koreanWrap = css`
  word-break: keep-all;
  overflow-wrap: break-word;
`;

/** 본문 폭 1200 */
export const contentColumn = css`
  width: min(100% - 32px, 1200px);
  margin-inline: auto;
`;

export const SkipLink = styled.a`
  ${({ theme: t }) => css`
    position: absolute;
    top: 8px;
    left: 8px;
    z-index: 10;
    padding: 8px 12px;
    border-radius: ${t.radius.m};
    background: ${t.colors.components.fill.inverted.primary};
    color: ${t.colors.core.glyph.inverted.primary};
    ${t.text.calloutStrong}
    transform: translateY(-200%);

    &:focus-visible {
      outline: 2px solid ${t.colors.core.status.accent};
      outline-offset: 2px;
      transform: none;
    }
  `}
`;
