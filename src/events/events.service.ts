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
import { containsProfanity } from '../common/profanity.js';
import type { CreateEventReportDto, CreateEventReviewDto } from './event-moderation.dto.js';

const eventInclude = {
  organizer: {
    select: { id: true, username: true, communityName: true, avatarUrl: true },
  },
  _count: { select: { registrations: true } },
} as const;

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories() {
    return this.prisma.eventCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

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
    this.validateText(input.title, input.description, input.location);
    await this.ensureCategoryIsActive(input.category);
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
    this.validateText(input.title, input.description, input.location);
    if (input.category) await this.ensureCategoryIsActive(input.category);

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
          if (event.organizerId === user.id) {
            throw new BadRequestException('A saját programodra nem jelentkezhetsz.');
          }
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
    const event = await this.prisma.event.findUnique({
      where: { id },
      select: { organizerId: true },
    });
    if (!event) throw new NotFoundException('A program nem található.');
    if (event.organizerId === user.id) {
      throw new BadRequestException('A saját programodról nem vonhatod vissza a jelentkezést.');
    }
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

  async report(id: number, user: AuthenticatedUser, input: CreateEventReportDto) {
    await this.ensureEventExists(id);
    this.validateText(input.reason);
    return this.prisma.eventReport.create({
      data: { eventId: id, reporterId: user.id, reason: input.reason.trim() },
    });
  }

  async review(id: number, user: AuthenticatedUser, input: CreateEventReviewDto, skipped = false) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: { registrations: { select: { userId: true } } },
    });
    if (!event) throw new NotFoundException('A program nem található.');
    if (event.endsAt > new Date()) {
      throw new BadRequestException('A program értékelése csak a program vége után lehetséges.');
    }
    if (input.targetId === user.id) throw new BadRequestException('Saját magadat nem értékelheted.');

    const isOrganizer = event.organizerId === user.id;
    const isAttendee = event.registrations.some((registration) => registration.userId === user.id);
    const targetIsOrganizer = event.organizerId === input.targetId;
    const targetIsAttendee = event.registrations.some((registration) => registration.userId === input.targetId);
    if ((!isOrganizer && !isAttendee) || (isOrganizer ? !targetIsAttendee : !targetIsOrganizer)) {
      throw new BadRequestException('Csak az esemény szervezői és résztvevői értékelhetik egymást.');
    }

    if (input.comment && containsProfanity(input.comment)) {
      throw new BadRequestException('A vélemény nem tartalmazhat sértő vagy trágár kifejezést.');
    }

    return this.prisma.eventReview.upsert({
      where: {
        eventId_authorId_targetId: { eventId: id, authorId: user.id, targetId: input.targetId },
      },
      create: {
        eventId: id,
        authorId: user.id,
        targetId: input.targetId,
        rating: skipped ? 5 : input.rating,
        comment: skipped ? null : input.comment?.trim(),
        isSkipped: skipped,
      },
      update: {
        rating: skipped ? 5 : input.rating,
        comment: skipped ? null : input.comment?.trim(),
        isSkipped: skipped,
      },
    });
  }

  async pendingReviews(user: AuthenticatedUser) {
    const events = await this.prisma.event.findMany({
      where: {
        endsAt: { lte: new Date() },
        OR: [
          { organizerId: user.id },
          { registrations: { some: { userId: user.id } } },
        ],
      },
      include: {
        organizer: { select: { id: true, username: true, avatarUrl: true } },
        registrations: { include: { user: { select: { id: true, username: true, avatarUrl: true } } } },
      },
      orderBy: { endsAt: 'desc' },
    });
    const reviews = await this.prisma.eventReview.findMany({
      where: { authorId: user.id },
      select: { eventId: true, targetId: true },
    });
    const submitted = new Set(reviews.map((review) => `${review.eventId}:${review.targetId}`));

    return events.flatMap((event) => {
      const targets = event.organizerId === user.id
        ? event.registrations.map(({ user: attendee }) => attendee)
        : [event.organizer];
      return targets
        .filter((target) => !submitted.has(`${event.id}:${target.id}`))
        .map((target) => ({ eventId: event.id, eventTitle: event.title, target }));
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

  private validateText(...values: (string | undefined)[]) {
    if (values.some((value) => value && containsProfanity(value))) {
      throw new BadRequestException('A szöveg nem tartalmazhat sértő vagy trágár kifejezést.');
    }
  }

  private async ensureCategoryIsActive(name: string) {
    const category = await this.prisma.eventCategory.findUnique({ where: { name } });
    if (!category || !category.isActive) {
      throw new BadRequestException('Válassz egy aktív programkategóriát.');
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
