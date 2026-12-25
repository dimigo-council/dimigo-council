import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  StudentCouncilOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import { ParseRowIdPipe } from '#/common/ids';
import { validated } from '#/common/validation';
import {
  createRoomDtoSchema,
  editMessageDtoSchema,
  forwardDtoSchema,
  inviteDtoSchema,
  linkPreviewQuerySchema,
  messageSearchQuerySchema,
  messagesQuerySchema,
  postMessageDtoSchema,
  readDtoSchema,
  renameRoomDtoSchema,
  roomAttachmentsQuerySchema,
  type CreateRoomDto,
  type EditMessageDto,
  type ForwardDto,
  type InviteDto,
  type LinkPreviewQuery,
  type MessageSearchQuery,
  type MessagesQuery,
  type PostMessageDto,
  type ReadDto,
  type RenameRoomDto,
  type RoomAttachmentsQuery,
} from '../dto/chat.dto.ts';
import { ChatMessagesService } from '../providers/chat-messages.service.ts';
import { ChatRoomsService } from '../providers/chat-rooms.service.ts';
import { LinkPreviewService } from '../providers/link-preview.service.ts';

/** 채팅방 (5.8) */
@StudentCouncilOnly()
@Controller('/chat/rooms')
export class ChatRoomsController {
  constructor(
    private readonly rooms: ChatRoomsService,
    private readonly messages: ChatMessagesService,
  ) {}

  @Get('/')
  list(@Req() request: AuthenticatedRequest) {
    return this.rooms.list(request.authSession.user);
  }

  @Post('/')
  create(
    @Req() request: AuthenticatedRequest,
    @Body(validated(createRoomDtoSchema))
    body: CreateRoomDto,
  ) {
    return this.rooms.create(request.authSession.user, body);
  }

  @Get('/:id')
  get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.rooms.get(request.authSession.user, id);
  }

  @Patch('/:id')
  rename(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(renameRoomDtoSchema))
    body: RenameRoomDto,
  ) {
    return this.rooms.rename(request.authSession.user, id, body.name);
  }

  @Get('/:id/members')
  listMembers(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.rooms.listMembers(request.authSession.user, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('/:id/members')
  invite(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(inviteDtoSchema))
    body: InviteDto,
  ) {
    return this.rooms.invite(request.authSession.user, id, body.userIds);
  }

  /** 업무 채팅방 only. */
  @Put('/:id/members/me')
  join(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.rooms.join(request.authSession.user, id);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/:id/members/me')
  async leave(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ): Promise<void> {
    await this.rooms.leave(request.authSession.user, id);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Put('/:id/pin')
  async pin(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ): Promise<void> {
    await this.rooms.setPinned(request.authSession.user, id, true);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/:id/pin')
  async unpin(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ): Promise<void> {
    await this.rooms.setPinned(request.authSession.user, id, false);
  }

  @Get('/:id/messages')
  listMessages(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Query(validated(messagesQuerySchema))
    query: MessagesQuery,
  ) {
    return this.messages.list(request.authSession.user, id, query);
  }

  @Post('/:id/messages')
  post(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(postMessageDtoSchema))
    body: PostMessageDto,
  ) {
    return this.messages.post(request.authSession.user, id, body);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Put('/:id/read')
  async markRead(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(readDtoSchema))
    body: ReadDto,
  ): Promise<void> {
    await this.messages.markRead(request.authSession.user, id, body.messageId);
  }

  @Get('/:id/pinned-messages')
  listPinned(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.messages.listPinned(request.authSession.user, id);
  }

  @Get('/:id/search')
  search(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Query(validated(messageSearchQuerySchema))
    query: MessageSearchQuery,
  ) {
    return this.messages.search(request.authSession.user, id, query);
  }

  @Get('/:id/attachments')
  listAttachments(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Query(validated(roomAttachmentsQuerySchema))
    query: RoomAttachmentsQuery,
  ) {
    return this.messages.listAttachments(request.authSession.user, id, query);
  }
}

@StudentCouncilOnly()
@Controller('/chat')
export class ChatMessagesController {
  constructor(
    private readonly messages: ChatMessagesService,
    private readonly links: LinkPreviewService,
  ) {}

  @Get('/link-preview')
  previewLink(
    @Query(validated(linkPreviewQuerySchema))
    query: LinkPreviewQuery,
  ) {
    return this.links.preview(query.url);
  }

  @Get('/messages/:id')
  get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.messages.get(request.authSession.user, id);
  }

  @Patch('/messages/:id')
  edit(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(editMessageDtoSchema))
    body: EditMessageDto,
  ) {
    return this.messages.edit(request.authSession.user, id, body);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/messages/:id')
  async remove(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ): Promise<void> {
    await this.messages.remove(request.authSession.user, id);
  }

  @Post('/messages/:id/forward')
  forward(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(forwardDtoSchema))
    body: ForwardDto,
  ) {
    return this.messages.forward(request.authSession.user, id, body);
  }

  @Put('/messages/:id/reactions/:emoji')
  react(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Param('emoji') emoji: string,
  ) {
    return this.messages.setReaction(request.authSession.user, id, emoji, true);
  }

  @Delete('/messages/:id/reactions/:emoji')
  unreact(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Param('emoji') emoji: string,
  ) {
    return this.messages.setReaction(
      request.authSession.user,
      id,
      emoji,
      false,
    );
  }

  @Put('/messages/:id/pin')
  pin(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.messages.setPinned(request.authSession.user, id, true);
  }

  @Delete('/messages/:id/pin')
  unpin(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.messages.setPinned(request.authSession.user, id, false);
  }
}
