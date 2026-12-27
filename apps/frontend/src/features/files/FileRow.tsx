import { IconButton } from '../../dimi-ui-kit/index.ts';
import {
  iconClose,
  iconDownload,
  iconDraft,
  iconImage,
} from '../../dimi-ui-kit/icons';
import { ItemRow, useToast } from '../../components/ui/index.ts';
import { errorMessage } from '../../lib/api.ts';
import type { AttachedFile } from '../activities/api.ts';
import { downloadFile, formatSize, isImage } from './api.ts';

/** 카드 안의 파일 한 줄: 이름, 크기(또는 설명), 내려받기 */
export function FileRow({
  file,
  text,
  onRemove,
}: {
  file: AttachedFile;
  text?: string;
  onRemove?: () => void;
}) {
  const toast = useToast();
  return (
    <ItemRow
      icon={isImage(file) ? iconImage : iconDraft}
      title={file.name}
      text={text ?? formatSize(file.size)}
      asideAction
      aside={
        <>
          <IconButton
            theme="plain"
            size="medium"
            icon={iconDownload}
            label={`${file.name} 내려받기`}
            onClick={() =>
              void downloadFile(file).catch((caught: unknown) =>
                toast(errorMessage(caught, '파일을 내려받지 못했어요.')),
              )
            }
          />
          {onRemove && (
            <IconButton
              theme="plain"
              size="medium"
              icon={iconClose}
              label={`${file.name} 빼기`}
              onClick={onRemove}
            />
          )}
        </>
      }
    />
  );
}
