import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  StudentCouncilOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import {
  FilesService,
  type UploadedFileInfo,
} from '../providers/files.service.ts';

/** Types shown inside a page. Everything else, SVG and HTML included, is only downloaded. */
const INLINE_TYPES =
  /^(image\/(png|jpeg|gif|webp|avif|heic)|video\/(mp4|webm|quicktime))$/;

/** Files for tasks and chat. Upload one, then attach its id. */
@StudentCouncilOnly()
@Controller('/files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @UseInterceptors(FileInterceptor('file'))
  @Post('/')
  upload(
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file: UploadedFileInfo | undefined,
  ) {
    if (!file) throw new BadRequestException('Send a file in the "file" field');
    return this.files.save(request.authSession.user, file);
  }

  @Get('/:id')
  async download(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.files.open(request.authSession.user, id);
    const inline = INLINE_TYPES.test(file.mimeType);
    await new Promise<void>((resolve, reject) => {
      response.sendFile(
        file.storageKey,
        {
          root: file.directory,
          cacheControl: false,
          headers: {
            'Content-Type': inline ? file.mimeType : 'application/octet-stream',
            'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`,
            'Cache-Control': 'private, no-cache',
            'X-Content-Type-Options': 'nosniff',
          },
        },
        (error?: Error) => {
          // A client that stops reading, such as a seeking video player, is not an error.
          if (error && !response.headersSent) reject(error);
          else resolve();
        },
      );
    });
  }
}
