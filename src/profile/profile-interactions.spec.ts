import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProfileService } from './profile.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';

describe('ProfileService Interactions (Follow / Unfollow)', () => {
  let service: ProfileService;

  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const TARGET_ID = '22222222-2222-4222-8222-222222222222';

  let profileLookupResult: { data: unknown; error: unknown };
  let followLookupResult: { data: unknown; error: unknown };
  let insertResult: { error: unknown };
  let deleteResult: { error: unknown };

  beforeEach(() => {
    profileLookupResult = {
      data: { id: TARGET_ID, display_name: 'Naufal' },
      error: null,
    };
    followLookupResult = { data: null, error: null };
    insertResult = { error: null };
    deleteResult = { error: null };

    const mockProfilesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => Promise.resolve(profileLookupResult)),
    };

    const mockFollowsBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => Promise.resolve(followLookupResult)),
      insert: vi.fn(() => Promise.resolve(insertResult)),
      delete: vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve(deleteResult)),
      })),
    };

    const mockSupabaseService = {
      getAdminClient: vi.fn().mockReturnValue({
        from: vi.fn((table: string) => {
          if (table === 'profiles') return mockProfilesBuilder;
          return mockFollowsBuilder;
        }),
      }),
    } as unknown as SupabaseService;

    service = new ProfileService(mockSupabaseService);
  });

  it('harus berhasil mengikuti pengguna lain', async () => {
    const res = await service.toggleFollow(USER_ID, TARGET_ID);

    expect(res).toEqual({
      statusCode: 200,
      message: 'Mengikuti Naufal',
      isError: false,
      data: { isFollowing: true },
    });
  });

  it('harus berhasil membatalkan follow jika sudah mengikuti', async () => {
    followLookupResult = { data: { id: 'follow-1' }, error: null };

    const res = await service.toggleFollow(USER_ID, TARGET_ID);

    expect(res).toEqual({
      statusCode: 200,
      message: 'Batal mengikuti Naufal',
      isError: false,
      data: { isFollowing: false },
    });
  });

  it('harus melempar 400 jika mencoba mengikuti diri sendiri', async () => {
    await expect(service.toggleFollow(USER_ID, USER_ID)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('harus melempar 404 jika profil target tidak ditemukan', async () => {
    profileLookupResult = { data: null, error: null };

    await expect(service.toggleFollow(USER_ID, TARGET_ID)).rejects.toThrow(
      NotFoundException,
    );
  });
});
