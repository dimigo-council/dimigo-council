import { Module } from '@nestjs/common';
import {
  ChatMessagesController,
  ChatRoomsController,
} from './controllers/chat.controller.ts';
import { ChatMessagesService } from './providers/chat-messages.service.ts';
import { ChatRoomsService } from './providers/chat-rooms.service.ts';
import { LinkPreviewService } from './providers/link-preview.service.ts';

@Module({
  controllers: [ChatRoomsController, ChatMessagesController],
  providers: [ChatRoomsService, ChatMessagesService, LinkPreviewService],
})
export class ChatModule {}
