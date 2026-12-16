import { Controller, Get, NotFoundException, Param, Res, UseGuards } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Response } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

function escapeIcs(value: string) {
  return value.replace(/\\/gu, '\\\\').replace(/\n/gu, '\\n').replace(/,/gu, '\\,').replace(/;/gu, '\\;');
}

function toIcsDate(value: Date) {
  return value.toISOString().replace(/[-:]/gu, '').replace(/\.\d{3}/u, '');
}

@Controller('calendar')
export class CalendarController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('mine')
  @UseGuards(AuthGuard)
  async mine(@CurrentUser() user: AuthenticatedUser) {
    let calendarToken = (await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { calendarToken: true },
    }))?.calendarToken;
    if (!calendarToken) {
      calendarToken = randomBytes(24).toString('base64url');
      await this.prisma.user.update({ where: { id: user.id }, data: { calendarToken } });
    }

    const baseUrl = process.env['API_PUBLIC_URL'] ?? `http://localhost:${process.env['PORT'] ?? 3000}`;
    return {
      events: await this.getUserEvents(user.id),
      googleCalendarSubscribeUrl: `${baseUrl}/api/calendar/feed/${calendarToken}.ics`,
      instructions: 'Google Naptárban: Más naptárak hozzáadása → URL alapján, majd illeszd be a hivatkozást.',
    };
  }

  @Get('feed/:token.ics')
  async feed(@Param('token') token: string, @Res() response: Response) {
    const user = await this.prisma.user.findUnique({
      where: { calendarToken: token },
      select: { id: true, username: true },
    });
    if (!user) throw new NotFoundException('A naptárhivatkozás nem érvényes.');
    const events = await this.getUserEvents(user.id);
    const entries = events.map((event) => [
      'BEGIN:VEVENT',
      `UID:event-${event.id}@kozossegiprogramok`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(event.startsAt)}`,
      `DTEND:${toIcsDate(event.endsAt)}`,
      `SUMMARY:${escapeIcs(event.title)}`,
      `DESCRIPTION:${escapeIcs(event.description)}`,
      `LOCATION:${escapeIcs(event.location)}`,
      'END:VEVENT',
    ].join('\r\n'));
    const content = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Kozossegi Programok//Calendar//HU',
      'CALSCALE:GREGORIAN',
      `X-WR-CALNAME:${escapeIcs(`${user.username} naptára`)}`,
      ...entries,
      'END:VCALENDAR',
    ].join('\r\n');
    response.type('text/calendar; charset=utf-8').send(content);
  }

  private getUserEvents(userId: number) {
    return this.prisma.event.findMany({
      where: {
        endsAt: { gte: new Date() },
        OR: [
          { organizerId: userId },
          { registrations: { some: { userId } } },
        ],
      },
      orderBy: { startsAt: 'asc' },
      select: {
        id: true,
        title: true,
        description: true,
        startsAt: true,
        endsAt: true,
        location: true,
      },
    });
  }
}
