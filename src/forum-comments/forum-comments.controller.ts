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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { User } from '@supabase/supabase-js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { BEARER_AUTH_NAME } from '../common/swagger/swagger.setup.js';
import { ForumCommentsService } from './forum-comments.service.js';
import { CreateForumCommentDto } from './dto/create-forum-comment.dto.js';
import { UpdateForumCommentDto } from './dto/update-forum-comment.dto.js';

@ApiTags('Forum Comments')
@ApiBearerAuth(BEARER_AUTH_NAME)
@UseGuards(SupabaseAuthGuard)
@Controller()
export class ForumCommentsController {
  constructor(private readonly forumCommentsService: ForumCommentsService) {}

  @Post('forum-posts/:postId/comments')
  createComment(
    @GetUser() user: User,
    @Param('postId', ParseUUIDPipe) postId: string,
    @Body() dto: CreateForumCommentDto,
  ) {
    return this.forumCommentsService.createComment(user.id, postId, dto);
  }

  @Get('forum-posts/:postId/comments')
  listComments(@Param('postId', ParseUUIDPipe) postId: string) {
    return this.forumCommentsService.listComments(postId);
  }

  @Get('forum-comments/:commentId')
  getComment(@Param('commentId', ParseUUIDPipe) commentId: string) {
    return this.forumCommentsService.getComment(commentId);
  }

  @Patch('forum-comments/:commentId')
  updateComment(
    @GetUser() user: User,
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() dto: UpdateForumCommentDto,
  ) {
    return this.forumCommentsService.updateComment(user.id, commentId, dto);
  }

  @Delete('forum-comments/:commentId')
  deleteComment(
    @GetUser() user: User,
    @Param('commentId', ParseUUIDPipe) commentId: string,
  ) {
    return this.forumCommentsService.deleteComment(user.id, commentId);
  }
}