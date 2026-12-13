import { Module } from '@nestjs/common';
import { JoinedForumsController } from './joined-forums.controller.js';
import { JoinedForumsService } from './joined-forums.service.js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';

// SupabaseModule bersifat @Global, jadi SupabaseService tersedia tanpa import.
@Module({
  controllers: [JoinedForumsController],
  providers: [JoinedForumsService, SupabaseAuthGuard],
})
export class JoinedForumsModule {}
