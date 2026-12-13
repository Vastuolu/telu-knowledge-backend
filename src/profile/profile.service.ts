import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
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

  async getMyProfile(user: User) {
    const supabase = this.supabaseService.getAdminClient();

    let { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException('Gagal mengambil profil');
    }

    if (!data) {
      const metadata = user.user_metadata as Record<string, unknown> | undefined;
      const rawName =
        (typeof metadata?.full_name === 'string' && metadata.full_name) ||
        (typeof metadata?.name === 'string' && metadata.name) ||
        user.email?.split('@')[0] ||
        'Civitas Tel-U';
      const avatarUrl =
        typeof metadata?.avatar_url === 'string' ? metadata.avatar_url : null;

      const inserted = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            display_name: rawName,
            avatar_url: avatarUrl,
          },
          { onConflict: 'id' },
        )
        .select('id, display_name, avatar_url, created_at')
        .single();

      if (inserted.error || !inserted.data) {
        throw new InternalServerErrorException('Gagal membuat profil default');
      }
      data = inserted.data;
    }

    const [{ count: followersCount }, { count: followingCount }] =
      await Promise.all([
        supabase
          .from('follows')
          .select('id', { count: 'exact', head: true })
          .eq('following_id', user.id),
        supabase
          .from('follows')
          .select('id', { count: 'exact', head: true })
          .eq('follower_id', user.id),
      ]);

    return ResponseHelper.success(200, 'Profil berhasil diambil', {
      profile: {
        id: data.id,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
        followersCount: followersCount ?? 0,
        followingCount: followingCount ?? 0,
      },
    });
  }

  async getMyFollowers(userId: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: followRows, error: followError } = await supabase
      .from('follows')
      .select('follower_id, created_at')
      .eq('following_id', userId)
      .order('created_at', { ascending: false });

    if (followError) {
      throw new InternalServerErrorException('Gagal mengambil daftar pengikut');
    }

    const rows = followRows ?? [];
    if (rows.length === 0) {
      return ResponseHelper.success(
        200,
        'Daftar pengikut berhasil diambil',
        [],
      );
    }

    const followerIds = rows.map((row) => row.follower_id);
    const [{ data: profiles }, { data: myFollowing }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .in('id', followerIds),
      supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', userId)
        .in('following_id', followerIds),
    ]);

    const profileMap = new Map(
      (profiles ?? []).map((p) => [p.id, p]),
    );
    const followingSet = new Set(
      (myFollowing ?? []).map((f) => f.following_id),
    );

    const items = rows.map((row) => {
      const p = profileMap.get(row.follower_id);
      return {
        id: row.follower_id,
        displayName: p?.display_name ?? 'Civitas Tel-U',
        username: null,
        avatarUrl: p?.avatar_url ?? null,
        avatarColor: '#0A3AB5',
        bio: '',
        isFollowing: followingSet.has(row.follower_id),
        followedAt: row.created_at,
      };
    });

    return ResponseHelper.success(
      200,
      'Daftar pengikut berhasil diambil',
      items,
    );
  }

  async getMyFollowing(userId: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: followRows, error: followError } = await supabase
      .from('follows')
      .select('following_id, created_at')
      .eq('follower_id', userId)
      .order('created_at', { ascending: false });

    if (followError) {
      throw new InternalServerErrorException(
        'Gagal mengambil daftar yang diikuti',
      );
    }

    const rows = followRows ?? [];
    if (rows.length === 0) {
      return ResponseHelper.success(
        200,
        'Daftar yang diikuti berhasil diambil',
        [],
      );
    }

    const followingIds = rows.map((row) => row.following_id);
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in('id', followingIds);

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    const items = rows.map((row) => {
      const p = profileMap.get(row.following_id);
      return {
        id: row.following_id,
        displayName: p?.display_name ?? 'Civitas Tel-U',
        username: null,
        avatarUrl: p?.avatar_url ?? null,
        avatarColor: '#0A3AB5',
        bio: '',
        isFollowing: true,
        followedAt: row.created_at,
      };
    });

    return ResponseHelper.success(
      200,
      'Daftar yang diikuti berhasil diambil',
      items,
    );
  }

  async getWriterRecommendations(userId: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .neq('id', userId)
      .order('created_at', { ascending: false })
      .limit(5);

    if (error) {
      throw new InternalServerErrorException(
        'Gagal mengambil rekomendasi penulis',
      );
    }

    const rows = profiles ?? [];
    if (rows.length === 0) {
      return ResponseHelper.success(
        200,
        'Rekomendasi penulis berhasil diambil',
        [],
      );
    }

    const targetIds = rows.map((p) => p.id);
    const { data: followRows } = await supabase
      .from('follows')
      .select('follower_id, following_id')
      .in('following_id', targetIds);

    const followersCountMap = new Map<string, number>();
    const followingSet = new Set<string>();
    for (const f of followRows ?? []) {
      followersCountMap.set(
        f.following_id,
        (followersCountMap.get(f.following_id) ?? 0) + 1,
      );
      if (f.follower_id === userId) {
        followingSet.add(f.following_id);
      }
    }

    const items = rows.map((p) => ({
      id: p.id,
      name: p.display_name,
      displayName: p.display_name,
      avatarUrl: p.avatar_url ?? undefined,
      avatarColor: '#0A3AB5',
      followersCount: followersCountMap.get(p.id) ?? 0,
      isFollowing: followingSet.has(p.id),
    }));

    return ResponseHelper.success(
      200,
      'Rekomendasi penulis berhasil diambil',
      items,
    );
  }

  async getProfileReposts(viewerId: string, profileId: string) {
    const supabase = this.supabaseService.getAdminClient();

    const { data: repostRows, error: repostError } = await supabase
      .from('article_reposts')
      .select('article_id, created_at')
      .eq('user_id', profileId)
      .order('created_at', { ascending: false });

    if (repostError) {
      throw new InternalServerErrorException('Gagal mengambil daftar repost');
    }

    const rows = repostRows ?? [];
    if (rows.length === 0) {
      return ResponseHelper.success(200, 'Daftar repost berhasil diambil', []);
    }

    const articleIds = rows.map((r) => r.article_id);
    const [
      { data: articles, error: articleError },
      { data: likes },
      { data: bookmarks },
      { data: allReposts },
    ] = await Promise.all([
      supabase
        .from('articles')
        .select(
          'id, author_id, title, subtitle, cover_image_url, excerpt, reading_time_minutes, status, slug, published_at, created_at, updated_at, profiles(id, display_name, avatar_url)',
        )
        .in('id', articleIds),
      supabase
        .from('article_likes')
        .select('article_id, user_id')
        .in('article_id', articleIds),
      supabase
        .from('article_bookmarks')
        .select('article_id, user_id')
        .in('article_id', articleIds),
      supabase
        .from('article_reposts')
        .select('article_id, user_id')
        .in('article_id', articleIds),
    ]);

    if (articleError) {
      throw new InternalServerErrorException('Gagal mengambil artikel repost');
    }

    const articleMap = new Map(
      (articles ?? [])
        .filter((a) => a.status === 'published' || a.author_id === viewerId)
        .map((a) => [a.id, a]),
    );

    const countByArticle = (
      list: Array<{ article_id: string; user_id: string }> | null,
    ) => {
      const counts = new Map<string, number>();
      const viewerSet = new Set<string>();
      for (const item of list ?? []) {
        counts.set(item.article_id, (counts.get(item.article_id) ?? 0) + 1);
        if (item.user_id === viewerId) {
          viewerSet.add(item.article_id);
        }
      }
      return { counts, viewerSet };
    };

    const likeStats = countByArticle(likes);
    const bookmarkStats = countByArticle(bookmarks);
    const repostStats = countByArticle(allReposts);

    const items = rows
      .map((r) => {
        const a = articleMap.get(r.article_id);
        if (!a) return null;
        const author = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
        return {
          id: a.id,
          title: a.title ?? '',
          subtitle: a.subtitle ?? null,
          coverImageUrl: a.cover_image_url ?? null,
          excerpt: a.excerpt ?? '',
          readingTimeMinutes: a.reading_time_minutes ?? 1,
          status: a.status,
          slug: a.slug ?? null,
          publishedAt: a.published_at ?? null,
          createdAt: a.created_at,
          updatedAt: a.updated_at,
          topic: 'Umum',
          topicSlug: null,
          author: {
            id: author?.id ?? a.author_id,
            displayName: author?.display_name ?? 'Civitas Tel-U',
            avatarUrl: author?.avatar_url ?? null,
            avatarColor: '#E53E3E',
          },
          stats: {
            likesCount: likeStats.counts.get(a.id) ?? 0,
            commentsCount: 0,
            repostsCount: repostStats.counts.get(a.id) ?? 0,
            bookmarksCount: bookmarkStats.counts.get(a.id) ?? 0,
          },
          isLiked: likeStats.viewerSet.has(a.id),
          isBookmarked: bookmarkStats.viewerSet.has(a.id),
          isReposted: repostStats.viewerSet.has(a.id),
          repostedAt: r.created_at,
        };
      })
      .filter(Boolean);

    return ResponseHelper.success(
      200,
      'Daftar repost berhasil diambil',
      items,
    );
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
