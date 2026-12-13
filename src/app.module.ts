import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { SupabaseModule } from './supabase/supabase.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ArticlesModule } from './articles/articles.module.js';
import { UploadsModule } from './uploads/uploads.module.js';
import { AiModule } from './ai/ai.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { ForumsModule } from './forums/forums.module.js';
import { ForumPostsModule } from './forum-posts/forum-posts.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ForumCommentsModule } from './forum-comments/forum-comments.module.js';
import { FollowsModule } from './follows/follows.module.js';
import { ProfilesModule } from './profiles/profiles.module.js';
import { JoinedForumsModule } from './joined-forums/joined-forums.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot({
      errorMessage:
        'Terlalu banyak permintaan, silakan coba beberapa saat lagi.',
      throttlers: [
        {
          name: 'default',
          ttl: 60000,
          limit: 60,
        },
      ],
    }),
    PrismaModule,
    SupabaseModule,
    AuthModule,
    ArticlesModule,
    UploadsModule,
    AiModule,
    ProfilesModule,
    ProfileModule,
    JoinedForumsModule,
    ForumsModule,
    ForumPostsModule,
    ForumCommentsModule,
    FollowsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
