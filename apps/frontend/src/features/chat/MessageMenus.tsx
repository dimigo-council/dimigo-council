import { useState } from 'react';
import {
  Button,
  Chip,
  Icon,
  IconButton,
  Input,
  type KitIcon,
} from '../../dimi-ui-kit/index.ts';
import {
  iconAddReaction,
  iconContentPaste,
  iconDelete,
  iconPin,
  iconReply,
  iconSearch,
  iconShare,
  iconStylusNote,
} from '../../dimi-ui-kit/icons';
import {
  CardHead,
  EmptyState,
  FilterChips,
  Note,
} from '../../components/ui/index.ts';
import { nameOf } from '../../lib/types.ts';
import { useMobile } from '../../lib/useMobile.ts';
import type { Message } from './api.ts';
import { emojiGroups, quickEmoji } from './emoji.ts';
import { FloatingPanel } from './FloatingPanel.tsx';
import * as S from './styles.ts';

export type MessageAction =
  'reply' | 'copy' | 'forward' | 'pin' | 'edit' | 'delete';

const items: [MessageAction, KitIcon, string][] = [
  ['reply', iconReply, '답글'],
  ['copy', iconContentPaste, '복사'],
  ['forward', iconShare, '전달'],
  ['pin', iconPin, '상단에 고정'],
  ['edit', iconStylusNote, '수정'],
  ['delete', iconDelete, '삭제'],
];

const isMine = (message: Message, emoji: string) =>
  message.reactions.some((item) => item.emoji === emoji && item.mine);

/** 메시지 메뉴. 수정과 삭제는 작성자만 할 수 있다. */
export function MessageMenu({
  message,
  anchor,
  editable,
  onAction,
  onEmoji,
  onMoreEmoji,
  onClose,
}: {
  message: Message;
  anchor: DOMRect;
  editable: boolean;
  onAction: (action: MessageAction) => void;
  onEmoji: (emoji: string) => void;
  onMoreEmoji: () => void;
  onClose: () => void;
}) {
  const isMobile = useMobile();
  return (
    <FloatingPanel
      anchor={anchor}
      width={200}
      label="메시지 메뉴"
      onClose={onClose}
    >
      {isMobile && (
        <S.QuickEmoji>
          {[...quickEmoji, '👀'].map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`${emoji} 공감`}
              aria-pressed={isMine(message, emoji)}
              onClick={() => onEmoji(emoji)}
            >
              {emoji}
            </button>
          ))}
          <button
            type="button"
            aria-label="이모지 더 보기"
            onClick={onMoreEmoji}
          >
            <Icon icon={iconAddReaction} size={24} />
          </button>
        </S.QuickEmoji>
      )}
      {!isMobile && (
        <CardHead>
          {quickEmoji.map((emoji) => (
            <Chip
              key={emoji}
              theme={isMine(message, emoji) ? 'accent' : 'outline'}
              aria-label={`${emoji} 공감`}
              aria-pressed={isMine(message, emoji)}
              onClick={() => onEmoji(emoji)}
            >
              {emoji}
            </Chip>
          ))}
          <IconButton
            theme="plain"
            size="medium"
            icon={iconAddReaction}
            label="이모지 더 보기"
            onClick={onMoreEmoji}
          />
        </CardHead>
      )}
      <S.MenuItems>
        {items
          .filter(
            ([action]) =>
              (editable || (action !== 'edit' && action !== 'delete')) &&
              // 모바일에서는 길게 누르면 메뉴가 열려 글을 고를 수 없으므로 복사를 둔다.
              (action !== 'copy' || (isMobile && message.text !== '')),
          )
          .map(([action, icon, label]) => (
            <S.MenuButton
              key={action}
              type="button"
              $danger={action === 'delete'}
              onClick={() => onAction(action)}
            >
              <Icon icon={icon} size={20} />
              {action === 'pin' && message.pinned ? '고정 해제' : label}
            </S.MenuButton>
          ))}
      </S.MenuItems>
    </FloatingPanel>
  );
}

/** 이모지 선택 */
export function EmojiPicker({
  message,
  anchor,
  onEmoji,
  onClose,
}: {
  message: Message;
  anchor: DOMRect;
  onEmoji: (emoji: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState(emojiGroups[0].name);
  const keyword = query.trim();
  const shown = keyword
    ? emojiGroups
        .flatMap((item) => item.items)
        .filter(([, words]) => words.includes(keyword))
    : (emojiGroups.find((item) => item.name === group)?.items ?? []);
  return (
    <FloatingPanel
      anchor={anchor}
      width={360}
      label="이모지 선택"
      onClose={onClose}
    >
      <Input
        type="search"
        leadingIcon={iconSearch}
        aria-label="이모지 찾기"
        placeholder="이모지 찾기"
        value={query}
        onClear={() => setQuery('')}
        onChange={(event) => setQuery(event.target.value)}
      />
      {!keyword && (
        <FilterChips
          aria-label="이모지 종류"
          value={group}
          onChange={setGroup}
          items={emojiGroups.map(({ name }) => ({ value: name, label: name }))}
        />
      )}
      {shown.length > 0 ? (
        <S.EmojiGrid>
          {shown.map(([emoji, words]) => (
            <button
              key={emoji}
              type="button"
              aria-label={words.split(' ')[0]}
              aria-pressed={isMine(message, emoji)}
              onClick={() => onEmoji(emoji)}
            >
              {emoji}
            </button>
          ))}
        </S.EmojiGrid>
      ) : (
        <EmptyState compact>찾는 이모지가 없어요.</EmptyState>
      )}
    </FloatingPanel>
  );
}

/** 누가 공감했는지와 공감·취소 버튼 (CHT-C5) */
export function ReactionPeople({
  message,
  emoji,
  anchor,
  onEmoji,
  onClose,
}: {
  message: Message;
  emoji: string;
  anchor: DOMRect;
  onEmoji: (emoji: string) => void;
  onClose: () => void;
}) {
  const reaction = message.reactions.find((item) => item.emoji === emoji);
  if (!reaction) return null;
  return (
    <FloatingPanel
      anchor={anchor}
      width={200}
      label={`${emoji} 공감한 사람`}
      onClose={onClose}
    >
      <Note>
        {emoji}{' '}
        {reaction.people
          .map((person) => nameOf(person, '알 수 없음'))
          .join(', ')}
      </Note>
      <Button size="small" onClick={() => onEmoji(emoji)}>
        {reaction.mine ? '공감 취소' : '나도 공감'}
      </Button>
    </FloatingPanel>
  );
}
