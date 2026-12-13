import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { User } from '@supabase/supabase-js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { BEARER_AUTH_NAME } from '../common/swagger/swagger.setup.js';
import { ProfileService } from './profile.service.js';
import { CreateProfileDto } from './dto/create-profile.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@ApiTags('Profiles')
@ApiBearerAuth(BEARER_AUTH_NAME)
@UseGuards(SupabaseAuthGuard)
@Controller('profiles')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Post()
  createProfile(@GetUser() user: User, @Body() dto: CreateProfileDto) {
    return this.profileService.createProfile(user.id, dto);
  }

  @Get()
  getAllProfiles() {
    return this.profileService.getAllProfiles();
  }

  @Get('me')
  getMyProfile(@GetUser() user: User) {
    return this.profileService.getMyProfile(user);
  }

  @Get('me/followers')
  getMyFollowers(@GetUser() user: User) {
    return this.profileService.getMyFollowers(user.id);
  }

  @Get('me/following')
  getMyFollowing(@GetUser() user: User) {
    return this.profileService.getMyFollowing(user.id);
  }

  @Get('recommendations')
  getWriterRecommendations(@GetUser() user: User) {
    return this.profileService.getWriterRecommendations(user.id);
  }

  @Get(':id/reposts')
  getProfileReposts(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.profileService.getProfileReposts(user.id, id);
  }

  @Get(':id')
  getProfileById(@Param('id', ParseUUIDPipe) id: string) {
    return this.profileService.getProfileById(id);
  }

  @Patch('me')
  updateMyProfile(@GetUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.profileService.updateProfile(user.id, user.id, dto);
  }

  @Patch(':id')
  updateProfileById(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.profileService.updateProfile(user.id, id, dto);
  }

  @Delete('me')
  deleteMyProfile(@GetUser() user: User) {
    return this.profileService.deleteProfile(user.id, user.id);
  }

  @Delete(':id')
  deleteProfileById(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.profileService.deleteProfile(user.id, id);
  }

  @Post(':id/follow')
  @HttpCode(200)
  toggleFollow(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.profileService.toggleFollow(user.id, id);
  }
}
