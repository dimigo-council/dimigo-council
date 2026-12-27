import { useState } from 'react';
import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import styled, { css } from 'styled-components';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useBasePath } from '../../app/mode.ts';
import { IconButton, Input } from '../../dimi-ui-kit/index.ts';
import { iconDownload, iconSearch } from '../../dimi-ui-kit/icons';
import {
  Breadcrumbs,
  Card,
  CardHead,
  EmptyState,
  List,
  ListRow,
  Note,
  Stack,
} from '../../components/ui/index.ts';
import { formatFullDate, formatShortDate } from '../../lib/date.ts';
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
            {visible.map((record) => (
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
            ))}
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

/** PDF 열람 (ACT-R2) */
export function RecordViewerPage() {
  const record = useLoaderData<typeof recordLoader>();
  const base = useBasePath();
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
                onClick={() => saveAs(record.file, `${record.title}.pdf`)}
              />
            </CardHead>
            <iframe src={record.file} title={`${record.title} PDF`} />
          </Stack>
        </Stack>
      </Viewer>
    </>
  );
}
