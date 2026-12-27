import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '../../lib/api.ts';
import { useRealtime } from '../../lib/realtime.ts';
import {
  getMessage,
  getMessages,
  listPinned,
  type Message,
  type MessageWindow,
} from './api.ts';

const PAGE = 50;

/** 바뀐 메시지를 끼워 넣는다. 그 메시지에 단 답글의 인용문도 함께 바꾼다. */
function merge(items: Message[], changed: Message[]) {
  const byId = new Map(changed.map((message) => [message.id, message]));
  return items.map((item) => {
    const next = byId.get(item.id) ?? item;
    const original = next.replyTo && byId.get(next.replyTo.id);
    if (!original) return next;
    const { id, author, text, deleted } = original;
    return { ...next, replyTo: { id, author, text, deleted } };
  });
}

/**
 * 채팅방 하나의 메시지. 마지막으로 읽은 곳(또는 target)부터 열고, 위아래로 이어서 불러오며,
 * 새 메시지와 수정·삭제·공감·읽음을 실시간으로 반영한다.
 */
export function useMessages(roomId: number, target: number | null) {
  const [state, setState] = useState<MessageWindow | null>(null);
  const [pinned, setPinned] = useState<Message[]>([]);
  const [error, setError] = useState('');
  const latest = useRef<MessageWindow | null>(null);
  latest.current = state;
  /** 처음부터 다시 여는 동안 늦게 온 응답을 버린다. */
  const version = useRef(0);
  const loading = useRef(false);

  const fail = useCallback(
    (caught: unknown) =>
      setError(errorMessage(caught, '메시지를 불러오지 못했어요.')),
    [],
  );

  const open = useCallback(
    async (around: number | null) => {
      const current = ++version.current;
      try {
        const [result, pins] = await Promise.all([
          getMessages(roomId, { limit: PAGE, ...(around && { around }) }),
          listPinned(roomId),
        ]);
        if (current !== version.current) return;
        setState(result);
        setPinned(pins);
        setError('');
      } catch (caught) {
        if (current === version.current) fail(caught);
      }
    },
    [roomId, fail],
  );

  useEffect(() => {
    // 이미 보이는 메시지로 옮길 때는 다시 불러오지 않는다.
    if (target && latest.current?.items.some(({ id }) => id === target)) return;
    void open(target);
  }, [open, target]);

  const extend = useCallback(
    async (direction: 'before' | 'after') => {
      const now = latest.current;
      const edge = direction === 'before' ? now?.items[0] : now?.items.at(-1);
      if (!now || !edge || loading.current) return;
      if (!(direction === 'before' ? now.hasBefore : now.hasAfter)) return;
      loading.current = true;
      const current = version.current;
      try {
        const more = await getMessages(roomId, {
          [direction]: edge.id,
          limit: PAGE,
        });
        if (current !== version.current) return;
        setState((state) => {
          if (!state) return state;
          const known = new Set(state.items.map(({ id }) => id));
          const added = more.items.filter(({ id }) => !known.has(id));
          return direction === 'before'
            ? {
                ...state,
                items: [...added, ...state.items],
                hasBefore: more.hasBefore,
              }
            : {
                ...state,
                items: [...state.items, ...added],
                hasAfter: more.hasAfter,
              };
        });
      } catch (caught) {
        fail(caught);
      } finally {
        loading.current = false;
      }
    },
    [roomId, fail],
  );

  /** 메시지 하나를 반영한다. 끝까지 불러온 상태에서 온 새 메시지면 뒤에 붙인다. */
  const apply = useCallback((message: Message) => {
    setState((state) => {
      if (!state) return state;
      const items = merge(state.items, [message]);
      if (items.some(({ id }) => id === message.id)) return { ...state, items };
      // 거의 함께 온 메시지는 응답 순서가 바뀔 수 있어 번호에 맞는 자리에 넣는다.
      const next = items.findIndex(({ id }) => id > message.id);
      // 불러 둔 범위 밖의 메시지는 그쪽으로 스크롤할 때 받는다.
      if (next === -1 ? state.hasAfter : next === 0 && state.hasBefore)
        return state;
      return {
        ...state,
        items: items.toSpliced(next === -1 ? items.length : next, 0, message),
      };
    });
    setPinned((current) =>
      !message.pinned
        ? current.filter(({ id }) => id !== message.id)
        : current.some(({ id }) => id === message.id)
          ? merge(current, [message])
          : [message, ...current],
    );
  }, []);

  /** 불러 둔 최근 메시지의 읽음 수를 새로 받는다. 읽음 알림은 몰려서 오므로 잠깐 모은다. */
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshReads = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const last = latest.current?.items.at(-1);
      if (!last) return;
      const current = version.current;
      getMessages(roomId, { before: last.id + 1, limit: PAGE })
        .then(({ items }) => {
          if (current !== version.current) return;
          setState((state) =>
            state ? { ...state, items: merge(state.items, items) } : state,
          );
        })
        // 읽음 수는 다음 알림에서 다시 맞춘다.
        .catch(() => undefined);
    }, 300);
  }, [roomId]);
  useEffect(() => () => clearTimeout(timer.current), []);

  useRealtime((event) => {
    if (event.type === 'reconnected') {
      void open(latest.current?.items.at(-1)?.id ?? null);
      return;
    }
    if (event.type === 'survey.results' || event.roomId !== roomId) return;
    if (event.type === 'chat.room') refreshReads();
    else
      getMessage(event.messageId)
        .then((message) => {
          // 처음 여는 중에 왔으면 목록에 없을 수 있으므로 다시 연다.
          if (latest.current) apply(message);
          else void open(target);
        })
        .catch((caught: unknown) => {
          // 그사이 채팅방에서 나갔으면 볼 수 없다. 목록 화면이 알아서 바뀐다.
          if (!(caught instanceof ApiError && caught.status === 404))
            fail(caught);
        });
  });

  return { state, pinned, error, open, extend, apply };
}
