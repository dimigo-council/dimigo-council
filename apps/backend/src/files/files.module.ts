import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { FilesController } from './controllers/files.controller.ts';
import { FilesService } from './providers/files.service.ts';
import { uploadDirectory } from './upload-directory.ts';

const MAX_FILE_BYTES = 100 * 1024 * 1024;

@Module({
  imports: [
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        dest: uploadDirectory(config),
        limits: { files: 1, fileSize: MAX_FILE_BYTES },
      }),
    }),
  ],
  controllers: [FilesController],
  providers: [FilesService],
})
export class FilesModule {}
