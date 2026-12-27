import { useState } from 'react';
import {
  useLoaderData,
  useNavigate,
  useRevalidator,
  type LoaderFunctionArgs,
} from 'react-router';
import { PageHeader, TabTitle } from '../../app/PageHeader.tsx';
import { Button } from '../../dimi-ui-kit/index.ts';
import { iconChatBubble, iconDelete } from '../../dimi-ui-kit/icons';
import {
  Breadcrumbs,
  ButtonLink,
  Card,
  NavMenu,
  NavPage,
  Stack,
  TwoColumn,
} from '../../components/ui/index.ts';
import { useMobile } from '../../lib/useMobile.ts';
import * as S from '../activities/styles.ts';
import { TaskEditForm } from './TaskEditForm.tsx';
import { TaskHead } from './TaskHead.tsx';
import {
  DeleteTaskDialog,
  FileSection,
  loadTask,
  LogSection,
  ReviewActions,
  ReviewBanner,
  SiblingSection,
  SurveySection,
  type TaskData,
} from './TaskParts.tsx';

export async function taskLoader({ params }: LoaderFunctionArgs) {
  return loadTask(params.taskId ?? '');
}

export function TaskDetailPage() {
  const data = useLoaderData<typeof taskLoader>();
  return <TaskPage key={data.task.id} data={data} />;
}

/** 업무 상세 (TSK-R2) */
function TaskPage({ data }: { data: TaskData }) {
  const { task } = data;
  const revalidator = useRevalidator();
  const navigate = useNavigate();
  const isMobile = useMobile();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const part = { data, onChanged: () => revalidator.revalidate() };

  const deleteDialog = deleting && (
    <DeleteTaskDialog
      task={task}
      onDeleted={() => navigate('/work/tasks', { replace: true })}
      onClose={() => setDeleting(false)}
    />
  );
  if (isMobile && editing)
    return (
      <>
        <NavPage onBack={() => setEditing(false)} />
        <PageHeader title="업무 수정" />
        <Card>
          <TaskEditForm
            page
            narrow
            task={task}
            onSaved={async () => {
              await part.onChanged();
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
            onDelete={() => setDeleting(true)}
          />
        </Card>
        {deleteDialog}
      </>
    );

  return (
    <>
      <TabTitle>{task.title}</TabTitle>
      <Breadcrumbs
        items={[{ label: '업무', to: '/work/tasks' }, { label: task.title }]}
      />
      <ReviewBanner task={task} />
      {editing ? (
        <Card $wide>
          <TaskEditForm
            task={task}
            onSaved={async () => {
              await part.onChanged();
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
            onDelete={() => setDeleting(true)}
          />
        </Card>
      ) : (
        <S.HeadCard as="header">
          <TaskHead data={data} />
          <S.HeadButtons>
            {task.chatRoomId && (
              <ButtonLink
                leadingIcon={isMobile ? undefined : iconChatBubble}
                to={`/work/chat/${task.chatRoomId}`}
              >
                채팅 열기
              </ButtonLink>
            )}
            <Button onClick={() => setEditing(true)}>수정</Button>
            {!isMobile && <ReviewActions {...part} />}
          </S.HeadButtons>
        </S.HeadCard>
      )}
      {isMobile ? (
        <>
          <NavMenu
            title="업무"
            items={[
              {
                icon: iconDelete,
                label: '업무 삭제',
                danger: true,
                onClick: () => setDeleting(true),
              },
            ]}
          />
          <LogSection {...part} />
          <FileSection {...part} />
          <SiblingSection data={data} withSurveys />
          <ReviewActions {...part} bar />
        </>
      ) : (
        <TwoColumn $aside="380px">
          <LogSection {...part} />
          <Stack>
            <SiblingSection data={data} />
            <FileSection {...part} />
            <SurveySection data={data} />
          </Stack>
        </TwoColumn>
      )}
      {deleteDialog}
    </>
  );
}
