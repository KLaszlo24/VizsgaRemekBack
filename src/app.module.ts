import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { EventsModule } from './events/events.module.js';
import { UsersModule } from './users/users.module.js';
import { ChatModule } from './chat/chat.module.js';
import { AdminModule } from './admin/admin.module.js';
import { CalendarModule } from './calendar/calendar.module.js';
import { FeedbackModule } from './feedback/feedback.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    EventsModule,
    UsersModule,
    ChatModule,
    AdminModule,
    CalendarModule,
    FeedbackModule,
    NotificationsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
