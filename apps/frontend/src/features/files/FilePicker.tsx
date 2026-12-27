import { useRef, useState } from 'react';
import { Button, TextButton } from '../../dimi-ui-kit/index.ts';
import { iconAdd, iconAttachFile } from '../../dimi-ui-kit/icons';
import { useToast } from '../../components/ui/index.ts';
import { errorMessage } from '../../lib/api.ts';
import type { AttachedFile } from '../activities/api.ts';
import { uploadFile } from './api.ts';

/** 서버의 파일 크기 제한 */
const MAX_BYTES = 100 * 1024 * 1024;

/** 고른 파일을 하나씩 올린다. 실패한 파일은 알리고 나머지를 이어서 올린다. */
export function useUpload() {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const upload = async (list: Iterable<File>) => {
    setUploading(true);
    const uploaded: AttachedFile[] = [];
    for (const file of list) {
      if (file.size > MAX_BYTES) {
        toast(`${file.name}: 100MB까지 올릴 수 있어요.`);
        continue;
      }
      try {
        uploaded.push(await uploadFile(file));
      } catch (caught) {
        toast(errorMessage(caught, `${file.name}을 올리지 못했어요.`));
      }
    }
    setUploading(false);
    return uploaded;
  };
  return { uploading, upload };
}

/** 파일 추가 버튼. 고르면 바로 올리고 올린 파일을 넘긴다. */
export function FilePicker({
  onUploaded,
  text = false,
}: {
  onUploaded: (files: AttachedFile[]) => void;
  /** 카드 제목 옆의 글자 버튼 */
  text?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { uploading, upload } = useUpload();
  const label = uploading ? '올리는 중' : '파일 추가';
  const props = {
    disabled: uploading,
    onClick: () => input.current?.click(),
  };
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const picked = [...(event.target.files ?? [])];
          // 같은 파일을 다시 고를 수 있게 비운다.
          event.target.value = '';
          void upload(picked).then(
            (files) => files.length > 0 && onUploaded(files),
          );
        }}
      />
      {text ? (
        <TextButton size="small" leadingIcon={iconAdd} {...props}>
          {label}
        </TextButton>
      ) : (
        <Button leadingIcon={iconAttachFile} {...props}>
          {label}
        </Button>
      )}
    </>
  );
}
