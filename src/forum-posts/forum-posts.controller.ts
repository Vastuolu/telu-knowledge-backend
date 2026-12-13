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
  listPosts(@GetUser() user: User, @Param('forumId') forumId: string) {
    return this.forumPostsService.listPosts(forumId, user.id);
  }

  @Get('forum-posts')
  listAllPosts(@GetUser() user: User) {
    return this.forumPostsService.listAllPosts(user.id);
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
  getPost(
    @GetUser() user: User,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.forumPostsService.getPost(postId, user.id);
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

  @Post('forum-posts/:postId/repost')
  @HttpCode(200)
  toggleRepost(
    @GetUser() user: User,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.forumPostsService.toggleRepost(user.id, postId);
  }

  @Get('forum-posts/:postId/repost/status')
  getRepostStatus(
    @GetUser() user: User,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.forumPostsService.getRepostStatus(user.id, postId);
  }

  @Post('forum-posts/:postId/like')
  @HttpCode(200)
  toggleLike(
    @GetUser() user: User,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.forumPostsService.toggleLike(user.id, postId);
  }
}
