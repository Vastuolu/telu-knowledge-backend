import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import { isUUID } from 'class-validator';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';
import { throwDbError } from '../common/helpers/db-error.helper.js';

const DEFAULT_LIMIT = 20;
const PG_UNIQUE_VIOLATION = '23505';

interface ArticleRow {
  id: string;
  author_id: string;
  title: string;
  subtitle: string | null;
  cover_image_url: string | null;
  excerpt: string;
  reading_time_minutes: number;
  status: 'draft' | 'published';
  slug: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

const ARTICLE_COLUMNS =
  'id, author_id, title, subtitle, cover_image_url, excerpt, reading_time_minutes, status, slug, published_at, created_at, updated_at';

@Injectable()
export class RepostsService {
  private readonly logger = new Logger(RepostsService.name);

  constructor(private readonly supabaseService: SupabaseService) {}

  private get db() {
    return this.supabaseService.getAdminClient();
  }

  async toggle(articleId: string, user: User) {
    const { data: found, error: articleError } = await this.db
      .from('articles')
      .select('id, status')
      .eq('id', articleId)
      .limit(1);
    if (articleError) throwDbError(this.logger, 'memeriksa artikel', articleError);

    const article = found?.[0] as { id: string; status: string } | undefined;
    if (!article || article.status !== 'published') {
      throw new NotFoundException('Artikel tidak ditemukan');
    }

    const { data: existing, error: lookupError } = await this.db
      .from('article_reposts')
      .select('id')
      .eq('article_id', articleId)
      .eq('user_id', user.id)
      .limit(1);
    if (lookupError) throwDbError(this.logger, 'memeriksa repost', lookupError);

    let isReposted: boolean;
    if (existing && existing.length > 0) {
      const { error } = await this.db
        .from('article_reposts')
        .delete()
        .eq('article_id', articleId)
        .eq('user_id', user.id);
      if (error) throwDbError(this.logger, 'membatalkan repost', error);
      isReposted = false;
    } else {
      const { error } = await this.db.from('article_reposts').insert({
        article_id: articleId,
        user_id: user.id,
        created_at: new Date().toISOString(),
      });
      // Dua request bersamaan: unique (article_id, user_id) menjaga data -> anggap sudah repost.
      if (error && error.code !== PG_UNIQUE_VIOLATION) {
        throwDbError(this.logger, 'melakukan repost', error);
      }
      isReposted = true;
    }

    // Recompute dari tabel (idempotent, tidak drift).
    const { count, error: countError } = await this.db
      .from('article_reposts')
      .select('id', { count: 'exact', head: true })
      .eq('article_id', articleId);
    if (countError) throwDbError(this.logger, 'menghitung repost', countError);

    const repostsCount = count ?? 0;
    const { error: statsError } = await this.db
      .from('article_stats')
      .update({ reposts_count: repostsCount })
      .eq('article_id', articleId);
    if (statsError) {
      this.logger.warn(`reposts_count tidak disinkronkan: ${statsError.message}`);
    }

    return ResponseHelper.success(
      200,
      isReposted ? 'Artikel berhasil dibagikan ulang' : 'Repost artikel dibatalkan',
      { isReposted, repostsCount },
    );
  }

  /**
   * GET /profiles/:profileId/reposts
   * Artikel yang di-repost oleh `profileId` ("me" = user yang login), terbaru dulu.
   * Bentuk item = ArticleFeedItem + repostedAt. isLiked/isBookmarked/isReposted
   * dihitung untuk VIEWER (user yang login), bukan pemilik profil.
   */
  async listByProfile(profileId: string, viewer: User, limit = DEFAULT_LIMIT) {
    const targetId = profileId === 'me' ? viewer.id : profileId;
    if (!isUUID(targetId)) throw new BadRequestException('ID profil tidak valid');

    const { reposts, articles } = await this.fetchVisibleReposts(targetId, limit);
    if (reposts.length === 0) {
      return ResponseHelper.success(200, 'Daftar repost berhasil diambil', []);
    }

    const articleIds = reposts.map((r) => r.article_id);
    const authorIds = [...new Set([...articles.values()].map((a) => a.author_id))];

    const [authorsRes, statsRes, topicsRes, likesRes, bookmarksRes, repostedRes] =
      await Promise.all([
        this.db
          .from('profiles')
          .select('id, display_name, avatar_url, avatar_color, username')
          .in('id', authorIds),
        this.db.from('article_stats').select('*').in('article_id', articleIds),
        this.db
          .from('article_topics')
          .select('article_id, topic:topics(name, slug)')
          .in('article_id', articleIds),
        this.db
          .from('article_likes')
          .select('article_id')
          .eq('user_id', viewer.id)
          .in('article_id', articleIds),
        this.db
          .from('article_bookmarks')
          .select('article_id')
          .eq('user_id', viewer.id)
          .in('article_id', articleIds),
        this.db
          .from('article_reposts')
          .select('article_id')
          .eq('user_id', viewer.id)
          .in('article_id', articleIds),
      ]);

    if (authorsRes.error) throwDbError(this.logger, 'mengambil data penulis', authorsRes.error);
    if (statsRes.error) throwDbError(this.logger, 'mengambil statistik artikel', statsRes.error);
    if (repostedRes.error) throwDbError(this.logger, 'memeriksa repost viewer', repostedRes.error);
    // topics/likes/bookmarks bersifat pelengkap: jatuh ke default, cukup di-log.
    if (topicsRes.error) this.logger.warn(`Topik dilewati: ${topicsRes.error.message}`);
    if (likesRes.error) this.logger.warn(`Likes dilewati: ${likesRes.error.message}`);
    if (bookmarksRes.error) this.logger.warn(`Bookmarks dilewati: ${bookmarksRes.error.message}`);

    const authorMap = new Map((authorsRes.data ?? []).map((p) => [p.id, p]));
    const statsMap = new Map((statsRes.data ?? []).map((s) => [s.article_id, s]));
    const topicMap = new Map(
      (topicsRes.data ?? []).map((t) => [t.article_id, t.topic]),
    );
    const likedSet = new Set((likesRes.data ?? []).map((l) => l.article_id));
    const bookmarkedSet = new Set((bookmarksRes.data ?? []).map((b) => b.article_id));
    const repostedSet = new Set((repostedRes.data ?? []).map((r) => r.article_id));

    const items = reposts.map((r) => {
      const a = articles.get(r.article_id) as ArticleRow;
      const author = authorMap.get(a.author_id);
      const topic = topicMap.get(a.id) as { name?: string; slug?: string } | undefined;
      const s = statsMap.get(a.id);
      return {
        id: a.id,
        title: a.title,
        subtitle: a.subtitle,
        coverImageUrl: a.cover_image_url,
        excerpt: a.excerpt,
        readingTimeMinutes: a.reading_time_minutes,
        status: a.status,
        slug: a.slug,
        publishedAt: a.published_at,
        createdAt: a.created_at,
        updatedAt: a.updated_at,
        topic: topic?.name ?? 'Umum',
        topicSlug: topic?.slug ?? null,
        author: {
          id: a.author_id,
          displayName: author?.display_name ?? 'Civitas Tel-U',
          avatarUrl: author?.avatar_url ?? null,
          username: author?.username ?? null,
          avatarColor: author?.avatar_color ?? '#E53E3E',
        },
        stats: {
          likesCount: s?.likes_count ?? 0,
          commentsCount: s?.comments_count ?? 0,
          repostsCount: s?.reposts_count ?? 0,
          bookmarksCount: s?.bookmarks_count ?? 0,
        },
        isLiked: likedSet.has(a.id),
        isBookmarked: bookmarkedSet.has(a.id),
        isReposted: repostedSet.has(a.id),
        repostedAt: r.created_at,
      };
    });

    return ResponseHelper.success(200, 'Daftar repost berhasil diambil', items);
  }

  /**
   * Ambil repost terbaru yang artikelnya MASIH published, sebanyak `limit`.
   * Repost atas artikel yang di-unpublish/draft dilewati, jadi baris repost
   * dibaca bertahap sampai `limit` terpenuhi (maks. MAX_ROUNDS putaran).
   */
  private async fetchVisibleReposts(userId: string, limit: number) {
    const batchSize = Math.max(limit * 2, 20);
    const MAX_ROUNDS = 5;
    const reposts: { article_id: string; created_at: string }[] = [];
    const articles = new Map<string, ArticleRow>();

    for (let round = 0; round < MAX_ROUNDS && reposts.length < limit; round++) {
      const from = round * batchSize;
      const { data, error } = await this.db
        .from('article_reposts')
        .select('article_id, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, from + batchSize - 1);
      if (error) throwDbError(this.logger, 'mengambil daftar repost', error);

      const rows = (data ?? []) as { article_id: string; created_at: string }[];
      if (rows.length === 0) break;

      const { data: articleRows, error: articlesError } = await this.db
        .from('articles')
        .select(ARTICLE_COLUMNS)
        .in('id', rows.map((r) => r.article_id))
        .eq('status', 'published');
      if (articlesError) throwDbError(this.logger, 'mengambil artikel', articlesError);

      const published = new Map(
        ((articleRows ?? []) as ArticleRow[]).map((a) => [a.id, a]),
      );
      for (const row of rows) {
        const article = published.get(row.article_id);
        if (!article || articles.has(row.article_id)) continue;
        reposts.push(row);
        articles.set(row.article_id, article);
        if (reposts.length >= limit) break;
      }
      if (rows.length < batchSize) break;
    }

    return { reposts, articles };
  }
}
