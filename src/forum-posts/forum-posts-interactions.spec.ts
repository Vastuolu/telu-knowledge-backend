import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ForumPostsService } from './forum-posts.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('ForumPostsService Interactions (Repost, Repost Status, Like)', () => {
  let service: ForumPostsService;

  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const POST_ID = '99999999-9999-4999-8999-999999999999';

  let mockPostRecord: Record<string, unknown> | null;
  let mockPrisma: {
    forumPost: {
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    forumPostRepost: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    forumPostLike: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockPostRecord = {
      id: POST_ID,
      forumId: 'forum-1',
      forum: { name: 'Informatika' },
      authorId: USER_ID,
      title: 'Judul Post',
      content: 'Konten Post',
      callout: null,
      coverImageUrl: null,
      imageCaption: null,
      flair: null,
      tags: [],
      status: 'aktif',
      isHighlighted: false,
      score: 0,
      likesCount: 0,
      commentsCount: 0,
      repostsCount: 0,
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-01T00:00:00Z'),
      author: { id: USER_ID, displayName: 'Joanne', avatarUrl: null },
    };

    mockPrisma = {
      forumPost: {
        findUnique: vi.fn(() => Promise.resolve(mockPostRecord)),
        update: vi.fn(() => Promise.resolve(mockPostRecord)),
      },
      forumPostRepost: {
        findUnique: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      forumPostLike: {
        findUnique: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
        count: vi.fn(),
      },
      $transaction: vi.fn((cb: (tx: unknown) => Promise<unknown>) =>
        cb(mockPrisma),
      ),
    };

    service = new ForumPostsService(mockPrisma as unknown as PrismaService);
  });

  describe('toggleRepost', () => {
    it('harus membuat repost baru dan menyinkronkan repostsCount', async () => {
      mockPrisma.forumPostRepost.findUnique.mockResolvedValueOnce(null);
      mockPrisma.forumPostRepost.create.mockResolvedValueOnce({ id: 'rep-1' });
      mockPrisma.forumPostRepost.count.mockResolvedValueOnce(1);

      const res = await service.toggleRepost(USER_ID, POST_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Postingan di-repost',
        isError: false,
        data: { isReposted: true, repostsCount: 1 },
      });
      expect(mockPrisma.forumPost.update).toHaveBeenCalledWith({
        where: { id: POST_ID },
        data: { repostsCount: 1 },
      });
    });

    it('harus membatalkan repost jika sudah di-repost', async () => {
      mockPrisma.forumPostRepost.findUnique.mockResolvedValueOnce({
        id: 'rep-1',
      });
      mockPrisma.forumPostRepost.delete.mockResolvedValueOnce({ id: 'rep-1' });
      mockPrisma.forumPostRepost.count.mockResolvedValueOnce(0);

      const res = await service.toggleRepost(USER_ID, POST_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Repost dibatalkan',
        isError: false,
        data: { isReposted: false, repostsCount: 0 },
      });
    });

    it('harus melempar 404 jika postingan tidak ditemukan', async () => {
      mockPostRecord = null;
      await expect(service.toggleRepost(USER_ID, POST_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getRepostStatus', () => {
    it('harus mengembalikan status repost untuk user saat ini', async () => {
      mockPrisma.forumPostRepost.findUnique.mockResolvedValueOnce({
        id: 'rep-1',
      });
      mockPrisma.forumPostRepost.count.mockResolvedValueOnce(5);

      const res = await service.getRepostStatus(USER_ID, POST_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Status repost berhasil diambil',
        isError: false,
        data: { isReposted: true, repostsCount: 5 },
      });
    });
  });

  describe('toggleLike', () => {
    it('harus menyukai postingan dan menaikkan likesCount serta score', async () => {
      mockPostRecord!.score = 2;
      mockPrisma.forumPostLike.findUnique.mockResolvedValueOnce(null);
      mockPrisma.forumPostLike.create.mockResolvedValueOnce({ id: 'like-1' });
      mockPrisma.forumPostLike.count.mockResolvedValueOnce(3);

      const res = await service.toggleLike(USER_ID, POST_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Menyukai postingan',
        isError: false,
        data: { isLiked: true, likesCount: 3, score: 3 },
      });
      expect(mockPrisma.forumPost.update).toHaveBeenCalledWith({
        where: { id: POST_ID },
        data: { likesCount: 3, score: 3 },
      });
    });

    it('harus membatalkan like dan menjaga score minimal 0', async () => {
      mockPostRecord!.score = 0;
      mockPrisma.forumPostLike.findUnique.mockResolvedValueOnce({
        id: 'like-1',
      });
      mockPrisma.forumPostLike.delete.mockResolvedValueOnce({ id: 'like-1' });
      mockPrisma.forumPostLike.count.mockResolvedValueOnce(0);

      const res = await service.toggleLike(USER_ID, POST_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Batal menyukai postingan',
        isError: false,
        data: { isLiked: false, likesCount: 0, score: 0 },
      });
    });

    it('harus melempar 404 jika postingan tidak ditemukan', async () => {
      mockPostRecord = null;
      await expect(service.toggleLike(USER_ID, POST_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
