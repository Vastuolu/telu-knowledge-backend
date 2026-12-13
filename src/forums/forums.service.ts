import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';
import { CreateForumDto } from './dto/create-forum.dto.js';
import { UpdateForumDto } from './dto/update-forum.dto.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ForumsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async createForum(userId: string, dto: CreateForumDto) {
    const supabase = this.supabaseService.getAdminClient();

    const slug = dto.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const { data, error } = await supabase
      .from('forums')
      .insert({
        creator_id: userId,
        name: dto.name,
        slug,
        description: dto.description ?? '',
        category: dto.category ?? 'Umum',
        visibility: dto.visibility ?? 'publik',
        avatar_url: dto.avatarUrl ?? null,
        banner_url: dto.bannerUrl ?? null,
      })
      .select(
        'id, creator_id, name, slug, description, category, visibility, avatar_url, banner_url, created_at, updated_at',
      )
      .single();

    if (error || !data) {
      throw new InternalServerErrorException('Gagal membuat forum');
    }

    return ResponseHelper.success(201, 'Forum berhasil dibuat', {
      forum: {
        id: data.id,
        creatorId: data.creator_id,
        name: data.name,
        slug: data.slug,
        description: data.description,
        category: data.category,
        visibility: data.visibility,
        avatarUrl: data.avatar_url,
        bannerUrl: data.banner_url,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    });
  }

  async getAllForums() {
    const supabase = this.supabaseService.getAdminClient();

    const { data, error } = await supabase
      .from('forums')
      .select(
        'id, creator_id, name, slug, description, category, visibility, avatar_url, banner_url, created_at, updated_at',
      )
      .order('created_at', { ascending: false });

    if (error) {
      throw new InternalServerErrorException('Gagal mengambil daftar forum');
    }

    const forums = (data ?? []).map((item) => ({
      id: item.id,
      creatorId: item.creator_id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      category: item.category,
      visibility: item.visibility,
      avatarUrl: item.avatar_url,
      bannerUrl: item.banner_url,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    }));

    return ResponseHelper.success(200, 'Daftar forum berhasil diambil', {
      forums,
    });
  }

  async getJoinedForums(userId: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: memberships, error: memberError } = await supabase
      .from('forum_members')
      .select('forum_id, role, joined_at')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false });

    if (memberError) {
      throw new InternalServerErrorException(
        'Gagal mengambil forum yang diikuti',
      );
    }

    const rows = memberships ?? [];
    if (rows.length === 0) {
      return ResponseHelper.success(
        200,
        'Daftar forum yang diikuti berhasil diambil',
        [],
      );
    }

    const forumIds = rows.map((m) => m.forum_id);
    const { data: forums, error: forumError } = await supabase
      .from('forums')
      .select('id, name, slug, description, member_count')
      .in('id', forumIds);

    if (forumError) {
      throw new InternalServerErrorException('Gagal mengambil detail forum');
    }

    const forumMap = new Map((forums ?? []).map((f) => [f.id, f]));

    const items = rows
      .map((m) => {
        const f = forumMap.get(m.forum_id);
        if (!f) return null;
        return {
          id: f.id,
          title: f.name,
          description: f.description ?? '',
          activeMemberCount: `${f.member_count ?? 0} anggota`,
          isFollowing: true,
          href: `/communities/${f.slug || f.id}`,
          role: m.role as 'owner' | 'moderator' | 'member',
          joinedAt: m.joined_at,
        };
      })
      .filter(Boolean);

    return ResponseHelper.success(
      200,
      'Daftar forum yang diikuti berhasil diambil',
      items,
    );
  }

  async getForumRecommendations(userId: string) {
    const supabase = this.supabaseService.getAdminClient();

    const [{ data: forums, error }, { data: memberships }] = await Promise.all([
      supabase
        .from('forums')
        .select('id, name, slug, description, member_count')
        .order('member_count', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('forum_members')
        .select('forum_id')
        .eq('user_id', userId),
    ]);

    if (error) {
      throw new InternalServerErrorException(
        'Gagal mengambil rekomendasi forum',
      );
    }

    const joinedSet = new Set((memberships ?? []).map((m) => m.forum_id));
    const items = (forums ?? []).map((f) => ({
      id: f.id,
      title: f.name,
      description: f.description ?? '',
      activeMemberCount: `${f.member_count ?? 0} anggota`,
      isFollowing: joinedSet.has(f.id),
      href: `/communities/${f.slug || f.id}`,
    }));

    return ResponseHelper.success(
      200,
      'Rekomendasi forum berhasil diambil',
      items,
    );
  }

  async getForumById(id: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data, error } = await supabase
      .from('forums')
      .select(
        'id, creator_id, name, slug, description, category, visibility, avatar_url, banner_url, created_at, updated_at',
      )
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException('Gagal mengambil detail forum');
    }

    if (!data) {
      throw new NotFoundException('Forum tidak ditemukan');
    }

    return ResponseHelper.success(200, 'Detail forum berhasil diambil', {
      forum: {
        id: data.id,
        creatorId: data.creator_id,
        name: data.name,
        slug: data.slug,
        description: data.description,
        category: data.category,
        visibility: data.visibility,
        avatarUrl: data.avatar_url,
        bannerUrl: data.banner_url,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    });
  }

  async updateForum(userId: string, id: string, dto: UpdateForumDto) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: existing } = await supabase
      .from('forums')
      .select('id, creator_id')
      .eq('id', id)
      .maybeSingle();

    if (!existing) {
      throw new NotFoundException('Forum tidak ditemukan');
    }

    if (existing.creator_id !== userId) {
      throw new ForbiddenException('Tidak punya izin mengubah forum ini');
    }

    const updateData: Record<string, unknown> = {};
    if (dto.name !== undefined) {
      updateData.name = dto.name;
      updateData.slug = dto.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }
    if (dto.description !== undefined) {
      updateData.description = dto.description;
    }
    if (dto.category !== undefined) {
      updateData.category = dto.category;
    }
    if (dto.visibility !== undefined) {
      updateData.visibility = dto.visibility;
    }
    if (dto.avatarUrl !== undefined) {
      updateData.avatar_url = dto.avatarUrl;
    }
    if (dto.bannerUrl !== undefined) {
      updateData.banner_url = dto.bannerUrl;
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('Tidak ada data yang diubah');
    }

    const { data, error } = await supabase
      .from('forums')
      .update(updateData)
      .eq('id', id)
      .select(
        'id, creator_id, name, slug, description, category, visibility, avatar_url, banner_url, created_at, updated_at',
      )
      .single();

    if (error || !data) {
      throw new InternalServerErrorException('Gagal memperbarui forum');
    }

    return ResponseHelper.success(200, 'Forum berhasil diperbarui', {
      forum: {
        id: data.id,
        creatorId: data.creator_id,
        name: data.name,
        slug: data.slug,
        description: data.description,
        category: data.category,
        visibility: data.visibility,
        avatarUrl: data.avatar_url,
        bannerUrl: data.banner_url,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    });
  }

  async deleteForum(userId: string, id: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: existing } = await supabase
      .from('forums')
      .select('id, creator_id')
      .eq('id', id)
      .maybeSingle();

    if (!existing) {
      throw new NotFoundException('Forum tidak ditemukan');
    }

    if (existing.creator_id !== userId) {
      throw new ForbiddenException('Tidak punya izin menghapus forum ini');
    }

    const { error } = await supabase.from('forums').delete().eq('id', id);

    if (error) {
      throw new InternalServerErrorException('Gagal menghapus forum');
    }

    return ResponseHelper.success(200, 'Forum berhasil dihapus', null);
  }

  async joinForum(userId: string, forumIdOrSlug: string) {
    const forum = await this.findForumByIdOrSlug(forumIdOrSlug);
    const supabase = this.supabaseService.getAdminClient();

    const { data: existing, error: findError } = await supabase
      .from('forum_members')
      .select('id')
      .eq('forum_id', forum.id)
      .eq('user_id', userId)
      .maybeSingle();

    if (findError) {
      throw new InternalServerErrorException(
        'Gagal memeriksa keanggotaan forum',
      );
    }

    if (existing) {
      return ResponseHelper.success(200, 'Kamu sudah bergabung', {
        isJoined: true,
        memberCount: forum.member_count ?? 0,
      });
    }

    const { error: insertError } = await supabase
      .from('forum_members')
      .insert({
        forum_id: forum.id,
        user_id: userId,
        role: 'member',
      });

    if (insertError) {
      throw new InternalServerErrorException('Gagal bergabung ke forum');
    }

    const memberCount = await this.syncForumMemberCount(forum.id);

    return ResponseHelper.success(200, `Bergabung ke ${forum.name}`, {
      isJoined: true,
      memberCount,
    });
  }

  async leaveForum(userId: string, forumIdOrSlug: string) {
    const forum = await this.findForumByIdOrSlug(forumIdOrSlug);

    if (forum.creator_id === userId) {
      throw new BadRequestException(
        'Pemilik forum tidak dapat keluar dari forumnya.',
      );
    }

    const supabase = this.supabaseService.getAdminClient();

    const { data: existing, error: findError } = await supabase
      .from('forum_members')
      .select('id, role')
      .eq('forum_id', forum.id)
      .eq('user_id', userId)
      .maybeSingle();

    if (findError) {
      throw new InternalServerErrorException(
        'Gagal memeriksa keanggotaan forum',
      );
    }

    if (existing) {
      if (existing.role === 'owner') {
        throw new BadRequestException(
          'Pemilik forum tidak dapat keluar dari forumnya.',
        );
      }

      const { error: deleteError } = await supabase
        .from('forum_members')
        .delete()
        .eq('id', existing.id);

      if (deleteError) {
        throw new InternalServerErrorException('Gagal keluar dari forum');
      }
    }

    const memberCount = existing
      ? await this.syncForumMemberCount(forum.id)
      : (forum.member_count ?? 0);

    return ResponseHelper.success(200, `Keluar dari ${forum.name}`, {
      isJoined: false,
      memberCount,
    });
  }

  private async findForumByIdOrSlug(idOrSlug: string) {
    const supabase = this.supabaseService.getAdminClient();
    const column = UUID_PATTERN.test(idOrSlug) ? 'id' : 'slug';

    const { data, error } = await supabase
      .from('forums')
      .select('id, creator_id, name, member_count')
      .eq(column, idOrSlug)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException('Gagal memeriksa forum');
    }

    if (!data) {
      throw new NotFoundException('Forum tidak ditemukan');
    }

    return data;
  }

  private async syncForumMemberCount(forumId: string): Promise<number> {
    const supabase = this.supabaseService.getAdminClient();

    const { count, error: countError } = await supabase
      .from('forum_members')
      .select('id', { count: 'exact', head: true })
      .eq('forum_id', forumId);

    if (countError) {
      throw new InternalServerErrorException(
        'Gagal menghitung jumlah anggota forum',
      );
    }

    const memberCount = count ?? 0;

    const { error: updateError } = await supabase
      .from('forums')
      .update({ member_count: memberCount })
      .eq('id', forumId);

    if (updateError) {
      throw new InternalServerErrorException(
        'Gagal memperbarui jumlah anggota forum',
      );
    }

    return memberCount;
  }
}
