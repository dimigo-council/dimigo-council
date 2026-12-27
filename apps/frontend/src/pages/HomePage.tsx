import { useLoaderData } from 'react-router';
import { PageHeader } from '../app/PageHeader.tsx';
import { useSession } from '../app/session.ts';
import { Badge } from '../dimi-ui-kit/index.ts';
import { iconAdd } from '../dimi-ui-kit/icons';
import {
  ButtonLink,
  Card,
  CardHead,
  CardTitle,
  EmptyState,
  ItemRow,
  List,
  ListRow,
  MoreLink,
  Stack,
  statusTone,
  TwoColumn,
} from '../components/ui/index.ts';
import { ActivityStatusCard } from '../features/activities/ActivityStatusCard.tsx';
import { listActivities } from '../features/activities/api.ts';
import { listInquiries, type Inquiry } from '../features/inquiries/api.ts';
import { listSurveys } from '../features/surveys/api.ts';
import { UrgentSurveyCard } from '../features/surveys/UrgentSurveyCard.tsx';
import { api } from '../lib/api.ts';
import { formatShortDate } from '../lib/date.ts';
import { useMobile } from '../lib/useMobile.ts';

export async function homeLoader() {
  const [counts, activities, surveys, inquiries] = await Promise.all([
    api<{ openSurveyCount: number; answeredInquiryCount: number }>(
      '/home/student',
    ),
    listActivities({ mode: 'visitor', hideOnHold: true }),
    listSurveys({ mode: 'visitor' }),
    listInquiries({ mode: 'visitor', mine: true }),
  ]);
  return { counts, activities, surveys, inquiries };
}

/** HOM-01: 0개인 항목은 말하지 않는다. */
function summaryOf(surveys: number, answers: number) {
  if (surveys && answers)
    return `참여할 수 있는 설문이 ${surveys}개 있고, 내 질의 ${answers}건에 답변이 달렸어요.`;
  if (surveys) return `참여할 수 있는 설문이 ${surveys}개 있어요.`;
  if (answers) return `내 질의 ${answers}건에 답변이 달렸어요.`;
  return '학생회에 궁금한 점이나 제안할 점이 있다면 질의를 남겨 주세요!';
}

/** 방문자 홈 (HOM-01~04) */
export function HomePage() {
  const { counts, activities, surveys, inquiries } =
    useLoaderData<typeof homeLoader>();
  const { name } = useSession();
  const isMobile = useMobile();
  return (
    <>
      <PageHeader
        title={`안녕하세요, ${name}님`}
        tabTitle="홈"
        smallDescription
        description={summaryOf(
          counts.openSurveyCount,
          counts.answeredInquiryCount,
        )}
        actions={
          <ButtonLink
            theme="accent"
            variant="primary"
            leadingIcon={isMobile ? undefined : iconAdd}
            to="/inquiries/new"
          >
            질의하기
          </ButtonLink>
        }
      />
      {isMobile ? (
        <>
          <UrgentSurveyCard surveys={surveys} />
          <MyInquiries inquiries={inquiries} />
          <ActivityStatusCard activities={activities} base="/activities" />
        </>
      ) : (
        <TwoColumn>
          <ActivityStatusCard activities={activities} base="/activities" />
          <Stack>
            <UrgentSurveyCard surveys={surveys} />
            <MyInquiries inquiries={inquiries} />
          </Stack>
        </TwoColumn>
      )}
    </>
  );
}

/** 내 질의 (HOM-04) */
function MyInquiries({ inquiries }: { inquiries: Inquiry[] }) {
  const isMobile = useMobile();
  return (
    <Card aria-labelledby="my-inquiries-title">
      <Stack $gap={300}>
        <CardHead>
          <CardTitle id="my-inquiries-title">내 질의</CardTitle>
          <MoreLink to="/inquiries?mine">질문과 건의</MoreLink>
        </CardHead>
        {inquiries.length > 0 ? (
          <List>
            {inquiries.slice(0, 3).map((inquiry) => {
              const to = `/inquiries?mine&id=${inquiry.id}`;
              const department =
                inquiry.department?.name ??
                (inquiry.status === '접수' && '담당자 배정 대기');
              const date = formatShortDate(inquiry.submittedAt);
              const badge = (
                <Badge theme={statusTone.inquiry[inquiry.status]}>
                  {inquiry.status}
                </Badge>
              );
              return isMobile ? (
                <ListRow
                  key={inquiry.id}
                  title={inquiry.title}
                  to={to}
                  badges={badge}
                  meta={department || undefined}
                  date={<time dateTime={inquiry.submittedAt}>{date}</time>}
                />
              ) : (
                <ItemRow
                  key={inquiry.id}
                  title={inquiry.title}
                  text={[department, date].filter(Boolean).join(' · ')}
                  to={to}
                  aside={badge}
                />
              );
            })}
          </List>
        ) : (
          <EmptyState compact>아직 보낸 질의가 없어요.</EmptyState>
        )}
      </Stack>
    </Card>
  );
}
