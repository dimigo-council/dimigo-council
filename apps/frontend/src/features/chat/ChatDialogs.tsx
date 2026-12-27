import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Banner, Button, Control, Input } from '../../dimi-ui-kit/index.ts';
import { iconSearch } from '../../dimi-ui-kit/icons';
import {
  ActionBar,
  Card,
  CardHead,
  CardTitle,
  ConfirmDialog,
  Dialog,
  EmptyState,
  List,
  NavPage,
  Note,
  OptionCard,
  PersonAvatar,
  Stack,
  TextField,
  useToast,
} from '../../components/ui/index.ts';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useSession } from '../../app/session.ts';
import { errorMessage } from '../../lib/api.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import {
  affiliationOf,
  listMembers,
  type CouncilMember,
} from '../members/api.ts';
import {
  createRoom,
  forwardMessage,
  inviteMembers,
  leaveRoom,
  renameRoom,
  type Message,
  type Room,
  type RoomSummary,
} from './api.ts';
import { PersonRow, Subtitle, TwoLines } from './styles.ts';

/** 학생회 구성원 여러 명 고르기 */
function MemberPicker({
  exclude,
  value,
  onChange,
}: {
  /** 이미 들어와 있는 사람 */
  exclude: string[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [members, setMembers] = useState<CouncilMember[]>([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    listMembers()
      .then(setMembers)
      .catch((caught: unknown) =>
        setError(errorMessage(caught, '구성원을 불러오지 못했어요.')),
      );
  }, []);
  const keyword = query.trim();
  const found = members.filter(
    (member) =>
      !exclude.includes(member.id) &&
      `${member.name} ${member.department?.name ?? ''}`.includes(keyword),
  );
  return (
    <Stack $gap={200}>
      <Input
        type="search"
        leadingIcon={iconSearch}
        aria-label="구성원 찾기"
        placeholder="이름이나 부서로 찾기"
        value={query}
        onClear={() => setQuery('')}
        onChange={(event) => setQuery(event.target.value)}
      />
      {found.length > 0 ? (
        <List>
          {found.map((member) => {
            const checked = value.includes(member.id);
            return (
              <PersonRow key={member.id}>
                <PersonAvatar
                  size="medium"
                  name={member.name ?? ''}
                  src={member.pictureUrl ?? undefined}
                  aria-hidden="true"
                />
                <TwoLines>
                  <strong>{member.name}</strong>
                  <span>{affiliationOf(member)}</span>
                </TwoLines>
                <Control
                  type="checkfill"
                  label={member.name ?? '구성원'}
                  checked={checked}
                  onChange={() =>
                    onChange(
                      checked
                        ? value.filter((id) => id !== member.id)
                        : [...value, member.id],
                    )
                  }
                />
              </PersonRow>
            );
          })}
        </List>
      ) : (
        <EmptyState compact>
          {error || (keyword ? '찾는 구성원이 없어요.' : '')}
        </EmptyState>
      )}
    </Stack>
  );
}

/** 채팅방 만들기 (CHT-C1) */
export function CreateRoomDialog({ onClose }: { onClose: () => void }) {
  const session = useSession();
  const isMobile = useMobile();
  const navigate = useNavigate();
  const { busy, error, run } = useAction('채팅방을 만들지 못했어요.');
  const [name, setName] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const nameError =
    memberIds.length > 1 && !name.trim() ? '이름을 적어 주세요.' : '';

  const onSubmit = async () => {
    setTried(true);
    if (memberIds.length === 0 || nameError) return;
    const ok = await run(async () => {
      const room = await createRoom({
        ...(name.trim() && { name: name.trim() }),
        memberIds,
      });
      await navigate(`/work/chat/${room.id}`);
    });
    if (ok) onClose();
  };

  const nameField = (
    <TextField
      label="이름"
      maxLength={60}
      hint="한 명만 고르면 이름을 비워 둘 수 있어요. 그때는 상대방 이름으로 표시돼요."
      value={name}
      error={tried ? nameError : ''}
      onChange={(event) => setName(event.target.value)}
    />
  );
  const disabled = busy || memberIds.length === 0;
  if (isMobile)
    return (
      <>
        <NavPage onBack={onClose} />
        <PageHeader title="채팅방 만들기" />
        <Card>{nameField}</Card>
        <Card>
          <Stack $gap={300}>
            <CardHead>
              <CardTitle>참여자</CardTitle>
              <Note as="span">{memberIds.length}명 선택</Note>
            </CardHead>
            <MemberPicker
              exclude={[session.id]}
              value={memberIds}
              onChange={setMemberIds}
            />
          </Stack>
        </Card>
        {error && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
        <ActionBar>
          <Button
            theme="accent"
            variant="primary"
            disabled={disabled}
            onClick={() => void onSubmit()}
          >
            만들기
          </Button>
        </ActionBar>
      </>
    );
  return (
    <Dialog
      title="채팅방 만들기"
      submitLabel="만들기"
      submitProps={{ disabled: disabled }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      {nameField}
      <Stack $gap={200}>
        <CardHead>
          <Subtitle>참여자</Subtitle>
          <Note as="span">{memberIds.length}명 선택</Note>
        </CardHead>
        <MemberPicker
          exclude={[session.id]}
          value={memberIds}
          onChange={setMemberIds}
        />
      </Stack>
    </Dialog>
  );
}

/** 구성원 초대 (CHT-U1) */
export function InviteDialog({
  room,
  memberIds,
  onDone,
  onClose,
}: {
  room: Room;
  memberIds: string[];
  onDone: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { busy, error, run } = useAction('구성원을 초대하지 못했어요.');
  const [picked, setPicked] = useState<string[]>([]);
  const onSubmit = async () => {
    const ok = await run(async () => {
      await inviteMembers(room.id, picked);
      await onDone();
    });
    if (ok) onClose();
  };
  return (
    <Dialog
      title="구성원 초대"
      description="초대한 구성원은 이전 대화도 볼 수 있어요."
      submitLabel="초대하기"
      submitProps={{ disabled: busy || picked.length === 0 }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      <MemberPicker exclude={memberIds} value={picked} onChange={setPicked} />
    </Dialog>
  );
}

export function RenameDialog({
  room,
  onDone,
  onClose,
}: {
  room: Room;
  onDone: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { busy, error, run } = useAction('이름을 바꾸지 못했어요.');
  const [name, setName] = useState(room.title);
  const onSubmit = async () => {
    if (!name.trim()) return;
    const ok = await run(async () => {
      await renameRoom(room.id, name.trim());
      await onDone();
    });
    if (ok) onClose();
  };
  return (
    <Dialog
      title="채팅방 이름 변경"
      submitLabel="변경하기"
      submitProps={{ disabled: busy || !name.trim() }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      <TextField
        label="이름"
        required
        autoFocus
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
    </Dialog>
  );
}

/** 채팅방 나가기 (CHT-U4) */
export function LeaveDialog({
  room,
  onClose,
}: {
  room: Room;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { busy, error, run } = useAction('채팅방에서 나가지 못했어요.');
  return (
    <ConfirmDialog
      danger
      title="채팅방에서 나갈까요?"
      confirmLabel="나가기"
      busy={busy}
      error={error}
      onConfirm={() =>
        void run(async () => {
          await leaveRoom(room.id);
          await navigate('/work/chat', { replace: true });
        })
      }
      onClose={onClose}
    >
      내 채팅방 목록에서 사라져요.{' '}
      {room.task
        ? '업무 상세의 채팅 열기로 다시 참여할 수 있어요.'
        : '다시 들어가려면 참여자의 초대를 받아야 해요.'}
    </ConfirmDialog>
  );
}

/** 전달 (CHT-C6) */
export function ForwardDialog({
  message,
  rooms,
  onClose,
}: {
  message: Message;
  rooms: RoomSummary[];
  onClose: () => void;
}) {
  const toast = useToast();
  const { busy, error, run } = useAction('메시지를 전달하지 못했어요.');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const found = rooms.filter(
    (room) =>
      room.id !== message.roomId &&
      room.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const onSubmit = async () => {
    const ok = await run(async () => {
      for (const roomId of picked) {
        await forwardMessage(message.id, roomId);
        // 중간에 실패해도 이미 보낸 방에는 다시 보내지 않는다.
        setPicked((current) => current.filter((id) => id !== roomId));
      }
    });
    if (!ok) return;
    toast('메시지를 전달했어요.');
    onClose();
  };
  return (
    <Dialog
      title="전달할 채팅방"
      submitLabel="전달하기"
      submitProps={{ disabled: busy || picked.length === 0 }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      <Input
        type="search"
        leadingIcon={iconSearch}
        aria-label="채팅방 찾기"
        placeholder="채팅방 이름으로 찾기"
        value={query}
        onClear={() => setQuery('')}
        onChange={(event) => setQuery(event.target.value)}
      />
      {found.length > 0 ? (
        <Stack $gap={200}>
          {found.map((room) => {
            const checked = picked.includes(room.id);
            return (
              <OptionCard
                key={room.id}
                type="checkbox"
                title={room.title}
                checked={checked}
                onChange={() =>
                  setPicked(
                    checked
                      ? picked.filter((id) => id !== room.id)
                      : [...picked, room.id],
                  )
                }
              />
            );
          })}
        </Stack>
      ) : (
        <EmptyState compact>전달할 수 있는 채팅방이 없어요.</EmptyState>
      )}
    </Dialog>
  );
}
