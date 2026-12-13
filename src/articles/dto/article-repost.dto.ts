import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiSuccessResponseDto } from '../../common/swagger/api-response.dto.js';

export class ListRepostsQueryDto {
  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class ToggleRepostDataDto {
  @ApiProperty({ example: true }) isReposted: boolean;
  @ApiProperty({ example: 9 }) repostsCount: number;
}

export class ToggleRepostResponseDto extends ApiSuccessResponseDto {
  @ApiProperty({ type: ToggleRepostDataDto }) data: ToggleRepostDataDto;
}

export class RepostedArticleAuthorDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Budi Santoso' }) displayName: string;
  @ApiProperty({ nullable: true }) avatarUrl: string | null;
  @ApiProperty({ nullable: true }) username: string | null;
  @ApiPropertyOptional({ example: '#E53E3E' }) avatarColor?: string;
}

export class RepostedArticleStatsDto {
  @ApiProperty({ example: 10 }) likesCount: number;
  @ApiProperty({ example: 3 }) commentsCount: number;
  @ApiProperty({ example: 2 }) repostsCount: number;
  @ApiProperty({ example: 5 }) bookmarksCount: number;
}

// RepostedArticleItem = ArticleFeedItem + repostedAt
export class RepostedArticleItemDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty({ nullable: true }) subtitle: string | null;
  @ApiProperty({ nullable: true }) coverImageUrl: string | null;
  @ApiProperty() excerpt: string;
  @ApiProperty() readingTimeMinutes: number;
  @ApiProperty({ enum: ['draft', 'published'] }) status: 'draft' | 'published';
  @ApiProperty({ nullable: true }) slug: string | null;
  @ApiProperty({ nullable: true }) publishedAt: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
  @ApiProperty() topic: string;
  @ApiProperty({ nullable: true }) topicSlug: string | null;
  @ApiProperty({ type: RepostedArticleAuthorDto }) author: RepostedArticleAuthorDto;
  @ApiProperty({ type: RepostedArticleStatsDto }) stats: RepostedArticleStatsDto;
  @ApiProperty({ description: 'Apakah user yang melihat menyukai artikel ini' }) isLiked: boolean;
  @ApiProperty({ description: 'Apakah user yang melihat menyimpan artikel ini' }) isBookmarked: boolean;
  @ApiProperty({ description: 'Apakah user yang melihat juga me-repost artikel ini' }) isReposted: boolean;
  @ApiProperty({ description: 'Waktu pemilik profil me-repost artikel ini' }) repostedAt: string;
}

// data = array langsung (sesuai kontrak frontend), bukan { items }
export class RepostListResponseDto extends ApiSuccessResponseDto {
  @ApiProperty({ type: [RepostedArticleItemDto] }) data: RepostedArticleItemDto[];
}
