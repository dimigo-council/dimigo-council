import { PageHeader } from '../app/PageHeader.tsx';
import { ButtonLink } from '../components/ui/index.ts';

export function NotFoundPage() {
  return (
    <PageHeader
      title="찾을 수 없는 화면"
      description="주소가 바뀌었거나 없는 화면이에요."
      actions={<ButtonLink to="/">홈으로 가기</ButtonLink>}
    />
  );
}
