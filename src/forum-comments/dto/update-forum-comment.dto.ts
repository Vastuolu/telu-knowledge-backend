import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { trimString } from '../../forum-posts/dto/transforms.js';

export class UpdateForumCommentDto {
  @Transform(trimString)
  @IsString({ message: 'Isi komentar harus berupa teks' })
  @MinLength(1, { message: 'Isi komentar wajib diisi' })
  @MaxLength(2000, { message: 'Isi komentar maksimal 2000 karakter' })
  content: string;
}