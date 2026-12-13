import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateProfileDto {
  @IsString()
  @MaxLength(100)
  displayName: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string | null;
}
