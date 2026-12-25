import { resolve } from 'node:path';
import type { ConfigService } from '@nestjs/config';

/** Where uploads are stored. A relative path is read from the working directory. */
export function uploadDirectory(config: ConfigService): string {
  return resolve(config.get<string>('UPLOAD_DIR') || 'uploads');
}
