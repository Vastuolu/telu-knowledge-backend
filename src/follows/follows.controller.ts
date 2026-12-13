import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { User } from '@supabase/supabase-js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { BEARER_AUTH_NAME } from '../common/swagger/swagger.setup.js';
import { FollowsService } from './follows.service.js';

@ApiTags('Follows')
@ApiBearerAuth(BEARER_AUTH_NAME)
@UseGuards(SupabaseAuthGuard)
@Controller('profiles')
export class FollowsController {
  constructor(private readonly followsService: FollowsService) {}

    @Get('me/following')
  getMyFollowing(@GetUser() user: User) {
    return this.followsService.getFollowing(user.id, user.id);
  }

  @Get(':id/following')
  getFollowing(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.followsService.getFollowing(id, user.id);
  }
}