import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@supabase/supabase-js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { ForumPostsService } from './forum-posts.service.js';
import { CreateForumPostDto } from './dto/create-forum-post.dto.js';
import { UpdateForumPostDto } from './dto/update-forum-post.dto.js';

@UseGuards(SupabaseAuthGuard)
@Controller()
export class ForumPostsController {
  constructor(private readonly forumPostsService: ForumPostsService) {}

  @Post('forums/:forumId/posts')
  createPost(
    @GetUser() user: User,
    @Param('forumId') forumId: string,
    @Body() dto: CreateForumPostDto,
  ) {
    return this.forumPostsService.createPost(user.id, forumId, dto);
  }

  @Get('forums/:forumId/posts')
  listPosts(@Param('forumId') forumId: string) {
    return this.forumPostsService.listPosts(forumId);
  }

  @Get('forum-posts')
  listAllPosts() {
    return this.forumPostsService.listAllPosts();
  }

  @Get('forum-posts/reposted')
  listRepostedPosts(@GetUser() user: User) {
    return this.forumPostsService.listRepostedPosts(user.id);
  }

    @Get('profiles/:userId/reposts')
  listUserReposts(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.forumPostsService.listRepostedPosts(userId);
  }

  @Get('forum-posts/:postId')

  @Get('forum-posts/:postId')
  getPost(@Param('postId', ParseUUIDPipe) postId: string) {
    return this.forumPostsService.getPost(postId);
  }

  @Patch('forum-posts/:postId')
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  updatePost(
    @GetUser() user: User,
    @Param('postId', ParseUUIDPipe) postId: string,
    @Body() dto: UpdateForumPostDto,
  ) {
    return this.forumPostsService.updatePost(user.id, postId, dto);
  }

  @Delete('forum-posts/:postId')
  deletePost(
    @GetUser() user: User,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.forumPostsService.deletePost(user.id, postId);
  }
}
