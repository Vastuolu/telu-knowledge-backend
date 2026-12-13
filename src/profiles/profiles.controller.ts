import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { User } from '@supabase/supabase-js';
import { RepostsService } from '../articles/reposts.service.js';
import {
  ListRepostsQueryDto,
  RepostListResponseDto,
} from '../articles/dto/article-repost.dto.js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { BEARER_AUTH_NAME } from '../common/swagger/swagger.setup.js';
import { ApiErrorResponseDto } from '../common/swagger/api-response.dto.js';

@ApiTags('Profiles')
@UseGuards(SupabaseAuthGuard)
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiUnauthorizedResponse({
  description: 'Token tidak dikirim atau tidak valid',
  type: ApiErrorResponseDto,
})
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly repostsService: RepostsService) {}

  @Get(':profileId/reposts')
  @ApiOperation({
    summary: 'Daftar artikel yang di-repost sebuah profil',
    description:
      'Gunakan `me` sebagai profileId untuk profil user yang login. Hanya artikel yang masih published yang ditampilkan.',
  })
  @ApiParam({ name: 'profileId', description: 'UUID profil atau `me`', example: 'me' })
  @ApiOkResponse({ type: RepostListResponseDto })
  @ApiBadRequestResponse({
    description: 'ID profil atau query tidak valid',
    type: ApiErrorResponseDto,
  })
  listProfileReposts(
    @Param('profileId') profileId: string,
    @Query() query: ListRepostsQueryDto,
    @GetUser() user: User,
  ) {
    return this.repostsService.listByProfile(profileId, user, query.limit);
  }
}