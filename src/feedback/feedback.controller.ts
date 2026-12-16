import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { containsProfanity } from '../common/profanity.js';
import { BadRequestException } from '@nestjs/common';
import { CreateFeedbackDto } from './feedback.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('feedback')
@UseGuards(AuthGuard)
export class FeedbackController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() input: CreateFeedbackDto) {
    if (containsProfanity(input.subject) || containsProfanity(input.message)) {
      throw new BadRequestException('A visszajelzés nem tartalmazhat sértő vagy trágár kifejezést.');
    }
    return this.prisma.adminFeedback.create({
      data: { userId: user.id, subject: input.subject.trim(), message: input.message.trim() },
    });
  }
}
