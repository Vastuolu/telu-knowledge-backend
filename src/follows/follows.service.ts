import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';

@Injectable()
export class FollowsService {
  constructor(private readonly prisma: PrismaService) {}

    async getFollowing(profileId: string, viewerId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { id: profileId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Profil tidak ditemukan');
    }

    const follows = await this.prisma.follow.findMany({
      where: { followerId: profileId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        following: {
          select: { id: true, displayName: true, avatarUrl: true },
        },
      },
    });

    const ids = follows.map((f) => f.following.id);
    const viewerFollows =
      profileId === viewerId
        ? new Set(ids)
        : new Set(
            (
              await this.prisma.follow.findMany({
                where: { followerId: viewerId, followingId: { in: ids } },
                select: { followingId: true },
              })
            ).map((f) => f.followingId),
          );

    return ResponseHelper.success(
      200,
      'Daftar pengguna yang diikuti berhasil diambil',
      follows.map((f) => ({
        id: f.following.id,
        displayName: f.following.displayName,
        username: null,
        avatarUrl: f.following.avatarUrl,
        avatarColor: '#E53E3E',
        bio: '',
        isFollowing: viewerFollows.has(f.following.id),
        followedAt: f.createdAt.toISOString(),
      })),
    );
  }
}