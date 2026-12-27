import { useCallback, useEffect, useRef, useState } from 'react';
import {
  useLoaderData,
  useNavigate,
  useRevalidator,
  useSearchParams,
  type LoaderFunctionArgs,
} from 'react-router';
import { PageHeader, TabTitle } from '../../app/PageHeader.tsx';
import { useSession } from '../../app/session.ts';
import {
  Banner,
  Button,
  Icon,
  IconButton,
  Input,
  TextButton,
  type KitIcon,
} from '../../dimi-ui-kit/index.ts';
import {
  iconAdd,
  iconAlternateEmail,
  iconArrowBackIos,
  iconAssignment,
  iconChatBubble,
  iconFolder,
  iconGroup,
  iconLogout,
  iconMore,
  iconPersonAdd,
  iconPin,
  iconPinFill,
  iconSearch,
  iconStylusNote,
} from '../../dimi-ui-kit/icons';
import {
  Card,
  CardHead,
  EmptyState,
  FloatingButton,
  List,
  NavActions,
  Note,
  PersonAvatar,
  RowLink,
  useToast,
} from '../../components/ui/index.ts';
import { errorMessage, notFoundAs } from '../../lib/api.ts';
import { formatRecent } from '../../lib/date.ts';
import { useRealtime } from '../../lib/realtime.ts';
import { nameOf } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import {
  createRoom,
  getRoom,
  joinRoom,
  listRoomMembers,
  listRooms,
  pinRoom,
  summaryOf,
  type Room,
  type RoomMember,
  type RoomSummary,
} from './api.ts';
import {
  CreateRoomDialog,
  InviteDialog,
  LeaveDialog,
  RenameDialog,
} from './ChatDialogs.tsx';
import { Conversation } from './Conversation.tsx';
import { FloatingPanel } from './FloatingPanel.tsx';
import {
  FilesPanel,
  MembersPanel,
  MobileTaskPreview,
  MobileTaskSummary,
  RoomInfo,
  SearchPanel,
  TaskPanel,
} from './SidePanels.tsx';
import * as S from './styles.ts';

export async function chatLoader({ params }: LoaderFunctionArgs) {
  const [rooms, room] = await Promise.all([
    listRooms(),
    params.roomId
      ? getRoom(params.roomId).catch(notFoundAs('채팅방을 찾을 수 없어요.'))
      : null,
  ]);
  return { rooms, room };
}

/** 채팅 (CHT-R1~R3): 채팅방 목록, 대화, 옆 패널 */
export function ChatPage() {
  const { rooms, room } = useLoaderData<typeof chatLoader>();
  const revalidator = useRevalidator();
  const isMobile = useMobile();
  const [creating, setCreating] = useState(false);

  // 새 메시지와 읽음이 몰려서 와도 목록은 한 번만 다시 받는다.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useRealtime((event) => {
    if (event.type === 'survey.results') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void revalidator.revalidate(), 300);
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const list = (
    <RoomList
      rooms={rooms}
      current={room?.id}
      onCreate={() => setCreating(true)}
    />
  );
  if (isMobile && !room)
    return creating ? (
      <CreateRoomDialog onClose={() => setCreating(false)} />
    ) : (
      <>
        <PageHeader title="채팅" />
        <FloatingButton
          label="채팅방 만들기"
          onClick={() => setCreating(true)}
        />
        <Card>
          <RoomRows rooms={rooms} />
        </Card>
      </>
    );
  return (
    <>
      <TabTitle>{room?.title ?? '채팅'}</TabTitle>
      {room ? (
        <RoomView key={room.id} room={room} rooms={rooms} list={list} />
      ) : (
        <S.Layout $panel={false} $room={false}>
          {list}
          <S.Conversation>
            <Centered>
              <EmptyState icon={iconChatBubble} title="채팅방을 골라 주세요">
                왼쪽 목록에서 고르거나 새 채팅방을 만들 수 있어요.
              </EmptyState>
            </Centered>
          </S.Conversation>
        </S.Layout>
      )}
      {creating && <CreateRoomDialog onClose={() => setCreating(false)} />}
    </>
  );
}

const Centered = S.Messages;

/* ---------- 채팅방 목록 ---------- */

function RoomList({
  rooms,
  current,
  onCreate,
}: {
  rooms: RoomSummary[];
  current?: number;
  onCreate: () => void;
}) {
  const [query, setQuery] = useState('');
  const keyword = query.trim().toLowerCase();
  const visible = rooms.filter((room) =>
    room.title.toLowerCase().includes(keyword),
  );
  return (
    <S.ListPane aria-label="채팅방 목록">
      <CardHead>
        <h1>채팅</h1>
        <IconButton
          theme="plain"
          size="medium"
          icon={iconAdd}
          label="채팅방 만들기"
          onClick={onCreate}
        />
      </CardHead>
      <Input
        type="search"
        leadingIcon={iconSearch}
        aria-label="채팅방 찾기"
        placeholder="채팅방 이름으로 찾기"
        value={query}
        onClear={() => setQuery('')}
        onChange={(event) => setQuery(event.target.value)}
      />
      <RoomRows rooms={visible} current={current} searching={keyword !== ''} />
    </S.ListPane>
  );
}

function RoomRows({
  rooms,
  current,
  searching = false,
}: {
  rooms: RoomSummary[];
  current?: number;
  searching?: boolean;
}) {
  const session = useSession();
  if (rooms.length === 0)
    return (
      <EmptyState compact>
        {searching ? '찾는 채팅방이 없어요.' : '참여 중인 채팅방이 없어요.'}
      </EmptyState>
    );
  return (
    <List>
      {rooms.map((room) => {
        const { lastMessage: last } = room;
        const from =
          last?.author?.id === session.id
            ? '나'
            : nameOf(last?.author, '알 수 없음');
        return (
          <S.RoomRow key={room.id} $current={room.id === current}>
            <PersonAvatar size="medium" name={room.title} aria-hidden />
            <S.TwoLines>
              <strong>
                <RowLink
                  to={`/work/chat/${room.id}`}
                  aria-current={room.id === current ? 'page' : undefined}
                >
                  {room.title}
                </RowLink>
                {room.pinned && (
                  <Icon icon={iconPinFill} size={16} label="고정됨" />
                )}
              </strong>
              <span>
                {last ? `${from}: ${summaryOf(last)}` : '아직 메시지가 없어요'}
              </span>
            </S.TwoLines>
            <S.RoomStatus>
              {last && (
                <time dateTime={last.sentAt}>{formatRecent(last.sentAt)}</time>
              )}
              {room.unreadCount > 0 && (
                <span>
                  {room.unreadMention && (
                    <Icon
                      icon={iconAlternateEmail}
                      size={16}
                      label="읽지 않은 멘션"
                    />
                  )}
                  <b aria-label={`읽지 않은 메시지 ${room.unreadCount}개`}>
                    {room.unreadCount > 99 ? '99+' : room.unreadCount}
                  </b>
                </span>
              )}
            </S.RoomStatus>
          </S.RoomRow>
        );
      })}
    </List>
  );
}

/* ---------- 채팅방 하나 ---------- */

type Panel = 'search' | 'files' | 'members' | 'task';

type OpenDialog = 'invite' | 'rename' | 'leave';

function kindOf(room: Room) {
  const kind = room.department
    ? '부서 채팅방 · '
    : room.task
      ? '업무 채팅방 · '
      : '';
  return `${kind}참여 ${room.memberCount}명`;
}

function RoomView({
  room,
  rooms,
  list,
}: {
  room: Room;
  rooms: RoomSummary[];
  list: React.ReactNode;
}) {
  const session = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const isMobile = useMobile();
  const revalidator = useRevalidator();
  const [params, setParams] = useSearchParams();
  const target = Number(params.get('message')) || null;
  // 좁은 화면에서는 업무 창이 대화를 가리므로 처음에는 닫아 둔다.
  const [panel, setPanel] = useState<Panel | null>(() =>
    room.task && !window.matchMedia('(max-width: 960px)').matches
      ? 'task'
      : null,
  );
  const [menu, setMenu] = useState<DOMRect | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const join = useAction('채팅방에 참여하지 못했어요.');
  const summary = rooms.find((item) => item.id === room.id);
  const pinned = summary?.pinned ?? false;
  const reload = () => revalidator.revalidate();

  const { id: roomId, joined, memberCount } = room;
  useEffect(() => {
    if (!joined) return;
    let stale = false;
    listRoomMembers(roomId)
      .then((result) => !stale && setMembers(result))
      // 참여자를 못 받으면 멘션만 할 수 없다.
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [roomId, joined, memberCount]);

  const setTarget = useCallback(
    (id: number | null) =>
      setParams(id ? { message: String(id) } : {}, { replace: true }),
    [setParams],
  );
  const onJump = (id: number) => {
    setTarget(id);
    if (window.matchMedia('(max-width: 960px)').matches) setPanel(null);
  };
  const act = (action: () => Promise<unknown>, fallback: string) =>
    void action().catch((caught: unknown) =>
      toast(errorMessage(caught, fallback)),
    );
  const onChat = (member: RoomMember) =>
    act(async () => {
      const created = await createRoom({ memberIds: [member.id] });
      await navigate(`/work/chat/${created.id}`);
    }, '채팅방을 만들지 못했어요.');

  const toggle = (next: Panel) => setPanel(panel === next ? null : next);
  const panelButton = (value: Panel, icon: KitIcon, label: string) => (
    <IconButton
      size="medium"
      theme={panel === value ? 'accent' : 'plain'}
      icon={icon}
      label={label}
      aria-pressed={panel === value}
      onClick={() => toggle(value)}
    />
  );
  const menuItem = (
    icon: KitIcon,
    label: string,
    onClick: () => void,
    danger = false,
  ) => (
    <S.MenuButton
      type="button"
      $danger={danger}
      onClick={() => {
        setMenu(null);
        onClick();
      }}
    >
      <Icon icon={icon} size={20} />
      {label}
    </S.MenuButton>
  );
  const closePanel = () => setPanel(null);
  const canRead = joined || session.isAdmin;
  const onJoin = () =>
    void join.run(async () => {
      await joinRoom(room.id);
      await reload();
    });
  const dialogs = (
    <>
      {dialog === 'invite' && (
        <InviteDialog
          room={room}
          memberIds={members.map(({ id }) => id)}
          onDone={reload}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'rename' && (
        <RenameDialog
          room={room}
          onDone={reload}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'leave' && (
        <LeaveDialog room={room} onClose={() => setDialog(null)} />
      )}
    </>
  );

  if (isMobile && !canRead && room.task)
    return (
      <MobileTaskPreview
        taskId={room.task.id}
        busy={join.busy}
        error={join.error}
        onJoin={onJoin}
      />
    );
  /** 모바일에서 대화를 덮는 화면 */
  const cover = isMobile && panel !== null && panel !== 'task';
  if (isMobile)
    return (
      <>
        {panel === 'search' && (
          <SearchPanel
            room={room}
            members={members}
            onJump={onJump}
            onClose={closePanel}
          />
        )}
        {panel === 'files' && (
          <FilesPanel
            room={room}
            onJump={onJump}
            onClose={() => setPanel('members')}
          />
        )}
        {panel === 'members' && (
          <RoomInfo
            room={room}
            kind={kindOf(room)}
            members={members}
            pinned={pinned}
            onChanged={reload}
            onFiles={() => setPanel('files')}
            onInvite={() => setDialog('invite')}
            onRename={() => setDialog('rename')}
            onLeave={() => setDialog('leave')}
            onChat={onChat}
            onClose={closePanel}
          />
        )}
        {dialogs}
        {/* 쓰던 글과 보던 곳이 남도록 숨기기만 한다. */}
        <S.MobileRoom aria-label={room.title} $covered={cover}>
          {canRead && !cover && (
            <NavActions>
              <IconButton
                theme="plain"
                icon={iconSearch}
                label="채팅방 안 검색"
                onClick={() => setPanel('search')}
              />
              <IconButton
                theme="plain"
                icon={iconMore}
                label="채팅방 정보"
                onClick={() => setPanel('members')}
              />
            </NavActions>
          )}
          <header>
            <h1>{room.title}</h1>
            {room.task && panel !== 'task' && (
              <TextButton size="small" onClick={() => setPanel('task')}>
                업무 펼치기
              </TextButton>
            )}
          </header>
          <Conversation
            roomId={room.id}
            members={members}
            rooms={rooms}
            target={target}
            onTarget={setTarget}
            top={
              panel === 'task' &&
              room.task && (
                <MobileTaskSummary taskId={room.task.id} onFold={closePanel} />
              )
            }
          />
        </S.MobileRoom>
      </>
    );

  return (
    <S.Layout $room $panel={panel !== null}>
      {list}
      <S.Conversation aria-label={room.title}>
        <S.RoomHead>
          <S.BackButton>
            <IconButton
              theme="plain"
              size="medium"
              icon={iconArrowBackIos}
              label="채팅방 목록으로"
              onClick={() => void navigate('/work/chat')}
            />
          </S.BackButton>
          <div>
            <h2>{room.title}</h2>
            <Note>{kindOf(room)}</Note>
          </div>
          <S.HeadButtons>
            {canRead && panelButton('search', iconSearch, '채팅방 안 검색')}
            {canRead && panelButton('files', iconFolder, '모아보기')}
            {canRead && panelButton('members', iconGroup, '참여자')}
            {room.task && panelButton('task', iconAssignment, '업무 창')}
            {joined && (
              <IconButton
                theme="plain"
                size="medium"
                icon={iconMore}
                label="채팅방 메뉴"
                onClick={(event) =>
                  setMenu(event.currentTarget.getBoundingClientRect())
                }
              />
            )}
          </S.HeadButtons>
        </S.RoomHead>
        {canRead ? (
          <Conversation
            roomId={room.id}
            members={members}
            rooms={rooms}
            target={target}
            onTarget={setTarget}
          />
        ) : (
          <Centered>
            <EmptyState
              icon={iconChatBubble}
              title="아직 참여하지 않은 채팅방이에요"
              action={
                <Button
                  size="large"
                  theme="accent"
                  variant="primary"
                  disabled={join.busy}
                  onClick={onJoin}
                >
                  참여
                </Button>
              }
            >
              참여하면 이전 메시지와 파일도 모두 볼 수 있어요.
            </EmptyState>
            {join.error && (
              <Banner theme="negative" role="alert">
                {join.error}
              </Banner>
            )}
          </Centered>
        )}
      </S.Conversation>

      {panel === 'task' && room.task && (
        <TaskPanel
          taskId={room.task.id}
          onClose={closePanel}
          onChanged={reload}
        />
      )}
      {panel === 'search' && (
        <SearchPanel
          room={room}
          members={members}
          onJump={onJump}
          onClose={closePanel}
        />
      )}
      {panel === 'files' && (
        <FilesPanel room={room} onJump={onJump} onClose={closePanel} />
      )}
      {panel === 'members' && (
        <MembersPanel
          room={room}
          members={members}
          pinned={pinned}
          onChanged={reload}
          onInvite={() => setDialog('invite')}
          onChat={onChat}
          onClose={closePanel}
        />
      )}

      {menu && (
        <FloatingPanel
          anchor={menu}
          width={200}
          label="채팅방 메뉴"
          onClose={() => setMenu(null)}
        >
          <S.MenuItems>
            {menuItem(iconPin, pinned ? '고정 해제' : '목록 맨 위에 고정', () =>
              act(async () => {
                await pinRoom(room.id, !pinned);
                await reload();
              }, '채팅방을 고정하지 못했어요.'),
            )}
            {!room.department &&
              menuItem(iconPersonAdd, '구성원 초대', () => setDialog('invite'))}
            {!room.department &&
              !room.task &&
              menuItem(iconStylusNote, '이름 변경', () => setDialog('rename'))}
            {!room.department &&
              menuItem(iconLogout, '나가기', () => setDialog('leave'), true)}
          </S.MenuItems>
        </FloatingPanel>
      )}
      {dialogs}
    </S.Layout>
  );
}
