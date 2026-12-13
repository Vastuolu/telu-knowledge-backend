import { Module } from '@nestjs/common';
import { ArticlesController } from './articles.controller.js';
import { ArticlesService } from './articles.service.js';
import { CommentsService } from './comments.service.js';
import { RepostsService } from './reposts.service.js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { ArticleContentValidator } from './validators/article-content.validator.js';

@Module({
  controllers: [ArticlesController],
  providers: [
    ArticlesService,
    CommentsService,
    RepostsService,
    SupabaseAuthGuard,
    ArticleContentValidator,
  ],
  exports: [ArticlesService, CommentsService, RepostsService],
})
export class ArticlesModule {}
