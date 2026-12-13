import { Injectable, Logger } from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';
import { throwDbError } from '../common/helpers/db-error.helper.js';

type ForumRole = 'owner' | 'moderator' | 'member';

interface MembershipRow {
  community_id: string;
  role: string;
  joined_at: string;
}

interface CommunityRow {
  id: string;
  name: string;
  description: string | null;
  member_count: number | null;
}

// Pengaman: frontend belum memakai pagination untuk daftar ini.
const MAX_JOINED_FORUMS = 100;

/** 128000 -> "128.000 Anggota" (format yang dipakai frontend/mock). */
function formatMemberCount(count: number): string {
  return `${String(count).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} Anggota`;
}

function toForumRole(role: string): ForumRole {
  return role === 'owner' || role === 'moderator' ? role : 'member';
}

@Injectable()
export class JoinedForumsService {
  private readonly logger = new Logger(JoinedForumsService.name);

  constructor(private readonly supabaseService: SupabaseService) {}

  private get db() {
    return this.supabaseService.getAdminClient();
  }

  /** GET /communities/joined -> forum (komunitas) yang diikuti user, join terbaru dulu. */
  async listJoined(user: User) {
    const { data: memberships, error } = await this.db
      .from('community_members')
      .select('community_id, role, joined_at')
      .eq('user_id', user.id)
      .order('joined_at', { ascending: false })
      .limit(MAX_JOINED_FORUMS);
    if (error) throwDbError(this.logger, 'mengambil keanggotaan forum', error);

    const rows = (memberships ?? []) as MembershipRow[];
    if (rows.length === 0) {
      return ResponseHelper.success(200, 'Daftar forum yang diikuti berhasil diambil', []);
    }

    const { data: communityRows, error: communitiesError } = await this.db
      .from('communities')
      .select('id, name, description, member_count')
      .in('id', rows.map((r) => r.community_id));
    if (communitiesError) throwDbError(this.logger, 'mengambil data forum', communitiesError);

    const communities = new Map(
      ((communityRows ?? []) as CommunityRow[]).map((c) => [c.id, c]),
    );

    const items = rows
      .filter((r) => communities.has(r.community_id))
      .map((r) => {
        const c = communities.get(r.community_id) as CommunityRow;
        return {
          id: c.id,
          title: c.name,
          description: c.description ?? '',
          activeMemberCount: formatMemberCount(c.member_count ?? 0),
          isFollowing: true,
          href: `/communities/${c.id}`,
          role: toForumRole(r.role),
          joinedAt: r.joined_at,
        };
      });

    return ResponseHelper.success(200, 'Daftar forum yang diikuti berhasil diambil', items);
  }
}
