import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { FeedbackController } from './feedback.controller.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [FeedbackController],
})
export class FeedbackModule {}
