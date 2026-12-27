/* 업무 상세와 채팅 옆 업무 창이 함께 쓰는 조각 */
import { useState, type FormEvent, type ReactNode } from 'react';
import styled, { css } from 'styled-components';
import {
  Badge,
  Banner,
  Button,
  Dropdown,
  Icon,
  Input,
  Timeline,
} from '../../dimi-ui-kit/index.ts';
import {
  iconArrowForwardIos,
  iconArticle,
  iconAssignment,
} from '../../dimi-ui-kit/icons';
import {
  ActionBar,
  Card,
  CardHead,
  CardTitle,
  ConfirmDialog,
  Dialog,
  EmptyState,
  FieldGroup,
  ItemRow,
  List,
  Note,
  Stack,
  statusTone,
  TextArea,
  TextButtonLink,
} from '../../components/ui/index.ts';
import { useSession } from '../../app/session.ts';
import { formatShortDate } from '../../lib/date.ts';
import { numberWithNeun } from '../../lib/korean.ts';
import { nameOf, numberOf } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import {
  getActivity,
  type ActivityScope,
  type AttachedFile,
} from '../activities/api.ts';
import { FilePicker } from '../files/FilePicker.tsx';
import { FileRow } from '../files/FileRow.tsx';
import {
  addTaskFiles,
  addTaskLog,
  deleteTask,
  getTask,
  listTasks,
  openStatuses,
  removeTaskFile,
  requestReview,
  reviewTask,
  taskRights,
  type OpenStatus,
  type Task,
  type TaskDetail,
} from './api.ts';

export interface TaskData {
  task: TaskDetail;
  /** 연결된 활동의 공개 범위. 전체 공개면 진행 기록이 방문자에게도 보인다. */
  scope: ActivityScope | null;
  /** 이 업무를 포함한 연결된 활동의 업무 */
  siblings: Task[];
}

export async function loadTask(id: string | number): Promise<TaskData> {
  const task = await getTask(id);
  if (!task.activity) return { task, scope: null, siblings: [] };
  const [activity, siblings] = await Promise.all([
    getActivity(task.activity.id),
    listTasks({ activityId: task.activity.id }),
  ]);
  return { task, scope: activity.scope, siblings };
}

export interface PartProps {
  data: TaskData;
  /** 바꾼 뒤 업무를 다시 불러온다 */
  onChanged: () => Promise<unknown>;
  /** 채팅 옆 업무 창: 카드 없이 좁게 그린다 */
  narrow?: boolean;
}

const Plain = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[200]};
  min-width: 0;
`;

const SmallTitle = styled.h3`
  ${({ theme: t }) => css`
    ${t.text.bodyStrong}
    margin: 0;
    color: ${t.colors.core.glyph.primary};
  `}
`;

/** 제목이 있는 묶음. 상세 화면에서는 카드, 업무 창에서는 테두리 없는 구역이다. */
function Section({
  title,
  aside,
  narrow = false,
  wide = false,
  children,
}: {
  title: string;
  aside?: ReactNode;
  narrow?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  if (narrow)
    return (
      <Plain>
        <CardHead>
          <SmallTitle>{title}</SmallTitle>
          {aside}
        </CardHead>
        {children}
      </Plain>
    );
  return (
    <Card $wide={wide}>
      <Stack $gap={wide ? 550 : 300}>
        <CardHead>
          <CardTitle>{title}</CardTitle>
          {aside}
        </CardHead>
        {children}
      </Stack>
    </Card>
  );
}

const publicNote = ({ task, scope }: TaskData, what: string) =>
  task.activity &&
  scope === '전체 공개' &&
  `활동 ${numberWithNeun(numberOf(task.activity.id))} 전체 공개예요. ${what} 방문자에게도 보여요.`;

/* ---------- 완료 검토 (TSK-U2) ---------- */

type OpenDialog = 'request' | 'sendBack' | 'complete' | null;

/** 지금 할 수 있는 검토 버튼과 그 창 */
export function ReviewActions({
  data,
  onChanged,
  bar = false,
}: PartProps & {
  /** 모바일 업무 상세: 화면 아래에 붙은 버튼 줄로 그린다 */
  bar?: boolean;
}) {
  const { task } = data;
  const rights = taskRights(task, useSession());
  const [open, setOpen] = useState<OpenDialog>(null);
  const { busy, error, setError, run } = useAction();
  const show = (dialog: OpenDialog) => {
    setError('');
    setOpen(dialog);
  };
  const submit = async (action: () => Promise<unknown>) => {
    const ok = await run(async () => {
      await action();
      await onChanged();
    });
    if (ok) setOpen(null);
  };
  const dialog = { data, busy, error, submit, onClose: () => setOpen(null) };

  const buttons = (
    <>
      {rights.requestReview && (
        <Button
          {...(bar && { theme: 'accent', variant: 'primary' })}
          onClick={() => show('request')}
        >
          {bar ? '검토 요청하기' : '검토 요청'}
        </Button>
      )}
      {rights.sendBack && (
        <Button onClick={() => show('sendBack')}>보완 요청</Button>
      )}
      {rights.complete && (
        <Button
          theme="accent"
          variant="primary"
          onClick={() => show('complete')}
        >
          완료
        </Button>
      )}
    </>
  );
  const any = rights.requestReview || rights.sendBack || rights.complete;

  return (
    <>
      {bar ? any && <ActionBar>{buttons}</ActionBar> : buttons}
      {open === 'request' && <RequestDialog {...dialog} />}
      {open === 'sendBack' && <SendBackDialog {...dialog} />}
      {open === 'complete' && (
        <ConfirmDialog
          title="업무를 완료할까요?"
          confirmLabel="완료"
          busy={busy}
          error={error}
          onConfirm={() =>
            void submit(() => reviewTask(task.id, { decision: '완료' }))
          }
          onClose={() => setOpen(null)}
        >
          담당자에게 완료를 확인했다고 알려요.
        </ConfirmDialog>
      )}
    </>
  );
}

interface ReviewDialogProps {
  data: TaskData;
  busy: boolean;
  error: string;
  submit: (action: () => Promise<unknown>) => Promise<void>;
  onClose: () => void;
}

function RequestDialog({
  data,
  busy,
  error,
  submit,
  onClose,
}: ReviewDialogProps) {
  const { task } = data;
  const [summary, setSummary] = useState('');
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [tried, setTried] = useState(false);
  const note = publicNote(data, '결과 요약이');
  return (
    <Dialog
      title="검토 요청"
      description={`검토자 ${nameOf(task.reviewer)}님에게 알림을 보내요.`}
      submitLabel="검토 요청하기"
      submitProps={{ disabled: busy }}
      error={error}
      onSubmit={() => {
        setTried(true);
        if (!summary.trim()) return;
        void submit(() =>
          requestReview(task.id, {
            summary: summary.trim(),
            fileIds: files.map((file) => file.id),
          }),
        );
      }}
      onClose={onClose}
    >
      <TextArea
        label="결과 요약"
        required
        autoFocus
        maxLength={1000}
        placeholder="무엇을 마쳤는지 적어 주세요"
        value={summary}
        error={tried && !summary.trim() ? '결과 요약을 적어 주세요.' : ''}
        onChange={(event) => setSummary(event.target.value)}
      />
      <FieldGroup label="근거 자료">
        {() => (
          <Stack $gap={200}>
            {files.length > 0 && (
              <List>
                {files.map((file) => (
                  <FileRow
                    key={file.id}
                    file={file}
                    onRemove={() =>
                      setFiles(files.filter((item) => item.id !== file.id))
                    }
                  />
                ))}
              </List>
            )}
            <div>
              <FilePicker
                onUploaded={(uploaded) =>
                  setFiles((current) => [...current, ...uploaded])
                }
              />
            </div>
          </Stack>
        )}
      </FieldGroup>
      {note && <Note>{note}</Note>}
    </Dialog>
  );
}

function SendBackDialog({
  data,
  busy,
  error,
  submit,
  onClose,
}: ReviewDialogProps) {
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const note = publicNote(data, '사유가');
  return (
    <Dialog
      title="보완 요청"
      description="업무가 진행 중으로 돌아가고 담당자에게 알림을 보내요."
      submitLabel="보완 요청하기"
      submitProps={{ disabled: busy }}
      error={error}
      onSubmit={() => {
        setTried(true);
        if (!reason.trim()) return;
        void submit(() =>
          reviewTask(data.task.id, {
            decision: '보완 요청',
            reason: reason.trim(),
          }),
        );
      }}
      onClose={onClose}
    >
      <TextArea
        label="보완 사유"
        required
        autoFocus
        maxLength={1000}
        placeholder="어떤 점을 고쳐야 하는지 적어 주세요"
        value={reason}
        error={tried && !reason.trim() ? '보완 사유를 적어 주세요.' : ''}
        onChange={(event) => setReason(event.target.value)}
      />
      {note && <Note>{note}</Note>}
    </Dialog>
  );
}

/** 검토자에게 보이는 안내 */
export function ReviewBanner({ task }: { task: Task }) {
  const rights = taskRights(task, useSession());
  if (!rights.complete) return null;
  return (
    <Banner title={`${nameOf(task.assignee, '담당자')}님이 검토를 요청했어요`}>
      결과를 확인하고 완료하거나 보완을 요청해 주세요.
    </Banner>
  );
}

/** 업무 삭제 (TSK-D1) */
export function DeleteTaskDialog({
  task,
  onDeleted,
  onClose,
}: {
  task: Task;
  onDeleted: () => unknown;
  onClose: () => void;
}) {
  const { busy, error, run } = useAction('업무를 지우지 못했어요.');
  return (
    <ConfirmDialog
      danger
      title="업무를 삭제할까요?"
      confirmLabel="삭제하기"
      busy={busy}
      error={error}
      onConfirm={() =>
        void run(async () => {
          await deleteTask(task.id);
          await onDeleted();
        })
      }
      onClose={onClose}
    >
      진행 기록과 업무 채팅방도 함께 지워지고 되돌릴 수 없어요. 활동의 추진
      이력에 추가된 기록은 남아요.
    </ConfirmDialog>
  );
}

/* ---------- 진행 기록 ---------- */

const LogForm = styled.form<{ $columns: string }>`
  display: grid;
  grid-template-columns: ${({ $columns }) => $columns};
  gap: ${({ theme }) => theme.spacing[200]};
`;

export function LogTimeline({ task }: { task: TaskDetail }) {
  return (
    <Timeline
      items={task.logs.map((log, index) => ({
        id: String(log.id),
        state: index === task.logs.length - 1 ? 'current' : 'done',
        date: <time dateTime={log.at}>{formatShortDate(log.at)}</time>,
        badge: log.kind,
        title: log.text,
      }))}
    />
  );
}

export function LogSection({ data, onChanged, narrow }: PartProps) {
  const { task } = data;
  const rights = taskRights(task, useSession());
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<OpenStatus | null>(null);
  const { busy, error, run } = useAction('기록을 추가하지 못했어요.');
  const isMobile = useMobile();
  const note = publicNote(data, '기록이');
  const status = picked ?? task.status;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    const ok = await run(async () => {
      await addTaskLog(task.id, {
        text: text.trim(),
        ...(picked && picked !== task.status && { status: picked }),
      });
      await onChanged();
    });
    if (!ok) return;
    setText('');
    setPicked(null);
  };

  return (
    <Section title="진행 기록" wide narrow={narrow}>
      <LogTimeline task={task} />
      <Stack $gap={200}>
        <LogForm
          $columns={
            narrow
              ? 'minmax(0, 1fr)'
              : isMobile
                ? rights.changeStatus
                  ? '120px minmax(0, 1fr)'
                  : 'minmax(0, 1fr)'
                : `${rights.changeStatus ? '140px ' : ''}minmax(0, 1fr) auto`
          }
          aria-label="기록 추가"
          onSubmit={(event) => void onSubmit(event)}
        >
          {rights.changeStatus && (
            <Dropdown
              aria-label="상태"
              value={status}
              onChange={(event) => setPicked(event.target.value as OpenStatus)}
            >
              {openStatuses.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </Dropdown>
          )}
          <Input
            aria-label="바뀐 내용"
            placeholder={
              narrow
                ? '바뀐 내용을 적어 주세요'
                : '바뀐 내용을 한 줄로 적어 주세요'
            }
            maxLength={200}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {isMobile && !narrow && note && (
            <Note style={{ gridColumn: '1 / -1' }}>{note}</Note>
          )}
          <Button
            type="submit"
            disabled={busy || !text.trim()}
            style={isMobile && !narrow ? { gridColumn: '1 / -1' } : undefined}
          >
            {narrow || isMobile ? '기록 추가' : '기록'}
          </Button>
        </LogForm>
        {(narrow || !isMobile) && note && <Note>{note}</Note>}
        {error && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
      </Stack>
    </Section>
  );
}

/* ---------- 연결된 항목 ---------- */

export function SiblingSection({
  data,
  narrow,
  withSurveys = false,
}: Omit<PartProps, 'onChanged'> & {
  /** 활동의 설문까지 한 카드에 보인다 (모바일) */
  withSurveys?: boolean;
}) {
  const { task, siblings } = data;
  if (!task.activity) return null;
  const done = siblings.filter((item) => item.status === '완료').length;
  return (
    <Section
      title={`활동 ${numberOf(task.activity.id)}의 업무${withSurveys ? '와 설문' : ''}`}
      narrow={narrow}
      aside={
        <Note as="span">
          {done} / {siblings.length} 완료
        </Note>
      }
    >
      <List>
        {siblings.map((item) => (
          <ItemRow
            key={item.id}
            icon={iconAssignment}
            title={item.title}
            text={nameOf(item.assignee, '담당자 없음')}
            to={item.id === task.id ? undefined : `/work/tasks/${item.id}`}
            aside={
              <Badge theme={statusTone.task[item.status]}>{item.status}</Badge>
            }
          />
        ))}
        {withSurveys &&
          task.activitySurveys.map((survey) => (
            <ItemRow
              key={`survey-${survey.id}`}
              icon={iconArticle}
              title={survey.title}
              text="설문"
              to={`/work/surveys/${survey.id}/results`}
              aside={<Icon icon={iconArrowForwardIos} size={16} />}
            />
          ))}
      </List>
    </Section>
  );
}

/** 첨부 자료. 업무 참여자가 아니면 보이지 않는다. */
export function FileSection({ data, onChanged, narrow }: PartProps) {
  const { task } = data;
  const { error, run } = useAction('첨부 자료를 바꾸지 못했어요.');
  if (!task.attachments) return null;
  return (
    <Section
      title="첨부 자료"
      narrow={narrow}
      aside={
        <FilePicker
          text
          onUploaded={(files) =>
            void run(async () => {
              await addTaskFiles(
                task.id,
                files.map((file) => file.id),
              );
              await onChanged();
            })
          }
        />
      }
    >
      <Note>업무 참여자만 볼 수 있어요.</Note>
      {task.attachments.length > 0 ? (
        <List>
          {task.attachments.map((file) => (
            <FileRow
              key={file.id}
              file={file}
              onRemove={() =>
                void run(async () => {
                  await removeTaskFile(task.id, file.id);
                  await onChanged();
                })
              }
            />
          ))}
        </List>
      ) : (
        <EmptyState compact>첨부한 자료가 없어요.</EmptyState>
      )}
      {error && (
        <Banner theme="negative" role="alert">
          {error}
        </Banner>
      )}
    </Section>
  );
}

export function SurveySection({ data, narrow }: Omit<PartProps, 'onChanged'>) {
  const { activitySurveys } = data.task;
  if (activitySurveys.length === 0) return null;
  return (
    <Section title="연결된 설문" narrow={narrow}>
      <List>
        {activitySurveys.map((survey) => (
          <ItemRow
            key={survey.id}
            icon={iconAssignment}
            title={survey.title}
            asideAction
            aside={
              <TextButtonLink
                size="small"
                to={`/work/surveys/${survey.id}/results`}
                aria-label={`${survey.title} 바로가기`}
              >
                바로가기
              </TextButtonLink>
            }
          />
        ))}
      </List>
    </Section>
  );
}
