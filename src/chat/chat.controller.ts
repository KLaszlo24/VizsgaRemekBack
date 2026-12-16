import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import {
  MessageListQueryDto,
  SendMessageDto,
  StartConversationDto,
} from './chat.dto.js';
import { ChatService } from './chat.service.js';

@Controller('chat')
@UseGuards(AuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  listConversations(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listConversations(user);
  }

  @Post('conversations')
  startConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: StartConversationDto,
  ) {
    return this.chatService.startConversation(user, input.participantId);
  }

  @Get('conversations/:id/messages')
  listMessages(
    @Param('id', ParseIntPipe) conversationId: number,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: MessageListQueryDto,
  ) {
    return this.chatService.listMessages(conversationId, user, query);
  }

  @Post('conversations/:id/messages')
  sendMessage(
    @Param('id', ParseIntPipe) conversationId: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: SendMessageDto,
  ) {
    return this.chatService.sendMessage(conversationId, user, input.body);
  }
}
