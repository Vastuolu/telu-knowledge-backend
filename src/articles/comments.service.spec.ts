import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import { CommentsService } from './comments.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';

describe('CommentsService visibility', () => {
  const articleId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
  const commentId = '550e8400-e29b-41d4-a716-446655440000';
  const user = { id: '22222222-2222-4222-8222-222222222222' } as User;

  function createService() {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [{ id: articleId, author_id: '11111111-1111-4111-8111-111111111111', status: 'draft' }],
        error: null,
      }),
    };
    const from = vi.fn().mockReturnValue(query);
    const supabaseService = {
      getAdminClient: vi.fn().mockReturnValue({ from }),
    } as unknown as SupabaseService;

    return { service: new CommentsService(supabaseService), from };
  }

  it("hides comments on another user's draft when editing", async () => {
    const { service, from } = createService();

    await expect(
      service.update(articleId, commentId, { content: 'Updated' }, user),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("hides comments on another user's draft when deleting", async () => {
    const { service, from } = createService();

    await expect(service.delete(articleId, commentId, user)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(from).toHaveBeenCalledTimes(1);
  });
});
