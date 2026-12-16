import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CreateEventDto, ListEventsQueryDto, UpdateEventDto } from './event.dto.js';
import { EventsService } from './events.service.js';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  list(@Query() query: ListEventsQueryDto) {
    return this.eventsService.list(query);
  }

  @Get('mine/registrations')
  @UseGuards(AuthGuard)
  myRegistrations(@CurrentUser() user: AuthenticatedUser) {
    return this.eventsService.myRegistrations(user);
  }

  @Get('mine/bookmarks')
  @UseGuards(AuthGuard)
  myBookmarks(@CurrentUser() user: AuthenticatedUser) {
    return this.eventsService.myBookmarks(user);
  }

  @Get(':id')
  getById(@Param('id', ParseIntPipe) id: number) {
    return this.eventsService.getById(id);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(@CurrentUser() user: AuthenticatedUser, @Body() input: CreateEventDto) {
    return this.eventsService.create(user, input);
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: UpdateEventDto,
  ) {
    return this.eventsService.update(id, user, input);
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.eventsService.remove(id, user);
  }

  @Post(':id/join')
  @UseGuards(AuthGuard)
  join(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.eventsService.join(id, user);
  }

  @Delete(':id/join')
  @UseGuards(AuthGuard)
  leave(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.eventsService.leave(id, user);
  }

  @Post(':id/bookmark')
  @UseGuards(AuthGuard)
  bookmark(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.eventsService.bookmark(id, user);
  }

  @Delete(':id/bookmark')
  @UseGuards(AuthGuard)
  unbookmark(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.eventsService.unbookmark(id, user);
  }
}
