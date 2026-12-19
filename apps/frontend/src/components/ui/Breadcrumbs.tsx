import { Link } from 'react-router';
import { Breadcrumb } from '../../dimi-ui-kit/index.ts';

export interface BreadcrumbItem {
  label: string;
  /** 없으면 지금 화면 */
  to?: string;
}

/** 상세·작성 화면 위의 경로 (설문 > 설문 참여). kit Breadcrumb에 라우터 링크를 넣은 것. */
export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <Breadcrumb
      linkAs={Link}
      items={items.map(({ label, to }) => ({ label, href: to }))}
    />
  );
}
