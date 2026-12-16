import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { AdminService } from './admin.service.js';
import { CreateCategoryDto, ResolveFeedbackDto, ResolveReportDto, UpdateCategoryDto } from './admin.dto.js';
import { IsBoolean } from 'class-validator';

class BanUserDto {
  @IsBoolean()
  isBanned!: boolean;
}

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('categories')
  categories() {
    return this.adminService.categories();
  }

  @Post('categories')
  createCategory(@Body() input: CreateCategoryDto) {
    return this.adminService.createCategory(input);
  }

  @Patch('categories/:id')
  updateCategory(@Param('id', ParseIntPipe) id: number, @Body() input: UpdateCategoryDto) {
    return this.adminService.updateCategory(id, input);
  }

  @Delete('categories/:id')
  deleteCategory(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteCategory(id);
  }

  @Get('reports')
  reports() {
    return this.adminService.listReports();
  }

  @Patch('reports/:id')
  resolveReport(@Param('id', ParseIntPipe) id: number, @Body() input: ResolveReportDto) {
    return this.adminService.resolveReport(id, input);
  }

  @Delete('events/:id')
  deleteEvent(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteEvent(id);
  }

  @Patch('users/:id/ban')
  setUserBan(@Param('id', ParseIntPipe) id: number, @Body() input: BanUserDto) {
    return this.adminService.setUserBan(id, input.isBanned);
  }

  @Delete('users/:id')
  deleteUser(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteUser(id);
  }

  @Get('feedback')
  feedback() {
    return this.adminService.listFeedback();
  }

  @Patch('feedback/:id')
  resolveFeedback(@Param('id', ParseIntPipe) id: number, @Body() input: ResolveFeedbackDto) {
    return this.adminService.resolveFeedback(id, input);
  }
}
