import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ForumsService } from './forums.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';

describe('ForumsService Interactions (Join / Leave Forum)', () => {
  let service: ForumsService;

  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const OWNER_ID = '22222222-2222-4222-8222-222222222222';
  const FORUM_ID = '33333333-3333-4333-8333-333333333333';

  let forumLookupResult: { data: unknown; error: unknown };
  let memberLookupResult: { data: unknown; error: unknown };
  let memberCountResult: { count: number | null; error: unknown };
  let insertResult: { error: unknown };
  let deleteResult: { error: unknown };
  let updateForumResult: { error: unknown };

  let lastForumLookupColumn: string | undefined;

  beforeEach(() => {
    forumLookupResult = {
      data: {
        id: FORUM_ID,
        creator_id: OWNER_ID,
        name: 'Forum Informatika',
        member_count: 10,
      },
      error: null,
    };
    memberLookupResult = { data: null, error: null };
    memberCountResult = { count: 11, error: null };
    insertResult = { error: null };
    deleteResult = { error: null };
    updateForumResult = { error: null };
    lastForumLookupColumn = undefined;

    const mockForumsBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn((col: string) => {
        lastForumLookupColumn = col;
        return mockForumsBuilder;
      }),
      maybeSingle: vi.fn(() => Promise.resolve(forumLookupResult)),
      update: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve(updateForumResult)),
      })),
    };

    const mockMembersBuilder = {
      select: vi.fn((_cols?: string, opts?: { count?: string; head?: boolean }) => {
        if (opts?.head) {
          return {
            eq: vi.fn(() => Promise.resolve(memberCountResult)),
          };
        }
        return mockMembersBuilder;
      }),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => Promise.resolve(memberLookupResult)),
      insert: vi.fn(() => Promise.resolve(insertResult)),
      delete: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve(deleteResult)),
      })),
    };

    const mockSupabaseService = {
      getAdminClient: vi.fn().mockReturnValue({
        from: vi.fn((table: string) => {
          if (table === 'forums') return mockForumsBuilder;
          return mockMembersBuilder;
        }),
      }),
    } as unknown as SupabaseService;

    service = new ForumsService(mockSupabaseService);
  });

  describe('joinForum', () => {
    it('harus berhasil bergabung dengan forum menggunakan UUID', async () => {
      const res = await service.joinForum(USER_ID, FORUM_ID);

      expect(lastForumLookupColumn).toBe('id');
      expect(res).toEqual({
        statusCode: 200,
        message: 'Bergabung ke Forum Informatika',
        isError: false,
        data: { isJoined: true, memberCount: 11 },
      });
    });

    it('harus mendukung slug forum saat bergabung', async () => {
      const res = await service.joinForum(USER_ID, 'forum-informatika');

      expect(lastForumLookupColumn).toBe('slug');
      expect(res.data.isJoined).toBe(true);
    });

    it('harus idempoten jika user sudah bergabung sebelumnya', async () => {
      memberLookupResult = { data: { id: 'mem-1' }, error: null };

      const res = await service.joinForum(USER_ID, FORUM_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Kamu sudah bergabung',
        isError: false,
        data: { isJoined: true, memberCount: 10 },
      });
    });

    it('harus melempar 404 jika forum tidak ditemukan', async () => {
      forumLookupResult = { data: null, error: null };

      await expect(service.joinForum(USER_ID, FORUM_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('leaveForum', () => {
    it('harus berhasil keluar dari forum', async () => {
      memberLookupResult = {
        data: { id: 'mem-1', role: 'member' },
        error: null,
      };
      memberCountResult = { count: 9, error: null };

      const res = await service.leaveForum(USER_ID, FORUM_ID);

      expect(res).toEqual({
        statusCode: 200,
        message: 'Keluar dari Forum Informatika',
        isError: false,
        data: { isJoined: false, memberCount: 9 },
      });
    });

    it('harus menolak jika pembuat/pemilik forum mencoba keluar', async () => {
      await expect(service.leaveForum(OWNER_ID, FORUM_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('harus menolak jika role di forum_members adalah owner', async () => {
      memberLookupResult = {
        data: { id: 'mem-1', role: 'owner' },
        error: null,
      };

      await expect(service.leaveForum(USER_ID, FORUM_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('harus melempar 404 jika forum tidak ditemukan', async () => {
      forumLookupResult = { data: null, error: null };

      await expect(service.leaveForum(USER_ID, FORUM_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
