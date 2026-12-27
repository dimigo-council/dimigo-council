import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import styled from 'styled-components';
import { TextButton } from '../../dimi-ui-kit/index.ts';
import {
  Badge,
  Banner,
  Button,
  Control,
  Icon,
  IconButton,
  Input,
  interactive,
  resetButton,
} from '../../dimi-ui-kit/index.ts';
import {
  iconChatBubble,
  iconClose,
  iconDraft,
  iconImage,
  iconLink,
  iconPersonAdd,
  iconPlayArrow,
  iconSearch,
} from '../../dimi-ui-kit/icons';
import {
  Buttons,
  CardHead,
  CardTitle,
  ChipSelect,
  DateField,
  EmptyState,
  FieldRow,
  FilterChips,
  InfoList,
  List,
  Note,
  PersonAvatar,
  Stack,
  statusTone,
} from '../../components/ui/index.ts';
import { useSession } from '../../app/session.ts';
import { errorMessage } from '../../lib/api.ts';
import { formatMonth, formatShortDate } from '../../lib/date.ts';
import { nameOf } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { formatSize, isImage } from '../files/api.ts';
import { tagOf } from '../tasks/api.ts';
import { TaskEditForm } from '../tasks/TaskEditForm.tsx';
import {
  DeleteTaskDialog,
  FileSection,
  loadTask,
  LogSection,
  ReviewActions,
  SiblingSection,
  SurveySection,
  type TaskData,
} from '../tasks/TaskParts.tsx';
import {
  listAttachments,
  pinRoom,
  searchMessages,
  summaryOf,
  type AttachmentKind,
  type Message,
  type Room,
  type RoomAttachment,
  type RoomMember,
} from './api.ts';
import { useFileUrl } from './MessageItem.tsx';
import * as S from './styles.ts';

function PanelHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <CardHead>
      <CardTitle>{title}</CardTitle>
      <IconButton
        theme="plain"
        size="medium"
        icon={iconClose}
        label={`${title} 닫기`}
        onClick={onClose}
      />
    </CardHead>
  );
}

function ErrorBanner({ children }: { children: string }) {
  if (!children) return null;
  return (
    <Banner theme="negative" role="alert">
      {children}
    </Banner>
  );
}

const JumpButton = styled.button`
  ${({ theme }) => interactive(theme, { inset: '4px -8px', radius: 'm' })}
  ${resetButton}
  display: flex;
  flex: 1;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[300]};
  min-width: 0;
`;

/** 패널의 한 줄. 누르면 원래 메시지로 간다. */
function JumpRow({
  icon,
  title,
  text,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <S.PersonRow>
      <JumpButton type="button" onClick={onClick}>
        {icon}
        <S.TwoLines $wrap>
          <strong>{title}</strong>
          <span>{text}</span>
        </S.TwoLines>
      </JumpButton>
    </S.PersonRow>
  );
}

/* ---------- 참여자 (CHT-R6) ---------- */

export function MembersPanel({
  room,
  members,
  pinned,
  onChanged,
  onInvite,
  onChat,
  onClose,
}: {
  room: Room;
  members: RoomMember[];
  pinned: boolean;
  onChanged: () => Promise<unknown>;
  onInvite: () => void;
  /** 그 참여자와 일대일 채팅방을 연다 */
  onChat: (member: RoomMember) => void;
  onClose: () => void;
}) {
  const session = useSession();
  const { error, run } = useAction('채팅방을 고정하지 못했어요.');
  return (
    <S.SidePane aria-label="참여자">
      <PanelHead title="참여자" onClose={onClose} />
      <CardHead>
        <S.Subtitle as="span">목록 맨 위에 고정</S.Subtitle>
        <Control
          type="toggle"
          label="목록 맨 위에 고정"
          checked={pinned}
          onChange={(next) =>
            void run(async () => {
              await pinRoom(room.id, next);
              await onChanged();
            })
          }
        />
      </CardHead>
      <ErrorBanner>{error}</ErrorBanner>
      <List>
        {members.map((member) => (
          <S.PersonRow key={member.id}>
            <PersonAvatar
              size="medium"
              name={nameOf(member)}
              src={member.pictureUrl ?? undefined}
              aria-hidden="true"
            />
            <S.TwoLines>
              <strong>
                {member.name}
                {member.id === session.id && ' (나)'}
              </strong>
              <span>
                {[member.department ?? '부서 없음', member.position]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </S.TwoLines>
            {member.id !== session.id && members.length > 2 && (
              <IconButton
                theme="plain"
                size="medium"
                icon={iconChatBubble}
                label={`${member.name}님과 채팅하기`}
                onClick={() => onChat(member)}
              />
            )}
          </S.PersonRow>
        ))}
      </List>
      {room.department ? (
        <Note>부서 채팅방은 부서에 속해 있는 동안 나갈 수 없어요.</Note>
      ) : (
        <Button leadingIcon={iconPersonAdd} onClick={onInvite}>
          구성원 초대
        </Button>
      )}
    </S.SidePane>
  );
}

/* ---------- 채팅방 안 검색 (CHT-R5) ---------- */

export function SearchPanel({
  room,
  members,
  onJump,
  onClose,
}: {
  room: Room;
  members: RoomMember[];
  onJump: (id: number) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [authorId, setAuthorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [byDate, setByDate] = useState(false);
  const [size, setSize] = useState(20);
  const [found, setFound] = useState<{ items: Message[]; total: number }>();
  const [error, setError] = useState('');
  const keyword = q.trim();
  const active = Boolean(keyword || authorId || from || to);

  useEffect(() => {
    if (!active) {
      setFound(undefined);
      return;
    }
    let stale = false;
    const timer = setTimeout(() => {
      searchMessages(room.id, {
        q: keyword || undefined,
        authorId: authorId || undefined,
        from: from || undefined,
        to: to || undefined,
        pageSize: size,
      })
        .then((page) => {
          if (stale) return;
          setFound(page);
          setError('');
        })
        .catch(
          (caught: unknown) =>
            !stale && setError(errorMessage(caught, '메시지를 찾지 못했어요.')),
        );
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [room.id, active, keyword, authorId, from, to, size]);

  return (
    <S.SidePane aria-label="채팅방 안 검색">
      <PanelHead title="채팅방 안 검색" onClose={onClose} />
      <Input
        type="search"
        autoFocus
        leadingIcon={iconSearch}
        aria-label="찾을 말"
        placeholder="메시지나 파일 이름"
        value={q}
        onClear={() => setQ('')}
        onChange={(event) => setQ(event.target.value)}
      />
      <Buttons>
        <ChipSelect
          aria-label="보낸 사람"
          value={authorId}
          onChange={(event) => setAuthorId(event.target.value)}
        >
          <option value="">보낸 사람</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </ChipSelect>
        <TextButton
          size="small"
          aria-expanded={byDate}
          onClick={() => {
            setByDate(!byDate);
            setFrom('');
            setTo('');
          }}
        >
          {byDate ? '날짜 지우기' : '날짜로 찾기'}
        </TextButton>
      </Buttons>
      {byDate && (
        <FieldRow $columns={1}>
          <DateField label="시작" value={from} max={to} onChange={setFrom} />
          <DateField label="끝" value={to} min={from} onChange={setTo} />
        </FieldRow>
      )}
      <ErrorBanner>{error}</ErrorBanner>
      {found && found.items.length === 0 && (
        <EmptyState compact>찾는 메시지가 없어요.</EmptyState>
      )}
      {found && found.items.length > 0 && (
        <List>
          {found.items.map((message) => (
            <JumpRow
              key={message.id}
              icon={<Icon icon={iconChatBubble} size={24} />}
              title={summaryOf(message)}
              text={`${nameOf(message.author, '알 수 없음')} · ${formatShortDate(message.sentAt)}`}
              onClick={() => onJump(message.id)}
            />
          ))}
        </List>
      )}
      {found && found.total > found.items.length && size < 100 && (
        <Button onClick={() => setSize(Math.min(100, size + 20))}>
          더보기
        </Button>
      )}
    </S.SidePane>
  );
}

/* ---------- 모아보기 (CHT-R4) ---------- */

const kinds: { value: AttachmentKind; label: string }[] = [
  { value: 'media', label: '사진·동영상' },
  { value: 'file', label: '파일' },
  { value: 'link', label: '링크' },
];
const FILES_PAGE = 30;

export function FilesPanel({
  room,
  onJump,
  onClose,
}: {
  room: Room;
  onJump: (id: number) => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<AttachmentKind>('media');
  return (
    <S.SidePane aria-label="모아보기">
      <PanelHead title="모아보기" onClose={onClose} />
      <FilterChips
        aria-label="종류"
        value={kind}
        onChange={setKind}
        items={kinds}
      />
      <Attachments key={kind} room={room} kind={kind} onJump={onJump} />
    </S.SidePane>
  );
}

function Attachments({
  room,
  kind,
  onJump,
}: {
  room: Room;
  kind: AttachmentKind;
  onJump: (id: number) => void;
}) {
  const [items, setItems] = useState<RoomAttachment[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState<boolean>();
  const [error, setError] = useState('');
  useEffect(() => {
    let stale = false;
    listAttachments(room.id, { kind, page, pageSize: FILES_PAGE })
      .then((result) => {
        if (stale) return;
        setItems((current) =>
          page === 1 ? result.items : [...current, ...result.items],
        );
        setMore(page * FILES_PAGE < result.total);
      })
      .catch(
        (caught: unknown) =>
          !stale && setError(errorMessage(caught, '불러오지 못했어요.')),
      );
    return () => {
      stale = true;
    };
  }, [room.id, kind, page]);

  const months = Map.groupBy(items, (item) => formatMonth(item.sentAt));
  return (
    <>
      <ErrorBanner>{error}</ErrorBanner>
      {more !== undefined && items.length === 0 && (
        <EmptyState compact>
          아직 올라온 {kinds.find((item) => item.value === kind)?.label}
          {kind === 'media' ? '이' : kind === 'file' ? '이' : '가'} 없어요.
        </EmptyState>
      )}
      {[...months].map(([month, group]) => (
        <Stack key={month} $gap={300}>
          <S.Subtitle>{month}</S.Subtitle>
          {kind === 'media' ? (
            <S.PhotoGrid>
              {group.map((item) => (
                <Photo
                  key={`${item.messageId}-${item.file?.id}`}
                  item={item}
                  onClick={() => onJump(item.messageId)}
                />
              ))}
            </S.PhotoGrid>
          ) : (
            <List>
              {group.map((item) => (
                <JumpRow
                  key={`${item.messageId}-${item.file?.id ?? item.link}`}
                  icon={
                    <Icon icon={item.link ? iconLink : iconDraft} size={24} />
                  }
                  title={item.link ?? item.file?.name ?? ''}
                  text={[
                    nameOf(item.author, '알 수 없음'),
                    formatShortDate(item.sentAt),
                    item.file && formatSize(item.file.size),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onClick={() => onJump(item.messageId)}
                />
              ))}
            </List>
          )}
        </Stack>
      ))}
      {more && <Button onClick={() => setPage(page + 1)}>더보기</Button>}
    </>
  );
}

function Photo({
  item: { file },
  onClick,
}: {
  item: RoomAttachment;
  onClick: () => void;
}) {
  if (!file) return null;
  return (
    <button type="button" aria-label={file.name} onClick={onClick}>
      {isImage(file) ? (
        <Thumbnail file={file} />
      ) : (
        <Icon icon={iconPlayArrow} size={24} />
      )}
    </button>
  );
}

function Thumbnail({ file }: { file: NonNullable<RoomAttachment['file']> }) {
  const url = useFileUrl(file);
  return url ? <img src={url} alt="" /> : <Icon icon={iconImage} size={24} />;
}

/* ---------- 업무 창 (CHT-R3) ---------- */

const PanelButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[200]};

  > button {
    flex: 1 1 0;
    min-width: 0;
  }
`;

/** 업무 상세와 같은 내용. 기록 추가, 업무 수정, 완료 검토를 그 자리에서 한다. */
export function TaskPanel({
  taskId,
  onClose,
  onChanged,
}: {
  taskId: number;
  /** 업무 채팅방에 참여하기 전에는 닫을 수 없다 */
  onClose?: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const navigate = useNavigate();
  const [data, setData] = useState<TaskData>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const load = useCallback(async () => {
    try {
      setData(await loadTask(taskId));
      setError('');
    } catch (caught) {
      setError(errorMessage(caught, '업무를 불러오지 못했어요.'));
    }
  }, [taskId]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!data)
    return (
      <S.SidePane aria-label="업무" aria-busy={!error}>
        <ErrorBanner>{error}</ErrorBanner>
      </S.SidePane>
    );
  const { task } = data;
  const part = { data, narrow: true, onChanged: load };
  return (
    <S.SidePane aria-label="업무">
      <ErrorBanner>{error}</ErrorBanner>
      {editing ? (
        <TaskEditForm
          narrow
          task={task}
          onSaved={async () => {
            // 업무 제목이 바뀌면 채팅방 이름도 바뀐다.
            await Promise.all([load(), onChanged()]);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
          onDelete={() => setDeleting(true)}
        />
      ) : (
        <>
          <Stack $gap={200}>
            <CardHead>
              <Buttons>
                <Badge theme={statusTone.task[task.status]}>
                  {task.status}
                </Badge>
                <Note as="span">{tagOf(task)}</Note>
              </Buttons>
              {onClose && (
                <IconButton
                  theme="plain"
                  size="medium"
                  icon={iconClose}
                  label="업무 창 닫기"
                  onClick={onClose}
                />
              )}
            </CardHead>
            <CardTitle>{task.title}</CardTitle>
            {task.description && <Note>{task.description}</Note>}
          </Stack>
          <InfoList
            items={[
              ['담당 부서', task.department?.name ?? '없음'],
              ['담당자', nameOf(task.assignee)],
              ['배정자', nameOf(task.assigner)],
              ['검토자', nameOf(task.reviewer)],
              [
                '기간',
                `${formatShortDate(task.startAt)} – ${formatShortDate(task.dueAt)}`,
              ],
            ]}
          />
          <PanelButtons>
            <Button onClick={() => setEditing(true)}>수정</Button>
            <ReviewActions {...part} />
          </PanelButtons>
          <LogSection {...part} />
          <SiblingSection {...part} />
          <FileSection {...part} />
          <SurveySection {...part} />
        </>
      )}
      {deleting && (
        <DeleteTaskDialog
          task={task}
          onDeleted={() => navigate('/work/chat', { replace: true })}
          onClose={() => setDeleting(false)}
        />
      )}
    </S.SidePane>
  );
}
