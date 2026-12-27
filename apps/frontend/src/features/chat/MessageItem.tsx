import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { Chip, Icon, IconButton } from '../../dimi-ui-kit/index.ts';
import { iconDownload, iconDraft, iconMore } from '../../dimi-ui-kit/icons';
import { PersonAvatar, useToast } from '../../components/ui/index.ts';
import { errorMessage } from '../../lib/api.ts';
import { formatTime } from '../../lib/date.ts';
import { nameOf } from '../../lib/types.ts';
import { useMobile } from '../../lib/useMobile.ts';
import type { AttachedFile } from '../activities/api.ts';
import {
  downloadFile,
  fetchFile,
  formatSize,
  isImage,
  isVideo,
} from '../files/api.ts';
import {
  cleanLink,
  linkPattern,
  previewLink,
  type Message,
  type Reaction,
} from './api.ts';
import * as S from './styles.ts';

/** 본문의 멘션과 링크를 표시한다. */
function renderText({ text, mentions }: Message): ReactNode {
  const names = mentions
    .flatMap(({ name }) => (name ? [`@${name}`] : []))
    // 이름이 겹치면 긴 쪽을 먼저 찾는다.
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(
    `(${[linkPattern().source, ...names].join('|')})`,
    'gi',
  );
  return text.split(pattern).map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith('@')) return <b key={index}>{part}</b>;
    const url = cleanLink(part);
    return (
      <Fragment key={index}>
        <a href={url} target="_blank" rel="noreferrer">
          {url}
        </a>
        {part.slice(url.length)}
      </Fragment>
    );
  });
}

/** 파일 내용의 주소. 화면을 떠나면 지운다. */
export function useFileUrl(file: AttachedFile, enabled = true) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!enabled) return;
    let created = '';
    let stale = false;
    fetchFile(file.id)
      .then((blob) => {
        if (stale) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      })
      // 못 받으면 파일 이름이 그대로 보인다.
      .catch(() => undefined);
    return () => {
      stale = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [file.id, enabled]);
  return url;
}

export function useDownload() {
  const toast = useToast();
  return (file: AttachedFile) =>
    void downloadFile(file).catch((caught: unknown) =>
      toast(errorMessage(caught, '파일을 내려받지 못했어요.')),
    );
}

function Attachment({ file }: { file: AttachedFile }) {
  const image = isImage(file);
  const video = isVideo(file);
  const url = useFileUrl(file, image || video);
  const [broken, setBroken] = useState(false);
  const download = useDownload();
  if (url && !broken) {
    if (image)
      return (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={file.name} onError={() => setBroken(true)} />
        </a>
      );
    if (video)
      return (
        <video
          src={url}
          controls
          aria-label={file.name}
          onError={() => setBroken(true)}
        />
      );
  }
  return (
    <S.FileBox type="button" onClick={() => download(file)}>
      <Icon icon={iconDraft} size={24} />
      <S.TwoLines>
        <strong>{file.name}</strong>
        <span>{formatSize(file.size)}</span>
      </S.TwoLines>
      <Icon icon={iconDownload} size={20} label="내려받기" />
    </S.FileBox>
  );
}

/** 같은 링크를 다시 묻지 않게 기억한다. */
const previews = new Map<string, ReturnType<typeof previewLink>>();

function LinkPreview({ url }: { url: string }) {
  const [preview, setPreview] =
    useState<Awaited<ReturnType<typeof previewLink>>>();
  useEffect(() => {
    let stale = false;
    const request = previews.get(url) ?? previewLink(url);
    previews.set(url, request);
    request
      .then((result) => !stale && setPreview(result))
      .catch(() => previews.delete(url));
    return () => {
      stale = true;
    };
  }, [url]);
  if (!preview?.title) return null;
  return (
    <S.Preview href={url} target="_blank" rel="noreferrer">
      {preview.image && (
        <img src={preview.image} alt="" referrerPolicy="no-referrer" />
      )}
      {preview.title}
    </S.Preview>
  );
}

export function ReactionChip({
  reaction,
  onClick,
}: {
  reaction: Reaction;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { emoji, mine, people } = reaction;
  return (
    <Chip
      theme={mine ? 'accent' : 'outline'}
      aria-pressed={mine}
      aria-label={`${emoji} 공감 ${people.length}명, 누가 공감했는지 보기`}
      onClick={onClick}
    >
      {emoji} {people.length}
    </Chip>
  );
}

export interface MessageItemProps {
  message: Message;
  mine: boolean;
  /** 같은 사람이 이어서 보낸 메시지면 이름을 다시 적지 않는다 */
  continued: boolean;
  /** 고정이나 검색에서 찾아온 메시지 */
  flash: boolean;
  onMenu: (message: Message, anchor: DOMRect) => void;
  onReaction: (message: Message, emoji: string, anchor: DOMRect) => void;
  onJump: (id: number) => void;
}

/** 길게 누르면 메뉴를 연다. 손을 뗄 때 따라오는 누르기는 막는다. */
function useLongPress(onPress: ((anchor: DOMRect) => void) | null) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const pressed = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  if (!onPress) return {};
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const element = event.currentTarget;
      pressed.current = false;
      start.current = { x: event.clientX, y: event.clientY };
      cancel();
      timer.current = setTimeout(() => {
        pressed.current = true;
        onPress(element.getBoundingClientRect());
      }, 450);
    },
    onPointerMove: (event: PointerEvent) => {
      const { x, y } = start.current;
      if (Math.hypot(event.clientX - x, event.clientY - y) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onTouchEnd: (event: TouchEvent) => {
      if (pressed.current) event.preventDefault();
    },
    onClickCapture: (event: MouseEvent) => {
      if (!pressed.current) return;
      pressed.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}

export function MessageItem({
  message,
  mine,
  continued,
  flash,
  onMenu,
  onReaction,
  onJump,
}: MessageItemProps) {
  const { author, replyTo, deleted, attachments, reactions } = message;
  const name = nameOf(author, '알 수 없음');
  const isMobile = useMobile();
  const press = useLongPress(
    isMobile && !deleted ? (anchor) => onMenu(message, anchor) : null,
  );
  const link = deleted ? null : linkPattern().exec(message.text)?.[0];
  return (
    <S.MessageRow
      $mine={mine}
      $flash={flash}
      data-message={message.id}
      aria-label={`${name}, ${formatTime(message.sentAt)}`}
    >
      {!mine &&
        (continued ? (
          <span />
        ) : (
          <PersonAvatar name={name} aria-hidden="true" />
        ))}
      <S.MessageContent $mine={mine}>
        {!mine && !continued && <small>{name}</small>}
        {message.forwarded && !deleted && <small>전달된 메시지</small>}
        <S.BubbleRow $mine={mine}>
          <S.Bubble $mine={mine} $deleted={deleted} {...press}>
            {replyTo && (
              <S.Reply type="button" onClick={() => onJump(replyTo.id)}>
                <strong>{nameOf(replyTo.author, '알 수 없음')}에게 답글</strong>
                <span>{replyTo.text || '파일'}</span>
              </S.Reply>
            )}
            {message.text && (
              <p>{deleted ? message.text : renderText(message)}</p>
            )}
            {attachments.map((file) => (
              <Attachment key={file.id} file={file} />
            ))}
            {link && <LinkPreview url={cleanLink(link)} />}
          </S.Bubble>
          <S.MessageMeta $mine={mine}>
            {message.unreadMembers > 0 && (
              <b aria-label={`${message.unreadMembers}명이 아직 읽지 않음`}>
                {message.unreadMembers}
              </b>
            )}
            {message.edited && <span>수정됨</span>}
            <time dateTime={message.sentAt}>{formatTime(message.sentAt)}</time>
          </S.MessageMeta>
          {!deleted && (
            <span data-actions>
              <IconButton
                theme="plain"
                size="medium"
                icon={iconMore}
                label={`${name} 메시지 메뉴`}
                onClick={(event) =>
                  onMenu(message, event.currentTarget.getBoundingClientRect())
                }
              />
            </span>
          )}
        </S.BubbleRow>
        {reactions.length > 0 && (
          <S.Chips>
            {reactions.map((reaction) => (
              <ReactionChip
                key={reaction.emoji}
                reaction={reaction}
                onClick={(event) =>
                  onReaction(
                    message,
                    reaction.emoji,
                    event.currentTarget.getBoundingClientRect(),
                  )
                }
              />
            ))}
          </S.Chips>
        )}
      </S.MessageContent>
    </S.MessageRow>
  );
}
