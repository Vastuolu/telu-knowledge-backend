import { ApiProperty } from '@nestjs/swagger';
import { ApiSuccessResponseDto } from '../../common/swagger/api-response.dto.js';

// Schema dokumentasi response (tidak dipakai di business logic)

export class JoinedForumDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Game Dev +++', description: 'Nama komunitas' })
  title: string;

  @ApiProperty({ example: 'Wadah bertukar pikiran seputar game engine...' })
  description: string;

  @ApiProperty({ example: '128.000 Anggota' })
  activeMemberCount: string;

  @ApiProperty({ example: true, description: 'Selalu true: user adalah anggota' })
  isFollowing: boolean;

  @ApiProperty({ example: '/communities/40000000-0000-4000-8000-000000000001' })
  href: string;

  @ApiProperty({ enum: ['owner', 'moderator', 'member'] })
  role: 'owner' | 'moderator' | 'member';

  @ApiProperty({ example: '2026-08-01T00:00:00.000Z' })
  joinedAt: string;
}

export class JoinedForumListResponseDto extends ApiSuccessResponseDto {
  @ApiProperty({ example: 'Daftar forum yang diikuti berhasil diambil' })
  declare message: string;

  @ApiProperty({ type: [JoinedForumDto] })
  data: JoinedForumDto[];
}
