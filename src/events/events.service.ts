import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { CreateEventDto, ListEventsQueryDto, UpdateEventDto } from './event.dto.js';

const eventInclude = {
  organizer: {
    select: { id: true, username: true, communityName: true, avatarUrl: true },
  },
  _count: { select: { registrations: true } },
} as const;

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListEventsQueryDto) {
    const where: Prisma.EventWhereInput = {
      endsAt: { gte: new Date() },
      ...(query.category ? { category: { equals: query.category } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search } },
              { description: { contains: query.search } },
              { location: { contains: query.search } },
            ],
          }
        : {}),
    };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.event.findMany({
        where,
        include: eventInclude,
        orderBy: { startsAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.event.count({ where }),
    ]);

    return { items, page, pageSize, total, pageCount: Math.ceil(total / pageSize) };
  }

  async getById(id: number) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: eventInclude,
    });
    if (!event) throw new NotFoundException('A program nem található.');
    return event;
  }

  async create(user: AuthenticatedUser, input: CreateEventDto) {
    this.validateSchedule(input.startsAt, input.endsAt);
    return this.prisma.event.create({
      data: {
        title: input.title,
        description: input.description,
        imageUrl: input.imageUrl,
        category: input.category,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        location: input.location,
        capacity: input.capacity,
        price: input.price ?? 0,
        organizerId: user.id,
      },
      include: eventInclude,
    });
  }

  async update(id: number, user: AuthenticatedUser, input: UpdateEventDto) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) throw new NotFoundException('A program nem található.');
    if (event.organizerId !== user.id) {
      throw new ForbiddenException('Csak a program szervezője módosíthatja ezt a programot.');
    }

    const startsAt = input.startsAt ? new Date(input.startsAt) : event.startsAt;
    const endsAt = input.endsAt ? new Date(input.endsAt) : event.endsAt;
    this.validateSchedule(startsAt, endsAt);

    if (input.capacity !== undefined) {
      const registered = await this.prisma.eventRegistration.count({ where: { eventId: id } });
      if (input.capacity < registered) {
        throw new BadRequestException('A férőhely nem lehet kisebb a már jelentkezők számánál.');
      }
    }

    return this.prisma.event.update({
      where: { id },
      data: {
        ...input,
        ...(input.startsAt ? { startsAt } : {}),
        ...(input.endsAt ? { endsAt } : {}),
      },
      include: eventInclude,
    });
  }

  async remove(id: number, user: AuthenticatedUser) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) throw new NotFoundException('A program nem található.');
    if (event.organizerId !== user.id) {
      throw new ForbiddenException('Csak a program szervezője törölheti ezt a programot.');
    }
    await this.prisma.event.delete({ where: { id } });
    return { message: 'A program törölve.' };
  }

  async join(id: number, user: AuthenticatedUser) {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const event = await transaction.event.findUnique({ where: { id } });
          if (!event) throw new NotFoundException('A program nem található.');
          if (event.startsAt <= new Date()) {
            throw new BadRequestException('Erre a programra már nem lehet jelentkezni.');
          }
          const count = await transaction.eventRegistration.count({ where: { eventId: id } });
          if (count >= event.capacity) throw new ConflictException('A program betelt.');
          await transaction.eventRegistration.create({ data: { eventId: id, userId: user.id } });
          return { message: 'Sikeresen jelentkeztél a programra.' };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('Már jelentkeztél erre a programra.');
      }
      throw error;
    }
  }

  async leave(id: number, user: AuthenticatedUser) {
    const registration = await this.prisma.eventRegistration.findUnique({
      where: { eventId_userId: { eventId: id, userId: user.id } },
    });
    if (!registration) throw new NotFoundException('Ehhez a programhoz nem tartozik jelentkezésed.');
    await this.prisma.eventRegistration.delete({ where: { id: registration.id } });
    return { message: 'A jelentkezést visszavontad.' };
  }

  async bookmark(id: number, user: AuthenticatedUser) {
    await this.ensureEventExists(id);
    await this.prisma.eventBookmark.upsert({
      where: { eventId_userId: { eventId: id, userId: user.id } },
      create: { eventId: id, userId: user.id },
      update: {},
    });
    return { message: 'A program elmentve.' };
  }

  async unbookmark(id: number, user: AuthenticatedUser) {
    const bookmark = await this.prisma.eventBookmark.findUnique({
      where: { eventId_userId: { eventId: id, userId: user.id } },
    });
    if (!bookmark) throw new NotFoundException('A program nincs a mentett programjaid között.');
    await this.prisma.eventBookmark.delete({ where: { id: bookmark.id } });
    return { message: 'A program eltávolítva a mentettek közül.' };
  }

  async myRegistrations(user: AuthenticatedUser) {
    return this.prisma.eventRegistration.findMany({
      where: { userId: user.id, event: { endsAt: { gte: new Date() } } },
      include: { event: { include: eventInclude } },
      orderBy: { event: { startsAt: 'asc' } },
    });
  }

  async myBookmarks(user: AuthenticatedUser) {
    return this.prisma.eventBookmark.findMany({
      where: { userId: user.id },
      include: { event: { include: eventInclude } },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async ensureEventExists(id: number) {
    const event = await this.prisma.event.findUnique({ where: { id }, select: { id: true } });
    if (!event) throw new NotFoundException('A program nem található.');
  }

  private validateSchedule(startsAt: string | Date, endsAt: string | Date) {
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      throw new BadRequestException('A program befejezési idejének a kezdés után kell lennie.');
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
