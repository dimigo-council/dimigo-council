import { useSearchParams } from 'react-router';

/**
 * 주소의 검색 매개변수를 읽고 고친다 (목록의 필터, 펼친 항목). null이면 지운다.
 * 방문 기록은 쌓지 않는다.
 */
export function useQueryParams() {
  const [params, setParams] = useSearchParams();
  const change = (patch: Record<string, string | null>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(patch)) {
          if (value === null) next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  return [params, change] as const;
}

/** 매개변수 하나를 정해진 값 가운데 하나로 읽고 쓴다. 기본값이면 주소에서 지운다. */
export function useQueryOption<T extends string>(
  key: string,
  options: readonly T[],
  fallback: T,
) {
  const [params, change] = useQueryParams();
  const value = options.find((item) => item === params.get(key)) ?? fallback;
  const setValue = (next: T) =>
    change({ [key]: next === fallback ? null : next });
  return [value, setValue] as const;
}
