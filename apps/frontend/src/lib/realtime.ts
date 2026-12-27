import { useEffect, useRef } from 'react';
import { apiResponse, getAccessToken, refreshAccessToken } from './api.ts';

/** 서버가 알려주는 바뀐 것 (GET /realtime). 번호만 오므로 내용은 다시 불러온다. */
export type RealtimeEvent =
  | { type: 'chat.message'; roomId: number; messageId: number }
  | { type: 'chat.room'; roomId: number }
  | { type: 'survey.results'; surveyId: number }
  /** 연결이 끊겼다가 다시 이어졌다. 그사이의 변화는 오지 않으므로 전부 다시 불러온다. */
  | { type: 'reconnected' };

const listeners = new Set<(event: RealtimeEvent) => void>();
let controller: AbortController | null = null;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

/** 스트림 하나를 끝까지 읽는다. Authorization 헤더가 필요해 EventSource 대신 fetch를 쓴다. */
async function read(signal: AbortSignal, onOpen: () => void) {
  const response = await apiResponse('/realtime', {
    accept: 'text/event-stream',
    signal,
  });
  const reader = response.body
    ?.pipeThrough(new TextDecoderStream())
    .getReader();
  if (!reader) return;
  onOpen();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += value;
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      const data = block
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .join('');
      if (!data) continue;
      const event = JSON.parse(data) as RealtimeEvent | { type: 'ping' };
      if (event.type !== 'ping')
        for (const listener of listeners) listener(event);
    }
  }
}

/**
 * 듣는 화면이 있는 동안 연결을 잇는다. 서버는 토큰이 만료되거나 학생회 권한이 회수되면 스트림을 끝낸다.
 * 권한은 토큰에 담겨 있으므로 새 토큰을 받아 다시 잇는다.
 */
async function connect(signal: AbortSignal) {
  let opened = false;
  let delay = 1000;
  while (!signal.aborted && getAccessToken()) {
    try {
      await read(signal, () => {
        delay = 1000;
        if (opened)
          for (const listener of listeners) listener({ type: 'reconnected' });
        opened = true;
      });
      if (!signal.aborted) await refreshAccessToken();
    } catch {
      // 연결하지 못했거나 끊겼다. 잠시 뒤 다시 잇는다.
    }
    await wait(delay, signal);
    delay = Math.min(delay * 2, 30_000);
  }
}

/** 실시간 변화를 듣는다. 학생회 화면에서만 쓴다. */
export function useRealtime(onEvent: (event: RealtimeEvent) => void) {
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });
  useEffect(() => {
    const listener = (event: RealtimeEvent) => handler.current(event);
    listeners.add(listener);
    if (!controller) {
      controller = new AbortController();
      void connect(controller.signal);
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        controller?.abort();
        controller = null;
      }
    };
  }, []);
}
