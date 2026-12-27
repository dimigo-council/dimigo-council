import { useEffect, useRef } from 'react';
import { useLocation, useRevalidator } from 'react-router';
import { useQueryParams } from '../../lib/useParams.ts';
import type { Inquiry } from './api.ts';

/**
 * 주소의 ?id=128이 가리키는 질의. 알림으로 방금 들어온 질의처럼 불러 둔 목록에 없으면
 * 한 번 다시 불러오고, 그래도 없으면 missing이다.
 */
export function useSelectedInquiry(inquiries: Inquiry[]) {
  const [params] = useQueryParams();
  const { pathname } = useLocation();
  const revalidator = useRevalidator();
  const id = Number(params.get('id')) || null;
  const selected = inquiries.find((inquiry) => inquiry.id === id);
  const asked = useRef<number | null>(null);
  const absent = id !== null && !selected;

  useEffect(() => {
    if (!absent || asked.current === id) return;
    asked.current = id;
    void revalidator.revalidate();
  }, [absent, id, revalidator]);

  /** 그 질의를 펼치는 주소. null이면 접는다. */
  const linkTo = (next: number | null) => {
    const query = new URLSearchParams(params);
    if (next === null) query.delete('id');
    else query.set('id', String(next));
    return `${pathname}?${query}`;
  };
  return {
    selected,
    missing: absent && revalidator.state === 'idle',
    linkTo,
  };
}
