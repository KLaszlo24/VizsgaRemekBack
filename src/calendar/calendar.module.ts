import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CalendarController } from './calendar.controller.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [CalendarController],
})
export class CalendarModule {}
