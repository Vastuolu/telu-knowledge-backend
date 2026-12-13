import { Module } from '@nestjs/common';
import { ProfilesController } from './profiles.controller.js';
import { ArticlesModule } from '../articles/articles.module.js';

@Module({
  imports: [ArticlesModule],
  controllers: [ProfilesController],
})
export class ProfilesModule {}