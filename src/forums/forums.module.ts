import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ForumsController } from './forums.controller.js';
import { ForumsService } from './forums.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ForumsController],
  providers: [ForumsService],
})
export class ForumsModule {}
