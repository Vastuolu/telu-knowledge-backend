import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';
import { CreateProfileDto } from './dto/create-profile.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@Injectable()
export class ProfileService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async createProfile(userId: string, dto: CreateProfileDto) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .maybeSingle();

    if (existing) {
      throw new BadRequestException('Profil sudah ada');
    }

    const { data, error } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        display_name: dto.displayName,
        avatar_url: dto.avatarUrl ?? null,
      })
      .select('id, display_name, avatar_url, created_at')
      .single();

    if (error || !data) {
      throw new InternalServerErrorException('Gagal membuat profil');
    }

    return ResponseHelper.success(201, 'Profil berhasil dibuat', {
      profile: {
        id: data.id,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
      },
    });
  }

  async getAllProfiles() {
    const supabase = this.supabaseService.getAdminClient();

    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      throw new InternalServerErrorException('Gagal mengambil daftar profil');
    }

    const profiles = (data ?? []).map((item) => ({
      id: item.id,
      displayName: item.display_name,
      avatarUrl: item.avatar_url,
      createdAt: item.created_at,
    }));

    return ResponseHelper.success(200, 'Daftar profil berhasil diambil', {
      profiles,
    });
  }

  async getProfileById(id: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, created_at')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException('Gagal mengambil profil');
    }

    if (!data) {
      throw new NotFoundException('Profil tidak ditemukan');
    }

    return ResponseHelper.success(200, 'Profil berhasil diambil', {
      profile: {
        id: data.id,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
      },
    });
  }

  async updateProfile(userId: string, targetId: string, dto: UpdateProfileDto) {
    if (userId !== targetId) {
      throw new ForbiddenException('Tidak punya izin mengubah profil ini');
    }

    const supabase = this.supabaseService.getAdminClient();

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', targetId)
      .maybeSingle();

    if (!existing) {
      throw new NotFoundException('Profil tidak ditemukan');
    }

    const updateData: Record<string, unknown> = {};
    if (dto.displayName !== undefined) {
      updateData.display_name = dto.displayName;
    }
    if (dto.avatarUrl !== undefined) {
      updateData.avatar_url = dto.avatarUrl;
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('Tidak ada data yang diubah');
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', targetId)
      .select('id, display_name, avatar_url, created_at')
      .single();

    if (error || !data) {
      throw new InternalServerErrorException('Gagal memperbarui profil');
    }

    return ResponseHelper.success(200, 'Profil berhasil diperbarui', {
      profile: {
        id: data.id,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
      },
    });
  }

  async deleteProfile(userId: string, targetId: string) {
    if (userId !== targetId) {
      throw new ForbiddenException('Tidak punya izin menghapus profil ini');
    }

    const supabase = this.supabaseService.getAdminClient();

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', targetId)
      .maybeSingle();

    if (!existing) {
      throw new NotFoundException('Profil tidak ditemukan');
    }

    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', targetId);

    if (error) {
      throw new InternalServerErrorException('Gagal menghapus profil');
    }

    return ResponseHelper.success(200, 'Profil berhasil dihapus', null);
  }

  async toggleFollow(userId: string, targetProfileId: string) {
    if (userId === targetProfileId) {
      throw new BadRequestException('Tidak dapat mengikuti diri sendiri.');
    }

    const supabase = this.supabaseService.getAdminClient();

    const { data: targetProfile, error: profileError } = await supabase
      .from('profiles')
      .select('id, display_name')
      .eq('id', targetProfileId)
      .maybeSingle();

    if (profileError) {
      throw new InternalServerErrorException('Gagal memeriksa profil target');
    }

    if (!targetProfile) {
      throw new NotFoundException('Profil tidak ditemukan');
    }

    const { data: existing, error: findError } = await supabase
      .from('follows')
      .select('id')
      .eq('follower_id', userId)
      .eq('following_id', targetProfileId)
      .maybeSingle();

    if (findError) {
      throw new InternalServerErrorException('Gagal memeriksa status follow');
    }

    let isFollowing: boolean;
    if (existing) {
      const { error: deleteError } = await supabase
        .from('follows')
        .delete()
        .eq('id', existing.id);

      if (deleteError) {
        throw new InternalServerErrorException('Gagal membatalkan follow');
      }
      isFollowing = false;
    } else {
      const { error: insertError } = await supabase.from('follows').insert({
        follower_id: userId,
        following_id: targetProfileId,
      });

      if (insertError) {
        throw new InternalServerErrorException('Gagal mengikuti profil');
      }
      isFollowing = true;
    }

    return ResponseHelper.success(
      200,
      isFollowing
        ? `Mengikuti ${targetProfile.display_name}`
        : `Batal mengikuti ${targetProfile.display_name}`,
      { isFollowing },
    );
  }
}
