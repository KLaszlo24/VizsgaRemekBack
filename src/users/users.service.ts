import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        communityName: true,
        avatarUrl: true,
        createdAt: true,
        _count: { select: { events: true, registrations: true } },
        events: {
          where: { endsAt: { gte: new Date() } },
          orderBy: { startsAt: 'asc' },
          include: {
            organizer: { select: { id: true, username: true, communityName: true, avatarUrl: true } },
            _count: { select: { registrations: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('A felhasználó nem található.');
    return {
      ...user,
      stats: {
        organizedPrograms: user._count.events,
        registrations: user._count.registrations,
      },
      _count: undefined,
    };
  }

  async updateProfile(id: number, input: { avatarUrl?: string | null }) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!user) throw new NotFoundException('A felhasználó nem található.');

    return this.prisma.user.update({
      where: { id },
      data: { avatarUrl: input.avatarUrl },
      select: {
        id: true,
        username: true,
        communityName: true,
        avatarUrl: true,
      },
    });
  }
}
