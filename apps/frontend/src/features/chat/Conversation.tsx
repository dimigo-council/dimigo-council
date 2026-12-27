import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Banner, Icon } from '../../dimi-ui-kit/index.ts';
import { iconPinFill } from '../../dimi-ui-kit/icons';
import {
  ConfirmDialog,
  EmptyState,
  useToast,
} from '../../components/ui/index.ts';
import { useSession } from '../../app/session.ts';
import { errorMessage } from '../../lib/api.ts';
import { dayDiff, formatLongDate, formatShortDate } from '../../lib/date.ts';
import { nameOf } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import {
  deleteMessage,
  getMessage,
  markRead,
  setPinned,
  setReaction,
  summaryOf,
  type Message,
  type RoomMember,
  type RoomSummary,
} from './api.ts';
import { ForwardDialog } from './ChatDialogs.tsx';
import { Composer, type Composing } from './Composer.tsx';
import { MessageItem, ReactionChip } from './MessageItem.tsx';
import {
  EmojiPicker,
  MessageMenu,
  ReactionPeople,
  type MessageAction,
} from './MessageMenus.tsx';
import * as S from './styles.ts';
import { useMessages } from './useMessages.ts';

type Popup =
  | { type: 'menu' | 'emoji'; id: number; anchor: DOMRect }
  | { type: 'people'; id: number; emoji: string; anchor: DOMRect };

/** 끝에서 이만큼 안에 있으면 맨 아래를 보고 있는 것으로 본다. */
const NEAR = 80;
/** 같은 사람이 이 시간 안에 보낸 메시지는 이어서 보인다. */
const CONTINUE_MS = 5 * 60_000;

/** 메시지 목록만 움직인다. scrollIntoView는 페이지까지 함께 움직인다. */
function scrollToCenter(list: Element, item: Element) {
  const box = list.getBoundingClientRect();
  const { top, height } = item.getBoundingClientRect();
  list.scrollTop += top - box.top - (box.height - height) / 2;
}

/** 채팅방 열람 (CHT-R2): 마지막으로 읽은 위치부터 연다. */
export function Conversation({
  roomId,
  members,
  rooms,
  target,
  onTarget,
  top,
}: {
  roomId: number;
  members: RoomMember[];
  rooms: RoomSummary[];
  /** 찾아갈 메시지 (알림, 검색, 고정, 답글) */
  target: number | null;
  onTarget: (id: number | null) => void;
  /** 메시지 위에 두는 업무 요약 (모바일) */
  top?: ReactNode;
}) {
  const session = useSession();
  const toast = useToast();
  const { state, pinned, error, open, extend, apply } = useMessages(
    roomId,
    target,
  );
  const [popup, setPopup] = useState<Popup | null>(null);
  const [composing, setComposing] = useState<Composing | null>(null);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState<Message | null>(null);
  const remove = useAction('메시지를 지우지 못했어요.');
  const box = useRef<HTMLDivElement>(null);

  /** 처음 열었을 때의 읽지 않은 위치. 읽는 동안에도 구분선은 그대로 둔다. */
  const [unreadFrom, setUnreadFrom] = useState<number | null | undefined>();
  if (state && unreadFrom === undefined) setUnreadFrom(state.firstUnreadId);

  /* ---------- 읽음 ---------- */

  const read = useRef(0);
  const reportRead = useCallback(() => {
    const element = box.current;
    const last = state?.items.at(-1);
    if (!element || !last || state?.hasAfter || document.hidden) return;
    const bottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    if (bottom > NEAR || last.id <= read.current) return;
    read.current = last.id;
    markRead(roomId, last.id).catch(() => {
      read.current = 0;
    });
  }, [roomId, state]);

  /* ---------- 스크롤 ---------- */

  const view = useRef({ first: 0, last: 0, height: 0, atBottom: true });
  const placed = useRef<number | null | undefined>(undefined);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element || !state) return;
    const first = state.items[0]?.id ?? 0;
    const last = state.items.at(-1)?.id ?? 0;
    const before = view.current;
    const wanted =
      target !== null
        ? element.querySelector(`[data-message="${target}"]`)
        : null;

    if (placed.current !== target && (target === null || wanted)) {
      const firstTime = placed.current === undefined;
      placed.current = target;
      if (wanted) scrollToCenter(element, wanted);
      else if (firstTime) {
        const divider = element.querySelector('[data-unread]');
        if (divider) scrollToCenter(element, divider);
        else element.scrollTop = element.scrollHeight;
      }
    } else if (first < before.first && last === before.last)
      // 앞의 메시지를 불러왔으면 보던 곳을 지킨다.
      element.scrollTop += element.scrollHeight - before.height;
    else if (last > before.last && before.atBottom && !state.hasAfter)
      element.scrollTop = element.scrollHeight;

    view.current = {
      first,
      last,
      height: element.scrollHeight,
      atBottom:
        element.scrollHeight - element.scrollTop - element.clientHeight <= NEAR,
    };
    reportRead();
  }, [state, target, reportRead]);

  // 사진이나 링크 미리보기가 늦게 그려져 길어져도 맨 아래를 보고 있었으면 맨 아래에 둔다.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const keepBottom = () => {
      if (view.current.atBottom) element.scrollTop = element.scrollHeight;
    };
    element.addEventListener('load', keepBottom, true);
    const observer = new MutationObserver(keepBottom);
    observer.observe(element, { childList: true, subtree: true });
    const onVisible = () => reportRead();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      element.removeEventListener('load', keepBottom, true);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reportRead]);

  const onScroll = () => {
    const element = box.current;
    if (!element) return;
    const bottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    view.current.height = element.scrollHeight;
    view.current.atBottom = bottom <= NEAR;
    if (element.scrollTop < NEAR) void extend('before');
    if (bottom < NEAR) void extend('after');
    reportRead();
    if (popup) setPopup(null);
  };

  const jump = (id: number) => {
    // 이미 찾아간 메시지를 다시 눌러도 그 자리로 옮긴다.
    if (id === target) {
      const element = box.current;
      const message = element?.querySelector(`[data-message="${id}"]`);
      if (element && message) scrollToCenter(element, message);
    } else onTarget(id);
  };

  /* ---------- 메시지에 하는 일 ---------- */

  const byId = (id: number) =>
    state?.items.find((item) => item.id === id) ??
    pinned.find((item) => item.id === id);
  const act = (action: Promise<Message>, fallback: string) =>
    void action
      .then(apply)
      .catch((caught: unknown) => toast(errorMessage(caught, fallback)));

  const onEmoji = (message: Message, emoji: string) => {
    setPopup(null);
    const mine = message.reactions.some(
      (item) => item.emoji === emoji && item.mine,
    );
    act(setReaction(message.id, emoji, !mine), '공감하지 못했어요.');
  };
  const onAction = (message: Message, action: MessageAction) => {
    setPopup(null);
    switch (action) {
      case 'reply':
      case 'edit':
        setComposing({ mode: action, message });
        break;
      case 'copy':
        navigator.clipboard.writeText(message.text).then(
          () => toast('메시지를 복사했어요.'),
          () => toast('메시지를 복사하지 못했어요.'),
        );
        break;
      case 'forward':
        setForwarding(message);
        break;
      case 'pin':
        act(
          setPinned(message.id, !message.pinned),
          '메시지를 고정하지 못했어요.',
        );
        break;
      case 'delete':
        remove.setError('');
        setDeleting(message);
    }
  };
  const onDelete = async (message: Message) => {
    const ok = await remove.run(async () => {
      await deleteMessage(message.id);
      apply(await getMessage(message.id));
    });
    if (!ok) return;
    setDeleting(null);
    if (composing?.message.id === message.id) setComposing(null);
  };
  const onDone = (message: Message, sent: boolean) => {
    setComposing(null);
    if (!sent) {
      apply(message);
      return;
    }
    view.current.atBottom = true;
    setUnreadFrom(null);
    if (state?.hasAfter) {
      // 예전 메시지를 보던 중이면 최근으로 돌아온다.
      placed.current = undefined;
      onTarget(null);
      void open(null);
    } else apply(message);
  };

  const popupMessage = popup && byId(popup.id);
  const closePopup = () => setPopup(null);

  return (
    <>
      {top}
      {pinned.length > 0 && (
        <S.Pinned aria-label="고정된 메시지">
          {pinned.map((message) => (
            <div key={message.id}>
              <Icon icon={iconPinFill} size={20} />
              <button type="button" onClick={() => jump(message.id)}>
                <S.TwoLines>
                  <strong>{summaryOf(message)}</strong>
                  <span>
                    {nameOf(message.author, '알 수 없음')} ·{' '}
                    {formatShortDate(message.sentAt)}
                  </span>
                </S.TwoLines>
              </button>
              {(message.reactions.length > 0
                ? message.reactions.slice(0, 3)
                : [{ emoji: '👍', mine: false, people: [] }]
              ).map((reaction) => (
                <ReactionChip
                  key={reaction.emoji}
                  reaction={reaction}
                  onClick={() => onEmoji(message, reaction.emoji)}
                />
              ))}
            </div>
          ))}
        </S.Pinned>
      )}
      <S.Messages
        ref={box}
        onScroll={onScroll}
        tabIndex={0}
        role="log"
        aria-label="메시지"
      >
        {error && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
        {state?.items.length === 0 && (
          <EmptyState>아직 메시지가 없어요. 먼저 말을 걸어 보세요.</EmptyState>
        )}
        {state?.items.map((message, index) => {
          const previous = state.items[index - 1];
          const newDay =
            (!previous && !state.hasBefore) ||
            (previous && dayDiff(previous.sentAt, message.sentAt) !== 0);
          const unread = message.id === unreadFrom;
          return (
            <Fragment key={message.id}>
              {newDay && <S.Line>{formatLongDate(message.sentAt)}</S.Line>}
              {unread && (
                <S.Line $accent data-unread>
                  여기까지 읽었어요
                </S.Line>
              )}
              <MessageItem
                message={message}
                mine={message.author?.id === session.id}
                continued={
                  Boolean(previous) &&
                  !newDay &&
                  !unread &&
                  previous.author?.id === message.author?.id &&
                  Date.parse(message.sentAt) - Date.parse(previous.sentAt) <
                    CONTINUE_MS
                }
                flash={message.id === target}
                onJump={jump}
                onMenu={({ id }, anchor) =>
                  setPopup({ type: 'menu', id, anchor })
                }
                onReaction={({ id }, emoji, anchor) =>
                  setPopup({ type: 'people', id, emoji, anchor })
                }
              />
            </Fragment>
          );
        })}
      </S.Messages>
      <Composer
        roomId={roomId}
        members={members.filter(({ id }) => id !== session.id)}
        composing={composing}
        onDone={onDone}
        onCancel={() => setComposing(null)}
      />

      {popup?.type === 'menu' && popupMessage && (
        <MessageMenu
          message={popupMessage}
          anchor={popup.anchor}
          editable={session.isAdmin || popupMessage.author?.id === session.id}
          onAction={(action) => onAction(popupMessage, action)}
          onEmoji={(emoji) => onEmoji(popupMessage, emoji)}
          onMoreEmoji={() => setPopup({ ...popup, type: 'emoji' })}
          onClose={closePopup}
        />
      )}
      {popup?.type === 'emoji' && popupMessage && (
        <EmojiPicker
          message={popupMessage}
          anchor={popup.anchor}
          onEmoji={(emoji) => onEmoji(popupMessage, emoji)}
          onClose={closePopup}
        />
      )}
      {popup?.type === 'people' && popupMessage && (
        <ReactionPeople
          message={popupMessage}
          emoji={popup.emoji}
          anchor={popup.anchor}
          onEmoji={(emoji) => onEmoji(popupMessage, emoji)}
          onClose={closePopup}
        />
      )}
      {forwarding && (
        <ForwardDialog
          message={forwarding}
          rooms={rooms}
          onClose={() => setForwarding(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          danger
          title="메시지를 삭제할까요?"
          confirmLabel="삭제하기"
          busy={remove.busy}
          error={remove.error}
          onConfirm={() => void onDelete(deleting)}
          onClose={() => setDeleting(null)}
        >
          올린 파일도 함께 지워지고 되돌릴 수 없어요.
        </ConfirmDialog>
      )}
    </>
  );
}
