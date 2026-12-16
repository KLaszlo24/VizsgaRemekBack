import {
  ConflictException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateCategoryDto, ResolveFeedbackDto, ResolveReportDto, UpdateCategoryDto } from './admin.dto.js';
import { containsProfanity } from '../common/profanity.js';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  categories() {
    return this.prisma.eventCategory.findMany({ orderBy: { name: 'asc' } });
  }

  createCategory(input: CreateCategoryDto) {
    this.validateCategoryName(input.name);
    return this.prisma.eventCategory.create({ data: input }).catch((error: unknown) => {
      if (this.isUniqueViolation(error)) throw new ConflictException('Ez a kategória már létezik.');
      throw error;
    });
  }

  async updateCategory(id: number, input: UpdateCategoryDto) {
    await this.ensureCategory(id);
    if (input.name) this.validateCategoryName(input.name);
    try {
      return await this.prisma.eventCategory.update({ where: { id }, data: input });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('Ez a kategória már létezik.');
      throw error;
    }
  }

  async deleteCategory(id: number) {
    const category = await this.ensureCategory(id);
    const used = await this.prisma.event.count({ where: { category: category.name } });
    if (used > 0) {
      return this.prisma.eventCategory.update({ where: { id }, data: { isActive: false } });
    }
    await this.prisma.eventCategory.delete({ where: { id } });
    return { message: 'A kategória törölve.' };
  }

  listReports() {
    return this.prisma.eventReport.findMany({
      include: {
        event: { select: { id: true, title: true, organizer: { select: { id: true, username: true } } } },
        reporter: { select: { id: true, username: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async resolveReport(id: number, input: ResolveReportDto) {
    if (!['OPEN', 'REVIEWED', 'DISMISSED'].includes(input.status)) {
      throw new ConflictException('A jelentés állapota OPEN, REVIEWED vagy DISMISSED lehet.');
    }
    if (!(await this.prisma.eventReport.findUnique({ where: { id }, select: { id: true } }))) {
      throw new NotFoundException('A bejelentés nem található.');
    }
    return this.prisma.eventReport.update({
      where: { id },
      data: {
        status: input.status,
        adminNote: input.adminNote,
        resolvedAt: input.status === 'OPEN' ? null : new Date(),
      },
    });
  }

  async deleteEvent(id: number) {
    const event = await this.prisma.event.findUnique({ where: { id }, select: { id: true } });
    if (!event) throw new NotFoundException('A program nem található.');
    await this.prisma.event.delete({ where: { id } });
    return { message: 'A program adminisztrátori törlése megtörtént.' };
  }

  async setUserBan(id: number, isBanned: boolean) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!user) {
      throw new NotFoundException('A felhasználó nem található.');
    }
    if (user.role === 'ADMIN') throw new ConflictException('Admin felhasználó nem tiltható le.');
    return this.prisma.user.update({
      where: { id },
      data: { isBanned },
      select: { id: true, username: true, email: true, isBanned: true },
    });
  }

  async deleteUser(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!user) throw new NotFoundException('A felhasználó nem található.');
    if (user.role === 'ADMIN') throw new ConflictException('Admin felhasználó nem törölhető ezzel a művelettel.');
    await this.prisma.user.delete({ where: { id } });
    return { message: 'A felhasználó és kapcsolódó adatai törölve.' };
  }

  listFeedback() {
    return this.prisma.adminFeedback.findMany({
      include: { user: { select: { id: true, username: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async resolveFeedback(id: number, input: ResolveFeedbackDto) {
    if (!['OPEN', 'REVIEWED', 'CLOSED'].includes(input.status)) {
      throw new ConflictException('A visszajelzés állapota OPEN, REVIEWED vagy CLOSED lehet.');
    }
    if (!(await this.prisma.adminFeedback.findUnique({ where: { id }, select: { id: true } }))) {
      throw new NotFoundException('A visszajelzés nem található.');
    }
    return this.prisma.adminFeedback.update({ where: { id }, data: { status: input.status } });
  }

  private async ensureCategory(id: number) {
    const category = await this.prisma.eventCategory.findUnique({ where: { id } });
    if (!category) throw new NotFoundException('A kategória nem található.');
    return category;
  }

  private validateCategoryName(name: string) {
    if (containsProfanity(name)) {
      throw new BadRequestException('A kategória neve nem tartalmazhat sértő vagy trágár kifejezést.');
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
