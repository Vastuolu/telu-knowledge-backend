import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';
import { throwDbError } from '../common/helpers/db-error.helper.js';
import { CreateCommentDto, UpdateCommentDto } from './dto/article-comment.dto.js';

interface CommentRow {
  id: string;
  article_id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
}

interface ProfileRow {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  avatar_color: string | null;
  username: string | null;
  faculty: string | null;
  major: string | null;
}

const COMMENT_COLUMNS =
  'id, article_id, author_id, parent_id, content, created_at, updated_at';
const PROFILE_COLUMNS =
  'id, display_name, avatar_url, avatar_color, username, faculty, major';

// Pengaman: frontend belum memakai pagination komentar.
const MAX_COMMENTS_PER_ARTICLE = 500;

@Injectable()
export class CommentsService {
  private readonly logger = new Logger(CommentsService.name);

  constructor(private readonly supabaseService: SupabaseService) {}

  private get db() {
    return this.supabaseService.getAdminClient();
  }

  /** GET /articles/:id/comments -> data: { comments } (terlama dulu). */
  async list(articleId: string, user: User) {
    await this.assertArticleVisible(articleId, user.id);

    const { data, error } = await this.db
      .from('article_comments')
      .select(COMMENT_COLUMNS)
      .eq('article_id', articleId)
      .order('created_at', { ascending: true })
      .limit(MAX_COMMENTS_PER_ARTICLE);
    if (error) throwDbError(this.logger, 'mengambil komentar', error);

    const comments = await this.toDtos((data ?? []) as CommentRow[]);
    return ResponseHelper.success(200, 'Daftar komentar berhasil diambil', { comments });
  }

  async create(articleId: string, dto: CreateCommentDto, user: User) {
    await this.assertArticleVisible(articleId, user.id);

    // UI hanya menampilkan 1 level balasan: balasan atas balasan dilekatkan
    // ke komentar induk teratas.
    let parentId: string | null = null;
    if (dto.parent_id) {
      const parent = await this.findComment(
        articleId,
        dto.parent_id,
        'Komentar induk tidak ditemukan',
      );
      parentId = parent.parent_id ?? parent.id;
    }

    const now = new Date().toISOString();
    const { data, error } = await this.db
      .from('article_comments')
      .insert({
        article_id: articleId,
        author_id: user.id,
        parent_id: parentId,
        content: dto.content,
        created_at: now,
        updated_at: now,
      })
      .select(COMMENT_COLUMNS)
      .single();
    if (error || !data) throwDbError(this.logger, 'mengirim komentar', error);

    await this.syncCommentsCount(articleId);

    const [comment] = await this.toDtos([data as CommentRow]);
    return ResponseHelper.success(201, 'Komentar berhasil dikirim', comment);
  }

  async update(articleId: string, commentId: string, dto: UpdateCommentDto, user: User) {
    await this.assertArticleVisible(articleId, user.id);
    const existing = await this.findComment(articleId, commentId);
    this.assertOwner(existing, user.id, 'menyunting');

    let row = existing;
    // Isi tidak berubah -> jangan sentuh updated_at (agar tidak tampil "diedit").
    if (existing.content !== dto.content) {
      const { data, error } = await this.db
        .from('article_comments')
        .update({ content: dto.content, updated_at: new Date().toISOString() })
        .eq('id', commentId)
        .select(COMMENT_COLUMNS)
        .single();
      if (error || !data) throwDbError(this.logger, 'menyunting komentar', error);
      row = data as CommentRow;
    }

    const [comment] = await this.toDtos([row]);
    return ResponseHelper.success(200, 'Komentar berhasil diperbarui', comment);
  }

  async delete(articleId: string, commentId: string, user: User) {
    await this.assertArticleVisible(articleId, user.id);
    const existing = await this.findComment(articleId, commentId);
    this.assertOwner(existing, user.id, 'menghapus');

    // Kumpulkan semua turunan (BFS) supaya balasan ikut terhapus, berapa pun
    // kedalamannya (data lama bisa lebih dari 1 level) dan tanpa bergantung
    // pada ON DELETE CASCADE.
    const toDelete = new Set<string>([commentId]);
    let frontier = [commentId];
    while (frontier.length > 0) {
      const { data: children, error } = await this.db
        .from('article_comments')
        .select('id')
        .eq('article_id', articleId)
        .in('parent_id', frontier);
      if (error) throwDbError(this.logger, 'mengambil balasan komentar', error);

      const ids = ((children ?? []) as { id: string }[])
        .map((c) => c.id)
        .filter((id) => !toDelete.has(id));
      ids.forEach((id) => toDelete.add(id));
      frontier = ids;
    }

    const { error } = await this.db
      .from('article_comments')
      .delete()
      .eq('article_id', articleId)
      .in('id', Array.from(toDelete));
    if (error) throwDbError(this.logger, 'menghapus komentar', error);

    await this.syncCommentsCount(articleId);

    return ResponseHelper.success(200, 'Komentar berhasil dihapus', null);
  }

  // ------------------------------------------------------------------ helpers

  /** Artikel hanya bisa diakses jika published, atau milik user sendiri (draft). */
  private async assertArticleVisible(articleId: string, userId: string) {
    const { data, error } = await this.db
      .from('articles')
      .select('id, author_id, status')
      .eq('id', articleId)
      .limit(1);
    if (error) throwDbError(this.logger, 'memeriksa artikel', error);

    const article = data?.[0] as
      | { id: string; author_id: string; status: string }
      | undefined;
    if (!article || (article.status !== 'published' && article.author_id !== userId)) {
      throw new NotFoundException('Artikel tidak ditemukan');
    }
  }

  private async findComment(
    articleId: string,
    commentId: string,
    notFoundMessage = 'Komentar tidak ditemukan',
  ) {
    const { data, error } = await this.db
      .from('article_comments')
      .select(COMMENT_COLUMNS)
      .eq('id', commentId)
      .eq('article_id', articleId)
      .limit(1);
    if (error) throwDbError(this.logger, 'mengambil komentar', error);

    const row = data?.[0] as CommentRow | undefined;
    if (!row) throw new NotFoundException(notFoundMessage);
    return row;
  }

  private assertOwner(row: CommentRow, userId: string, action: string) {
    if (row.author_id !== userId) {
      throw new ForbiddenException(`Hanya penulis komentar yang dapat ${action}`);
    }
  }

  /**
   * Hitung ulang article_stats.comments_count dari tabel komentar. Idempotent
   * (tidak drift seperti +1/-N saat ada request bersamaan). Jika baris stats
   * belum ada, update tidak mengubah apa pun.
   */
  private async syncCommentsCount(articleId: string) {
    const { count, error } = await this.db
      .from('article_comments')
      .select('id', { count: 'exact', head: true })
      .eq('article_id', articleId);
    if (error) {
      this.logger.warn(`comments_count tidak disinkronkan: ${error.message}`);
      return;
    }
    const { error: updateError } = await this.db
      .from('article_stats')
      .update({ comments_count: count ?? 0 })
      .eq('article_id', articleId);
    if (updateError) {
      this.logger.warn(`comments_count tidak disinkronkan: ${updateError.message}`);
    }
  }

  private async toDtos(rows: CommentRow[]) {
    const authorIds = [...new Set(rows.map((r) => r.author_id))];
    const profiles = new Map<string, ProfileRow>();

    if (authorIds.length > 0) {
      const { data, error } = await this.db
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .in('id', authorIds);
      if (error) throwDbError(this.logger, 'mengambil data penulis komentar', error);
      for (const p of (data ?? []) as ProfileRow[]) profiles.set(p.id, p);
    }

    return rows.map((row) => {
      const p = profiles.get(row.author_id);
      return {
        id: row.id,
        articleId: row.article_id,
        authorId: row.author_id,
        parentId: row.parent_id,
        content: row.content,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        author: {
          id: row.author_id,
          displayName: p?.display_name ?? 'Pengguna Tel-U',
          avatarUrl: p?.avatar_url ?? null,
          avatarColor: p?.avatar_color ?? '#E53E3E',
          username: p?.username ?? null,
          faculty: p?.faculty ?? null,
          major: p?.major ?? null,
        },
      };
    });
  }
}
