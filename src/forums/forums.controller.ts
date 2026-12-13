import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { User } from '@supabase/supabase-js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { BEARER_AUTH_NAME } from '../common/swagger/swagger.setup.js';
import { ForumsService } from './forums.service.js';
import { CreateForumDto } from './dto/create-forum.dto.js';
import { UpdateForumDto } from './dto/update-forum.dto.js';

@ApiTags('Forums')
@ApiBearerAuth(BEARER_AUTH_NAME)
@UseGuards(SupabaseAuthGuard)
@Controller('forums')
export class ForumsController {
  constructor(private readonly forumsService: ForumsService) {}

  @Post()
  createForum(@GetUser() user: User, @Body() dto: CreateForumDto) {
    return this.forumsService.createForum(user.id, dto);
  }

  @Get()
  getAllForums() {
    return this.forumsService.getAllForums();
  }

  @Get('joined')
  getJoinedForums(@GetUser() user: User) {
    return this.forumsService.getJoinedForums(user.id);
  }

  @Get('recommendations')
  getForumRecommendations(@GetUser() user: User) {
    return this.forumsService.getForumRecommendations(user.id);
  }

  @Get(':id')
  getForumById(@Param('id', ParseUUIDPipe) id: string) {
    return this.forumsService.getForumById(id);
  }

  @Patch(':id')
  updateForum(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateForumDto,
  ) {
    return this.forumsService.updateForum(user.id, id, dto);
  }

  @Delete(':id')
  deleteForum(@GetUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.forumsService.deleteForum(user.id, id);
  }

  @Post(':id/join')
  @HttpCode(200)
  joinForum(@GetUser() user: User, @Param('id') id: string) {
    return this.forumsService.joinForum(user.id, id);
  }

  @Delete(':id/join')
  @HttpCode(200)
  leaveForum(@GetUser() user: User, @Param('id') id: string) {
    return this.forumsService.leaveForum(user.id, id);
  }
}
