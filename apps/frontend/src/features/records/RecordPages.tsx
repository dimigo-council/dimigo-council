import { useState } from 'react';
import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import styled, { css } from 'styled-components';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useBasePath } from '../../app/mode.ts';
import { Button, Icon, IconButton, Input } from '../../dimi-ui-kit/index.ts';
import {
  iconArrowForwardIos,
  iconArticle,
  iconDownload,
  iconSearch,
} from '../../dimi-ui-kit/icons';
import {
  Breadcrumbs,
  Card,
  CardHead,
  EmptyState,
  ItemRow,
  List,
  ListRow,
  NavActions,
  Note,
  Stack,
} from '../../components/ui/index.ts';
import { formatFullDate, formatShortDate } from '../../lib/date.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { saveAs } from '../files/api.ts';
import { getRecord, listRecords } from './api.ts';

export const recordListLoader = listRecords;

export async function recordLoader({ params }: LoaderFunctionArgs) {
  return getRecord(params.recordId ?? '');
}

const Search = styled.div`
  width: 320px;

  @media (max-width: 600px) {
    width: 100%;
  }
`;

/** 활동 기록 목록 (ACT-R1) */
export function RecordListPage() {
  const records = useLoaderData<typeof recordListLoader>();
  const base = useBasePath();
  const isMobile = useMobile();
  const [query, setQuery] = useState('');
  const keyword = query.trim().toLowerCase();
  const visible = records.filter((record) =>
    record.title.toLowerCase().includes(keyword),
  );

  return (
    <>
      <PageHeader
        title="활동 기록"
        actions={
          <Search>
            <Input
              type="search"
              leadingIcon={iconSearch}
              aria-label="활동 기록 찾기"
              placeholder="기록 제목으로 검색"
              value={query}
              onClear={() => setQuery('')}
              onChange={(event) => setQuery(event.target.value)}
            />
          </Search>
        }
      />
      <Card>
        {visible.length > 0 ? (
          <List aria-label="활동 기록 목록">
            {visible.map((record) =>
              isMobile ? (
                <ItemRow
                  key={record.id}
                  icon={iconArticle}
                  title={record.title}
                  text={formatFullDate(record.publishedAt)}
                  to={base(`/records/${encodeURIComponent(record.id)}`)}
                  aside={<Icon icon={iconArrowForwardIos} size={16} />}
                />
              ) : (
                <ListRow
                  key={record.id}
                  headingLevel={2}
                  title={record.title}
                  to={base(`/records/${encodeURIComponent(record.id)}`)}
                  date={
                    <time dateTime={record.publishedAt}>
                      {formatShortDate(record.publishedAt)}
                    </time>
                  }
                />
              ),
            )}
          </List>
        ) : (
          <EmptyState>
            {keyword
              ? '찾는 기록이 없어요.'
              : '아직 게시된 활동 기록이 없어요.'}
          </EmptyState>
        )}
      </Card>
    </>
  );
}

const Viewer = styled(Card)`
  ${({ theme: t }) => css`
    padding: ${t.spacing[800]};

    @media (max-width: 600px) {
      padding: ${t.spacing[400]};
    }
    iframe {
      display: block;
      width: 100%;
      height: min(80dvh, 960px);
      border: 0;
      border-radius: ${t.radius.m};
      background: ${t.colors.background.secondary};
    }
  `}
`;

const MobileFrame = styled.iframe`
  ${({ theme: t }) => css`
    box-sizing: border-box;
    width: 100%;
    height: 440px;
    border: 1px solid ${t.colors.core.outline};
    background: ${t.colors.background.primary};
  `}
`;

/** PDF 열람 (ACT-R2) */
export function RecordViewerPage() {
  const record = useLoaderData<typeof recordLoader>();
  const base = useBasePath();
  const isMobile = useMobile();
  const download = () => saveAs(record.file, `${record.title}.pdf`);
  if (isMobile)
    return (
      <>
        <NavActions>
          <IconButton
            theme="plain"
            icon={iconDownload}
            label="PDF 내려받기"
            onClick={download}
          />
        </NavActions>
        <PageHeader title={record.title} />
        <Note>
          <time dateTime={record.publishedAt}>
            {formatFullDate(record.publishedAt)}
          </time>{' '}
          게시
        </Note>
        {navigator.pdfViewerEnabled && (
          <MobileFrame src={record.file} title={`${record.title} PDF`} />
        )}
        {/* 휴대폰 브라우저는 화면 안의 PDF를 첫 쪽만 보여주거나 아예 못 보여준다. */}
        <Button
          fullWidth
          onClick={() => window.open(record.file, '_blank', 'noopener')}
        >
          PDF 전체 보기
        </Button>
      </>
    );
  return (
    <>
      <Breadcrumbs
        items={[
          { label: '활동 기록', to: base('/records') },
          { label: record.title },
        ]}
      />
      <Viewer>
        <Stack>
          <Stack $gap={200}>
            <Note>
              <time dateTime={record.publishedAt}>
                {formatFullDate(record.publishedAt)}
              </time>{' '}
              게시
            </Note>
            <PageHeader title={record.title} />
          </Stack>
          <Stack $gap={300}>
            <CardHead>
              <Note as="span">PDF</Note>
              <IconButton
                size="medium"
                icon={iconDownload}
                label="PDF 내려받기"
                onClick={download}
              />
            </CardHead>
            <iframe src={record.file} title={`${record.title} PDF`} />
          </Stack>
        </Stack>
      </Viewer>
    </>
  );
}
