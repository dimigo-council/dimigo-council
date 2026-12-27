import { Link } from 'react-router';
import styled, { css } from 'styled-components';
import { Icon, textButtonStyles } from '../dimi-ui-kit/index.ts';
import { iconLink } from '../dimi-ui-kit/icons';
import { BrandLogo } from './BrandMark.tsx';
import { contentColumn } from './shell.ts';

const Footer = styled.footer`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[700]};
    padding-block: ${t.spacing[850]};
    border-top: 1px solid ${t.colors.core.line};
    background: ${t.colors.background.primary};
    color: ${t.colors.core.glyph.secondary};

    @media print {
      display: none;
    }
  `}
`;

const FooterTop = styled.div`
  ${contentColumn}
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[700]};
`;

const FooterDivider = styled.hr`
  ${contentColumn}
  height: 1px;
  margin-block: 0;
  border: 0;
  background: ${({ theme }) => theme.colors.core.line};
`;

const FooterInfo = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: ${t.spacing[400]};
    min-width: 0;

    > div {
      display: grid;
      gap: ${t.spacing[100]};
      ${t.text.footnoteRegular}
    }
    p {
      margin: 0;
    }
    p:last-child {
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

const FooterLinks = styled.nav`
  ${({ theme: t }) => css`
    display: grid;
    align-content: start;
    gap: ${t.spacing[300]};
    ${t.text.footnoteRegular}

    > h2 {
      ${t.text.footnoteStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
    > div {
      display: grid;
      justify-items: start;
      gap: ${t.spacing[100]};
    }
    a {
      ${textButtonStyles(t, { size: 'small' })}
    }
  `}
`;

const FooterBottom = styled.div`
  ${({ theme: t }) => css`
    ${contentColumn}
    ${t.text.captionRegular}
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${t.spacing[300]};
    color: ${t.colors.core.glyph.secondary};

    > nav {
      display: flex;
      gap: ${t.spacing[400]};
    }
    a {
      ${textButtonStyles(t, { size: 'small' })}
    }
  `}
`;

// TODO: 관련 사이트 주소는 학생회에 확인한다.
const relatedSites = [
  { label: '한국디지털미디어고등학교', href: 'https://www.dimigo.hs.kr' },
  { label: '디미고인', href: 'https://dimigo.in' },
  { label: '디미위키', href: 'https://dimigo.wiki' },
];

/** FOT-01~03 */
export function SiteFooter() {
  return (
    <Footer>
      <FooterTop>
        <FooterInfo>
          <BrandLogo label="한국디지털미디어고등학교 학생자치회" />
          <div>
            <p>한국디지털미디어고등학교 25대 학생자치회 / 제작: 조원(24HD)</p>
            <p>문의: me@trillion-won.com</p>
          </div>
        </FooterInfo>
        <FooterLinks aria-labelledby="related-sites">
          <h2 id="related-sites">관련 사이트</h2>
          <div>
            {relatedSites.map((site) => (
              <a
                key={site.href}
                href={site.href}
                target="_blank"
                rel="noreferrer"
              >
                {site.label}
                <Icon icon={iconLink} size={16} />
              </a>
            ))}
          </div>
        </FooterLinks>
      </FooterTop>
      <FooterDivider />
      <FooterBottom>
        <span>
          © 2026. Korea Digital Media High School Student Council. All rights
          reserved.
        </span>
        <nav aria-label="약관">
          <Link to="/privacy">개인정보처리방침</Link>
          <Link to="/terms">이용약관</Link>
        </nav>
      </FooterBottom>
    </Footer>
  );
}
