import { api, apiResponse } from '../../lib/api.ts';
import type { AttachedFile } from '../activities/api.ts';

/** 업무 자료와 채팅 파일 (백엔드 /files). 먼저 올리고 받은 id를 업무나 메시지에 붙인다. */

export function uploadFile(file: File) {
  const body = new FormData();
  body.append('file', file);
  return api<AttachedFile>('/files', { method: 'POST', body });
}

/** 토큰이 필요해 주소로 바로 열 수 없다. 내용을 받아 온다. */
export async function fetchFile(id: string) {
  const response = await apiResponse(`/files/${id}`, { accept: '*/*' });
  return response.blob();
}

export function saveAs(url: string, name: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}

export async function downloadFile(file: AttachedFile) {
  const url = URL.createObjectURL(await fetchFile(file.id));
  saveAs(url, file.name);
  // 브라우저가 내려받기를 시작한 뒤에 지운다.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** 860 KB, 1.2 MB */
export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export const isImage = (file: AttachedFile) =>
  /^image\/(png|jpeg|gif|webp|avif|heic)$/.test(file.mimeType);
export const isVideo = (file: AttachedFile) =>
  file.mimeType.startsWith('video/');
