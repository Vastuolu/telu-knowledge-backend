import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ArticlesService } from './articles.service.js';
import { ArticleContentValidator } from './validators/article-content.validator.js';
import { SupabaseService } from '../supabase/supabase.service.js';

describe('ArticlesService Interactions (Save, Like, Repost)', () => {
  let service: ArticlesService;

  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const AUTHOR_ID = '22222222-2222-4222-8222-222222222222';
  const ARTICLE_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

  let articleLookupResult: { data: unknown; error: unknown };
  let interactionLookupResult: { data: unknown; error: unknown };
  let deleteResult: { error: unknown };
  let insertResult: { error: unknown };
  let countResult: { count: number | null; error: unknown };

  let mockArticlesBuilder: Record<string, ReturnType<typeof vi.fn>>;
  let mockInteractionBuilder: Record<string, ReturnType<typeof vi.fn>>;
  let mockFrom: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    articleLookupResult = {
      data: { id: ARTICLE_ID, author_id: AUTHOR_ID, status: 'published' },
      error: null,
    };
    interactionLookupResult = { data: null, error: null };
    deleteResult = { error: null };
    insertResult = { error: null };
    countResult = { count: 1, error: null };

    mockArticlesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => Promise.resolve(articleLookupResult)),
    };

    mockInteractionBuilder = {
      select: vi.fn((_cols?: string, opts?: { count?: string; head?: boolean }) => {
        if (opts?.head) {
          return {
            eq: vi.fn(() => Promise.resolve(countResult)),
          };
        }
        return mockInteractionBuilder;
      }),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => Promise.resolve(interactionLookupResult)),
      insert: vi.fn(() => Promise.resolve(insertResult)),
      delete: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve(deleteResult)),
      })),
    };

    mockFrom = vi.fn((table: string) => {
      if (table === 'articles') return mockArticlesBuilder;
      return mockInteractionBuilder;
    });

    const mockSupabaseService = {
      getAdminClient: vi.fn().mockReturnValue({ from: mockFrom }),
    } as unknown as SupabaseService;

    const mockConfigService = {
      getOrThrow: () => 'https://project-xyz.supabase.co',
      get: () => 'article-images',
    } as unknown as ConfigService;

    service = new ArticlesService(
      mockSupabaseService,
      new ArticleContentValidator(mockConfigService),
    );
  });

  describe('toggleBookmark (Save/Unsave)', () => {
    it('harus menyimpan artikel jika belum di-bookmark', async () => {
      countResult = { count: 1, error: null };

      const res = await service.toggleBookmark(USER_ID, ARTICLE_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Artikel berhasil disimpan ke koleksi',
        isError: false,
        data: { isBookmarked: true, bookmarksCount: 1 },
      });
      expect(mockFrom).toHaveBeenCalledWith('article_bookmarks');
    });

    it('harus menghapus simpanan artikel jika sudah di-bookmark', async () => {
      interactionLookupResult = { data: { id: 'bm-1' }, error: null };
      countResult = { count: 0, error: null };

      const res = await service.toggleBookmark(USER_ID, ARTICLE_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Artikel dihapus dari koleksi',
        isError: false,
        data: { isBookmarked: false, bookmarksCount: 0 },
      });
    });

    it('harus melempar 404 jika artikel tidak ditemukan atau draft milik orang lain', async () => {
      articleLookupResult = {
        data: { id: ARTICLE_ID, author_id: AUTHOR_ID, status: 'draft' },
        error: null,
      };

      await expect(service.toggleBookmark(USER_ID, ARTICLE_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('toggleLike (Like/Unlike)', () => {
    it('harus menyukai artikel jika belum di-like', async () => {
      countResult = { count: 4, error: null };

      const res = await service.toggleLike(USER_ID, ARTICLE_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Menyukai artikel',
        isError: false,
        data: { isLiked: true, likesCount: 4 },
      });
      expect(mockFrom).toHaveBeenCalledWith('article_likes');
    });

    it('harus membatalkan like jika sudah di-like', async () => {
      interactionLookupResult = { data: { id: 'like-1' }, error: null };
      countResult = { count: 3, error: null };

      const res = await service.toggleLike(USER_ID, ARTICLE_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Batal menyukai artikel',
        isError: false,
        data: { isLiked: false, likesCount: 3 },
      });
    });

    it('harus mengizinkan penulis menyukai draft miliknya sendiri', async () => {
      articleLookupResult = {
        data: { id: ARTICLE_ID, author_id: USER_ID, status: 'draft' },
        error: null,
      };
      countResult = { count: 1, error: null };

      const res = await service.toggleLike(USER_ID, ARTICLE_ID);
      expect(res.data.isLiked).toBe(true);
    });
  });

  describe('toggleRepost (Repost/Unrepost)', () => {
    it('harus me-repost artikel jika belum di-repost', async () => {
      countResult = { count: 2, error: null };

      const res = await service.toggleRepost(USER_ID, ARTICLE_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Artikel berhasil dibagikan ulang',
        isError: false,
        data: { isReposted: true, repostsCount: 2 },
      });
      expect(mockFrom).toHaveBeenCalledWith('article_reposts');
    });

    it('harus membatalkan repost jika sudah di-repost', async () => {
      interactionLookupResult = { data: { id: 'rep-1' }, error: null };
      countResult = { count: 1, error: null };

      const res = await service.toggleRepost(USER_ID, ARTICLE_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Repost artikel dibatalkan',
        isError: false,
        data: { isReposted: false, repostsCount: 1 },
      });
    });

    it('harus melempar 500 jika query database gagal', async () => {
      interactionLookupResult = {
        data: null,
        error: { message: 'db failure' },
      };

      await expect(service.toggleRepost(USER_ID, ARTICLE_ID)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });
});
