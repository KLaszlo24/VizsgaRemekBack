import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { MessageListQueryDto } from './chat.dto.js';
import { containsProfanity } from '../common/profanity.js';

const participantSelect = {
  id: true,
  username: true,
  communityName: true,
  avatarUrl: true,
} as const;

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async listConversations(user: AuthenticatedUser) {
    const conversations = await this.prisma.conversation.findMany({
      where: { OR: [{ firstUserId: user.id }, { secondUserId: user.id }] },
      include: {
        firstUser: { select: participantSelect },
        secondUser: { select: participantSelect },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: participantSelect } },
        },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return conversations.map((conversation) => ({
      id: conversation.id,
      participant:
        conversation.firstUserId === user.id
          ? conversation.secondUser
          : conversation.firstUser,
      lastMessage: conversation.messages[0] ?? null,
      messageCount: conversation._count.messages,
      updatedAt: conversation.updatedAt,
    }));
  }

  async startConversation(user: AuthenticatedUser, participantId: number) {
    if (participantId === user.id) {
      throw new BadRequestException('Saját magaddal nem indíthatsz beszélgetést.');
    }

    const participant = await this.prisma.user.findUnique({
      where: { id: participantId },
      select: participantSelect,
    });
    if (!participant) throw new NotFoundException('A felhasználó nem található.');

    const [firstUserId, secondUserId] = [user.id, participantId].sort((a, b) => a - b);
    const conversation = await this.prisma.conversation.upsert({
      where: { firstUserId_secondUserId: { firstUserId, secondUserId } },
      create: { firstUserId, secondUserId },
      update: {},
      include: {
        firstUser: { select: participantSelect },
        secondUser: { select: participantSelect },
      },
    });

    return {
      id: conversation.id,
      participant:
        conversation.firstUserId === user.id
          ? conversation.secondUser
          : conversation.firstUser,
      createdAt: conversation.createdAt,
    };
  }

  async listMessages(
    conversationId: number,
    user: AuthenticatedUser,
    query: MessageListQueryDto,
  ) {
    await this.ensureParticipant(conversationId, user.id);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const [descendingMessages, total] = await this.prisma.$transaction([
      this.prisma.chatMessage.findMany({
        where: { conversationId },
        include: { sender: { select: participantSelect } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.chatMessage.count({ where: { conversationId } }),
    ]);

    return {
      items: descendingMessages.reverse(),
      page,
      pageSize,
      total,
      pageCount: Math.ceil(total / pageSize),
    };
  }

  async sendMessage(conversationId: number, user: AuthenticatedUser, body: string) {
    if (containsProfanity(body)) {
      throw new BadRequestException('Az üzenet nem tartalmazhat sértő vagy trágár kifejezést.');
    }
    await this.ensureParticipant(conversationId, user.id);
    const message = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.chatMessage.create({
        data: { conversationId, senderId: user.id, body: body.trim() },
        include: { sender: { select: participantSelect } },
      });
      await transaction.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });
      return created;
    });
    return message;
  }

  private async ensureParticipant(conversationId: number, userId: number) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { firstUserId: true, secondUserId: true },
    });
    if (!conversation) throw new NotFoundException('A beszélgetés nem található.');
    if (conversation.firstUserId !== userId && conversation.secondUserId !== userId) {
      throw new ForbiddenException('Ehhez a beszélgetéshez nincs hozzáférésed.');
    }
  }
}
