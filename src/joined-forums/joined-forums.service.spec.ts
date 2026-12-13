import { describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import { JoinedForumsService } from './joined-forums.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';

describe('JoinedForumsService schema', () => {
  it('loads memberships from forum_members and forum details from forums', async () => {
    const membershipsQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          {
            forum_id: '40000000-0000-4000-8000-000000000001',
            role: 'member',
            joined_at: '2026-01-01T00:00:00.000Z',
          },
        ],
        error: null,
      }),
    };
    const forumsQuery = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({
        data: [
          {
            id: '40000000-0000-4000-8000-000000000001',
            name: 'Game Dev +++',
            description: 'Forum description',
            member_count: 12,
          },
        ],
        error: null,
      }),
    };
    const from = vi.fn((table: string) =>
      table === 'forum_members' ? membershipsQuery : forumsQuery,
    );
    const supabaseService = {
      getAdminClient: vi.fn().mockReturnValue({ from }),
    } as unknown as SupabaseService;
    const service = new JoinedForumsService(supabaseService);

    await service.listJoined({ id: '22222222-2222-4222-8222-222222222222' } as User);

    expect(from).toHaveBeenNthCalledWith(1, 'forum_members');
    expect(membershipsQuery.select).toHaveBeenCalledWith('forum_id, role, joined_at');
    expect(from).toHaveBeenNthCalledWith(2, 'forums');
    expect(forumsQuery.select).toHaveBeenCalledWith('id, name, description, member_count');
  });
});
