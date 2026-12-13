import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ForumPostsController } from './forum-posts.controller.js';
import { ForumPostsService } from './forum-posts.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ForumPostsController],
  providers: [ForumPostsService],
  exports: [ForumPostsService],
})
export class ForumPostsModule {}
