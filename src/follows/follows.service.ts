import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';

@Injectable()
export class FollowsService {
  constructor(private readonly prisma: PrismaService) {}

  async getFollowing(profileId: string) {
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

    return ResponseHelper.success(
      200,
      'Daftar pengguna yang diikuti berhasil diambil',
      follows.map((f) => ({
        id: f.following.id,
        displayName: f.following.displayName,
        avatarUrl: f.following.avatarUrl,
        followedAt: f.createdAt.toISOString(),
      })),
    );
  }
}