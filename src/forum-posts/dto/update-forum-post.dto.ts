import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { trimString, trimTags } from './transforms.js';

export class UpdateForumPostDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trimString)
  @IsString({ message: 'Judul postingan harus berupa teks' })
  @MinLength(1, { message: 'Judul postingan wajib diisi' })
  @MaxLength(300, { message: 'Judul postingan maksimal 300 karakter' })
  title?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(trimString)
  @IsString({ message: 'Isi postingan harus berupa teks' })
  @MinLength(1, { message: 'Isi postingan wajib diisi' })
  content?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Flair harus berupa teks' })
  @MaxLength(60, { message: 'Flair maksimal 60 karakter' })
  flair?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(trimTags)
  @IsArray({ message: 'Tag harus berupa daftar' })
  @ArrayMaxSize(6, { message: 'Maksimal 6 flair atau tag' })
  @IsString({ each: true, message: 'Setiap tag harus berupa teks' })
  tags?: string[];

  @IsOptional()
  @IsString({ message: 'URL gambar sampul harus berupa teks' })
  coverImageUrl?: string | null;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Keterangan gambar harus berupa teks' })
  @MaxLength(200, { message: 'Keterangan gambar maksimal 200 karakter' })
  imageCaption?: string | null;
}
