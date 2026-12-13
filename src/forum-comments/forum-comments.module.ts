import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ForumCommentsController } from './forum-comments.controller.js';
import { ForumCommentsService } from './forum-comments.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ForumCommentsController],
  providers: [ForumCommentsService],
  exports: [ForumCommentsService],
})
export class ForumCommentsModule {}