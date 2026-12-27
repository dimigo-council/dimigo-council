import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Banner, Chip, IconButton } from '../../dimi-ui-kit/index.ts';
import {
  iconAlternateEmail,
  iconAttachFile,
  iconClose,
  iconSend,
} from '../../dimi-ui-kit/icons';
import { useAction } from '../../lib/useAction.ts';
import { nameOf } from '../../lib/types.ts';
import type { AttachedFile } from '../activities/api.ts';
import { useUpload } from '../files/FilePicker.tsx';
import {
  editMessage,
  postMessage,
  summaryOf,
  type Message,
  type RoomMember,
} from './api.ts';
import * as S from './styles.ts';

/** 답글을 달거나 고치는 중인 메시지 */
export interface Composing {
  mode: 'reply' | 'edit';
  message: Message;
}

/** 커서 바로 앞의 @와 이어진 글자 */
const mentionAt = (text: string, caret: number) =>
  /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, caret));

/** 메시지 쓰기 (CHT-C2~C4, CHT-U2). Enter로 보내고 Shift+Enter로 줄을 바꾼다. */
export function Composer({
  roomId,
  members,
  composing,
  onDone,
  onCancel,
}: {
  roomId: number;
  /** 멘션할 수 있는 참여자. 나는 빠져 있다. */
  members: RoomMember[];
  composing: Composing | null;
  /** 보내거나 고친 메시지. sent면 새로 보낸 것이다. */
  onDone: (message: Message, sent: boolean) => void;
  onCancel: () => void;
}) {
  const editing = composing?.mode === 'edit' ? composing.message : null;
  const [text, setText] = useState('');
  const [mentioned, setMentioned] = useState<RoomMember[]>([]);
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { uploading, upload } = useUpload();
  const { busy, error, run } = useAction('메시지를 보내지 못했어요.');

  /** 메시지를 고치기 전에 쓰던 글. 고치는 동안에만 있다. */
  const draft = useRef<{ text: string; mentioned: RoomMember[] } | null>(null);
  useEffect(() => {
    // 고치다 만 글이 새 메시지나 답글로 나가지 않게, 고치기 전에 쓰던 글로 되돌린다.
    if (draft.current && composing?.mode !== 'edit') {
      setText(draft.current.text);
      setMentioned(draft.current.mentioned);
      setQuery(null);
      draft.current = null;
    }
    if (!composing) return;
    if (composing.mode === 'edit') {
      draft.current ??= { text, mentioned };
      setQuery(null);
      setText(composing.message.text);
      const ids = new Set(composing.message.mentions.map(({ id }) => id));
      setMentioned(members.filter(({ id }) => ids.has(id)));
    }
    area.current?.focus();
    // 고르는 순간의 참여자만 쓰면 된다.
  }, [composing]);

  const found =
    query === null
      ? []
      : members.filter(({ name }) => name?.includes(query)).slice(0, 8);
  const pickIndex = Math.min(active, found.length - 1);

  const onType = (value: string, caret: number) => {
    setText(value);
    setQuery(mentionAt(value, caret)?.[1] ?? null);
    setActive(0);
  };
  const insert = (value: string, caret: number) => {
    onType(value, caret);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(caret, caret);
    });
  };
  const pick = (member: RoomMember) => {
    const caret = area.current?.selectionStart ?? text.length;
    const start = caret - (query?.length ?? 0);
    const name = `${member.name} `;
    insert(
      text.slice(0, start) + name + text.slice(caret),
      start + name.length,
    );
    setMentioned((current) => [
      ...current.filter(({ id }) => id !== member.id),
      member,
    ]);
  };
  const onMentionButton = () => {
    const caret = area.current?.selectionStart ?? text.length;
    const mark = /(^|\s)$/.test(text.slice(0, caret)) ? '@' : ' @';
    insert(
      text.slice(0, caret) + mark + text.slice(caret),
      caret + mark.length,
    );
  };

  const reset = () => {
    setText('');
    setMentioned([]);
    setFiles([]);
    setQuery(null);
  };
  // 파일이 있는 메시지는 고칠 때 글을 모두 지울 수 있다.
  const attached = editing ? editing.attachments : files;
  const empty = !text.trim() && attached.length === 0;
  const send = () => {
    if (empty || uploading || busy) return;
    const body = {
      text: text.trim(),
      // 고른 뒤에 지운 이름은 멘션하지 않는다.
      mentionIds: mentioned
        .filter(({ name }) => text.includes(`@${name}`))
        .map(({ id }) => id),
    };
    void run(async () => {
      const message = editing
        ? await editMessage(editing.id, body)
        : await postMessage(roomId, {
            ...body,
            ...(composing && { replyToId: composing.message.id }),
            fileIds: files.map(({ id }) => id),
          });
      // 고친 뒤에는 쓰던 글이 돌아온다.
      if (!editing) reset();
      onDone(message, !editing);
    }).then(() => area.current?.focus());
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // 한글을 조합하는 중의 Enter는 글자를 정하는 것이다.
    // Safari는 조합을 끝낸 뒤에 키를 알려주므로 keyCode 229로 가린다.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (found.length > 0) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActive((pickIndex + step + found.length) % found.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        pick(found[pickIndex]);
        return;
      }
    }
    if (event.key === 'Escape') {
      if (query !== null) setQuery(null);
      else if (composing) onCancel();
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };
  const addFiles = (picked: File[]) =>
    void upload(picked).then((uploaded) =>
      // 메시지 하나에 20개까지 붙일 수 있다.
      setFiles((current) => [...current, ...uploaded].slice(0, 20)),
    );

  return (
    <S.Composer
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        send();
      }}
    >
      {found.length > 0 && (
        <S.MentionList role="listbox" aria-label="멘션할 참여자">
          {found.map((member, index) => (
            <li key={member.id}>
              <S.MentionButton
                type="button"
                role="option"
                aria-selected={index === pickIndex}
                // 입력칸의 커서를 잃지 않게 한다.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(member)}
              >
                <S.TwoLines>
                  <strong>{member.name}</strong>
                  <span>{member.department ?? '부서 없음'}</span>
                </S.TwoLines>
              </S.MentionButton>
            </li>
          ))}
        </S.MentionList>
      )}
      {composing && (
        <S.ComposerNote>
          <S.TwoLines>
            <strong>
              {editing
                ? '메시지 수정'
                : `${nameOf(composing.message.author, '알 수 없음')}에게 답글`}
            </strong>
            <span>{summaryOf(composing.message)}</span>
          </S.TwoLines>
          <IconButton
            theme="plain"
            size="medium"
            icon={iconClose}
            label="취소"
            onClick={onCancel}
          />
        </S.ComposerNote>
      )}
      {files.length > 0 && !editing && (
        <S.Chips>
          {files.map((file) => (
            <Chip
              key={file.id}
              removeLabel={`${file.name} 빼기`}
              onRemove={() =>
                setFiles(files.filter(({ id }) => id !== file.id))
              }
            >
              {file.name}
            </Chip>
          ))}
        </S.Chips>
      )}
      {error && (
        <Banner theme="negative" role="alert">
          {error}
        </Banner>
      )}
      <S.ComposerRow>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            const picked = [...(event.target.files ?? [])];
            event.target.value = '';
            addFiles(picked);
          }}
        />
        <IconButton
          theme="plain"
          size="medium"
          icon={iconAttachFile}
          label={uploading ? '파일을 올리는 중' : '파일·이미지 올리기'}
          disabled={uploading || editing !== null}
          onClick={() => input.current?.click()}
        />
        <div>
          <textarea
            ref={area}
            rows={1}
            maxLength={5000}
            aria-label="메시지"
            placeholder={
              uploading ? '파일을 올리는 중이에요' : '메시지를 입력하세요'
            }
            value={text}
            onChange={(event) =>
              onType(event.target.value, event.target.selectionStart)
            }
            onKeyDown={onKeyDown}
            onPaste={(event) => {
              const pasted = [...event.clipboardData.files];
              if (pasted.length === 0 || editing) return;
              event.preventDefault();
              addFiles(pasted);
            }}
          />
          <IconButton
            theme="plain"
            size="medium"
            icon={iconAlternateEmail}
            label="멘션"
            onClick={onMentionButton}
          />
        </div>
        <IconButton
          type="submit"
          theme="plain"
          size="medium"
          icon={iconSend}
          label={editing ? '수정하기' : '보내기'}
          disabled={empty || uploading || busy}
        />
      </S.ComposerRow>
    </S.Composer>
  );
}
