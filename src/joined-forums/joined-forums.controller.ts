import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { User } from '@supabase/supabase-js';
import { JoinedForumsService } from './joined-forums.service.js';
import { JoinedForumListResponseDto } from './dto/joined-forum-response.dto.js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { BEARER_AUTH_NAME } from '../common/swagger/swagger.setup.js';
import { ApiErrorResponseDto } from '../common/swagger/api-response.dto.js';

// PENTING: route statis `communities/joined` harus terdaftar SEBELUM route dinamis
// `communities/:id` milik modul komunitas lain. Taruh JoinedForumsModule lebih awal
// di `imports` AppModule (atau pindahkan method ini ke controller komunitas, di atas `:id`).
@ApiTags('Forums')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiUnauthorizedResponse({
  description: 'Token tidak dikirim atau tidak valid',
  type: ApiErrorResponseDto,
})
@UseGuards(SupabaseAuthGuard)
@Controller('communities')
export class JoinedForumsController {
  constructor(private readonly joinedForumsService: JoinedForumsService) {}

  @Get('joined')
  @ApiOperation({
    summary: 'Forum yang diikuti user',
    description:
      'Daftar komunitas/forum tempat user yang login menjadi anggota (termasuk sebagai owner/moderator), diurutkan dari yang terbaru bergabung.',
  })
  @ApiOkResponse({ type: JoinedForumListResponseDto })
  listJoined(@GetUser() user: User) {
    return this.joinedForumsService.listJoined(user);
  }
}
