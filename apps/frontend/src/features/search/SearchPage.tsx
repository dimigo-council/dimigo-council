import { useEffect, useState } from 'react';
import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import styled, { css } from 'styled-components';
import { useIsCouncil, type Mode } from '../../app/mode.ts';
import { PageHeader } from '../../app/PageHeader.tsx';
import { Badge, Button, Input } from '../../dimi-ui-kit/index.ts';
import { iconSearch } from '../../dimi-ui-kit/icons';
import {
  Buttons,
  Card,
  CardHead,
  ChipSelect,
  EmptyState,
  FilterChips,
  List,
  RowLink,
} from '../../components/ui/index.ts';
import { api, type Page } from '../../lib/api.ts';
import { addDays, formatShortDate, today } from '../../lib/date.ts';
import { mobile, useMobile } from '../../lib/useMobile.ts';
import { useQueryParams } from '../../lib/useParams.ts';
import { listRooms } from '../chat/api.ts';
import { listDepartments } from '../members/api.ts';

/** 통합 검색 (백엔드 /search, 기능 명세서 5.11) */

const searchTypes = [
  '활동',
  '업무',
  '설문',
  '질의',
  '활동 기록',
  '채팅 메시지',
  '일정',
] as const;
type SearchType = (typeof searchTypes)[number];

interface SearchResult {
  type: SearchType;
  id: number | string;
  /** 채팅 메시지에는 없다 */
  title: string | null;
  /** 찾은 말이 들어 있는 부분. 제목에만 있으면 null */
  snippet: string | null;
  at: string;
  /** 채팅 메시지의 채팅방 */
  roomId: number | null;
}

/** 기간 필터: 오늘까지 며칠 */
const periods = { '7': '최근 1주', '30': '최근 1개월', '180': '최근 6개월' };

const PAGE = 20;

async function load(request: Request, mode: Mode) {
  const params = new URL(request.url).searchParams;
  const q = params.get('q')?.trim() ?? '';
  const departments = await listDepartments();
  if (!q) return { departments, page: null, rooms: {} };
  const days = Number(params.get('period'));
  const page = await api<Page<SearchResult> & { types: SearchType[] }>(
    '/search',
    {
      query: {
        q,
        mode,
        type: searchTypes.find((type) => type === params.get('type')),
        departmentId: Number(params.get('department')) || undefined,
        from: days > 0 ? addDays(today(), -days) : undefined,
        pageSize: Math.min(100, Number(params.get('size')) || PAGE),
      },
    },
  );
  const rooms: Record<number, string> = {};
  if (page.items.some((item) => item.type === '채팅 메시지'))
    for (const room of await listRooms()) rooms[room.id] = room.title;
  return { departments, page, rooms };
}

export const searchLoader = ({ request }: LoaderFunctionArgs) =>
  load(request, 'visitor');
export const councilSearchLoader = ({ request }: LoaderFunctionArgs) =>
  load(request, 'council');

function pathOf({ type, id, roomId }: SearchResult, base: string) {
  switch (type) {
    case '활동':
      return `${base}/activities/${id}`;
    case '설문':
      return `${base}/surveys/${id}`;
    case '질의':
      return `${base}/inquiries?id=${id}`;
    case '활동 기록':
      return `${base}/records/${encodeURIComponent(id)}`;
    case '업무':
      return `/work/tasks/${id}`;
    case '채팅 메시지':
      return `/work/chat/${roomId}?message=${id}`;
    case '일정':
      return `/work/calendar?event=${id}`;
  }
}

const Result = styled.li`
  ${({ theme: t }) => css`
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: ${t.spacing[50]} ${t.spacing[400]};
    padding: ${t.spacing[400]} 0;
    border-bottom: 1px solid ${t.colors.core.line};
    overflow-wrap: anywhere;

    &:first-child {
      padding-top: 0;
    }
    &:last-child {
      padding-bottom: 0;
      border-bottom: 0;
    }
    /* 줄마다 위아래 12. 카드와의 간격은 List가 맞춘다. */
    ${mobile} {
      gap: ${t.spacing[100]} ${t.spacing[200]};

      &:nth-child(n) {
        padding-block: ${t.spacing[300]};
      }
    }
    > time {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    > h2,
    > p {
      grid-column: 1 / -1;
      margin: 0;
    }
    > h2 {
      ${t.text.bodyStrong}
      color: ${t.colors.core.glyph.primary};
    }
    > p {
      ${t.text.calloutRegular}
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

/** 모바일에서는 결과가 없을 때 카드를 그리지 않는다. */
const Results = styled(Card)<{ $empty: boolean }>`
  ${mobile} {
    ${({ $empty }) => $empty && 'border: 0; background: none;'}
  }
`;

/** 검색 (SCH-R1, SCH-R2) */
export function SearchPage() {
  const { departments, page, rooms } = useLoaderData<typeof searchLoader>();
  const base = useIsCouncil() ? '/work' : '';
  const isMobile = useMobile();
  const [params, setParams] = useQueryParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const [searched, setSearched] = useState(q);
  // 주소가 바뀌면(뒤로 가기) 입력칸도 맞춘다.
  if (searched !== q) {
    setSearched(q);
    if (text.trim() !== q) setText(q);
  }

  useEffect(() => {
    const next = text.trim();
    if (next === q) return;
    const timer = setTimeout(() => {
      setSearched(next);
      setParams({ q: next || null, size: null });
    }, 300);
    return () => clearTimeout(timer);
    // setParams는 렌더마다 새로 만들어진다.
  }, [text, q]);

  // 유형은 현재 모드에서 찾을 수 있는 것만 보여준다.
  const types = searchTypes.filter((type) =>
    page
      ? page.types.includes(type)
      : base || !['업무', '채팅 메시지', '일정'].includes(type),
  );
  const items = ['전체', ...types].map((value) => ({ value, label: value }));

  return (
    <>
      <PageHeader title="검색" tabTitle={q ? `${q} 검색` : '검색'} />
      <Input
        type="search"
        autoFocus
        leadingIcon={iconSearch}
        aria-label="찾을 말"
        placeholder="찾을 말을 적어 주세요"
        maxLength={80}
        value={text}
        onClear={() => setText('')}
        onChange={(event) => setText(event.target.value)}
      />
      <CardHead>
        <FilterChips
          aria-label="유형"
          value={params.get('type') ?? '전체'}
          onChange={(type) =>
            setParams({ type: type === '전체' ? null : type, size: null })
          }
          items={items}
        />
        <Buttons>
          <ChipSelect
            aria-label="부서"
            value={params.get('department') ?? ''}
            onChange={(event) =>
              setParams({ department: event.target.value || null, size: null })
            }
          >
            <option value="">{isMobile ? '부서' : '부서 전체'}</option>
            {departments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </ChipSelect>
          <ChipSelect
            aria-label="기간"
            value={params.get('period') ?? ''}
            onChange={(event) =>
              setParams({ period: event.target.value || null, size: null })
            }
          >
            <option value="">{isMobile ? '기간' : '기간 전체'}</option>
            {Object.entries(periods).map(([days, label]) => (
              <option key={days} value={days}>
                {label}
              </option>
            ))}
          </ChipSelect>
        </Buttons>
      </CardHead>
      <Results $empty={!page || page.items.length === 0}>
        {!page ? (
          <EmptyState icon={iconSearch}>
            제목이나 내용에 들어 있는 말로 찾을 수 있어요.
          </EmptyState>
        ) : page.items.length === 0 ? (
          <EmptyState icon={iconSearch} title="검색 결과가 없어요">
            검색어를 바꾸거나 필터를 풀어 보세요.
          </EmptyState>
        ) : (
          <List aria-label="검색 결과">
            {page.items.map((item) => (
              <Result key={`${item.type}-${item.id}`}>
                <div>
                  <Badge size="small">{item.type}</Badge>
                </div>
                <time dateTime={item.at}>{formatShortDate(item.at)}</time>
                <h2>
                  <RowLink to={pathOf(item, base)}>
                    {item.title ??
                      (item.roomId === null ? null : rooms[item.roomId]) ??
                      '채팅'}
                  </RowLink>
                </h2>
                {item.snippet && <p>{item.snippet}</p>}
              </Result>
            ))}
          </List>
        )}
      </Results>
      {page && page.total > page.items.length && page.items.length < 100 && (
        <Buttons>
          <Button
            onClick={() =>
              setParams({ size: String(page.items.length + PAGE) })
            }
          >
            더보기
          </Button>
        </Buttons>
      )}
    </>
  );
}
