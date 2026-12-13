import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiSuccessResponseDto } from '../../common/swagger/api-response.dto.js';

// Harus sama dengan CHECK constraint di tabel article_comments (lihat SQL).
export const COMMENT_MAX_LENGTH = 1000;

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCommentDto {
  @ApiProperty({
    example: 'Sangat setuju dengan penjelasan C4 Model di artikel ini.',
    maxLength: COMMENT_MAX_LENGTH,
  })
  @Transform(trimString) // trim SEBELUM validasi, supaya "   " ditolak
  @IsString()
  @IsNotEmpty({ message: 'Isi komentar wajib diisi' })
  @MaxLength(COMMENT_MAX_LENGTH, {
    message: `Komentar maksimal ${COMMENT_MAX_LENGTH} karakter`,
  })
  content: string;

  // snake_case mengikuti CreateCommentPayload di frontend
  @ApiPropertyOptional({
    nullable: true,
    format: 'uuid',
    description:
      'ID komentar yang dibalas. Balasan atas balasan otomatis dilekatkan ke komentar induk teratas.',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'parent_id tidak valid' })
  parent_id?: string | null;
}

export class UpdateCommentDto {
  @ApiProperty({ example: 'Komentar yang sudah disunting.', maxLength: COMMENT_MAX_LENGTH })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Isi komentar wajib diisi' })
  @MaxLength(COMMENT_MAX_LENGTH, {
    message: `Komentar maksimal ${COMMENT_MAX_LENGTH} karakter`,
  })
  content: string;
}

export class CommentAuthorDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Budi Santoso' }) displayName: string;
  @ApiProperty({ nullable: true }) avatarUrl: string | null;
  @ApiPropertyOptional({ example: '#E53E3E' }) avatarColor?: string;
  @ApiProperty({ nullable: true }) username: string | null;
  @ApiProperty({ nullable: true, example: 'Fakultas Informatika' }) faculty: string | null;
  @ApiProperty({ nullable: true, example: 'S1 Rekayasa Perangkat Lunak' }) major: string | null;
}

export class ArticleCommentDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) articleId: string;
  @ApiProperty({ format: 'uuid' }) authorId: string;
  @ApiProperty({ format: 'uuid', nullable: true }) parentId: string | null;
  @ApiProperty() content: string;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
  @ApiProperty({ type: CommentAuthorDto }) author: CommentAuthorDto;
}

export class CommentListDataDto {
  @ApiProperty({ type: [ArticleCommentDto] }) comments: ArticleCommentDto[];
}

export class CommentListResponseDto extends ApiSuccessResponseDto {
  @ApiProperty({ type: CommentListDataDto }) data: CommentListDataDto;
}

export class CommentResponseDto extends ApiSuccessResponseDto {
  @ApiProperty({ type: ArticleCommentDto }) data: ArticleCommentDto;
}

export class DeleteCommentResponseDto extends ApiSuccessResponseDto {
  @ApiProperty({ type: () => Object, nullable: true, example: null })
  declare data: null;
}
