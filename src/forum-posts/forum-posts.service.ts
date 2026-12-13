import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';
import { CreateForumPostDto } from './dto/create-forum-post.dto.js';
import { UpdateForumPostDto } from './dto/update-forum-post.dto.js';
import type {
  ForumPostDto,
  ToggleForumPostLikeDto,
  ToggleForumPostRepostDto,
} from './dto/forum-post-response.dto.js';

const POST_INCLUDE = {
  author: {
    select: {
      id: true,
      displayName: true,
      avatarUrl: true,
    },
  },
  forum: {
    select: {
      name: true,
    },
  },
} satisfies Prisma.ForumPostInclude;

type ForumPostWithRelations = Prisma.ForumPostGetPayload<{
  include: typeof POST_INCLUDE;
}>;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_AVATAR_COLOR = '#E53E3E';

@Injectable()
export class ForumPostsService {
  constructor(private readonly prisma: PrismaService) {}

  async createPost(
    userId: string,
    forumIdOrSlug: string,
    dto: CreateForumPostDto,
  ) {
    const forum = await this.findForumOrFail(forumIdOrSlug);

    const post = await this.prisma.$transaction(async (tx) => {
      const created = await tx.forumPost.create({
        data: {
          forumId: forum.id,
          authorId: userId,
          title: dto.title,
          content: dto.content,
          coverImageUrl: dto.coverImageUrl ?? null,
          imageCaption: dto.imageCaption ?? null,
          flair: dto.flair ?? null,
          tags: dto.tags ?? [],
        },
        include: POST_INCLUDE,
      });

      await tx.forum.update({
        where: { id: forum.id },
        data: { postCount: { increment: 1 } },
      });

      return created;
    });

    return ResponseHelper.success(
      201,
      'Postingan berhasil dibuat',
      this.toDto(post),
    );
  }

  async listPosts(forumIdOrSlug: string, userId?: string) {
    const forum = await this.findForumOrFail(forumIdOrSlug);
    const posts = await this.prisma.forumPost.findMany({
      where: { forumId: forum.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: POST_INCLUDE,
    });

    const flags = await this.getViewerInteractionFlags(
      userId,
      posts.map((p) => p.id),
    );

    return ResponseHelper.success(
      200,
      'Daftar postingan berhasil diambil',
      posts.map((post) =>
        this.toDto(post, {
          isLiked: flags.likedPostIds.has(post.id),
          isReposted: flags.repostedPostIds.has(post.id),
        }),
      ),
    );
  }

  async listAllPosts(userId?: string) {
    const posts = await this.prisma.forumPost.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: POST_INCLUDE,
    });

    const flags = await this.getViewerInteractionFlags(
      userId,
      posts.map((p) => p.id),
    );

    return ResponseHelper.success(
      200,
      'Daftar postingan forum berhasil diambil',
      posts.map((post) =>
        this.toDto(post, {
          isLiked: flags.likedPostIds.has(post.id),
          isReposted: flags.repostedPostIds.has(post.id),
        }),
      ),
    );
  }

  async listRepostedPosts(userId: string) {
    const reposts = await this.prisma.forumPostRepost.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { post: { include: POST_INCLUDE } },
    });

    return ResponseHelper.success(
      200,
      'Daftar postingan yang di-repost berhasil diambil',
      reposts.map((repost) => ({
        repostId: repost.id,
        repostedAt: repost.createdAt.toISOString(),
        post: { ...this.toDto(repost.post), isReposted: true },
      })),
    );
  }

  async getPost(postId: string, userId?: string) {
    const post = await this.findPostOrFail(postId);
    const flags = await this.getViewerInteractionFlags(userId, [post.id]);

    return ResponseHelper.success(
      200,
      'Detail postingan berhasil diambil',
      this.toDto(post, {
        isLiked: flags.likedPostIds.has(post.id),
        isReposted: flags.repostedPostIds.has(post.id),
      }),
    );
  }

  async updatePost(userId: string, postId: string, dto: UpdateForumPostDto) {
    const post = await this.findPostOrFail(postId);

    this.assertCanModify(post, userId, 'menyunting');

    const data: Prisma.ForumPostUpdateInput = {};
    if (dto.title !== undefined) {
      data.title = dto.title;
    }
    if (dto.content !== undefined) {
      data.content = dto.content;
    }
    if (dto.flair !== undefined) {
      data.flair = dto.flair;
    }
    if (dto.tags !== undefined) {
      data.tags = dto.tags;
    }
    if (dto.coverImageUrl !== undefined) {
      data.coverImageUrl = dto.coverImageUrl;
    }
    if (dto.imageCaption !== undefined) {
      data.imageCaption = dto.imageCaption;
    }

    const effectiveCover =
      dto.coverImageUrl !== undefined ? dto.coverImageUrl : post.coverImageUrl;
    if (effectiveCover === null) {
      data.imageCaption = null;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Tidak ada data yang diubah');
    }

    const updated = await this.prisma.forumPost.update({
      where: { id: post.id },
      data,
      include: POST_INCLUDE,
    });

    return ResponseHelper.success(
      200,
      'Postingan berhasil diperbarui',
      this.toDto(updated),
    );
  }

  async deletePost(userId: string, postId: string) {
    const post = await this.findPostOrFail(postId);

    this.assertCanModify(post, userId, 'menghapus');

    await this.prisma.$transaction(async (tx) => {
      await tx.forumPost.delete({ where: { id: post.id } });

      const forum = await tx.forum.findUnique({
        where: { id: post.forumId },
        select: { postCount: true },
      });

      if (forum) {
        await tx.forum.update({
          where: { id: post.forumId },
          data: { postCount: Math.max(0, forum.postCount - 1) },
        });
      }
    });

    return ResponseHelper.success(200, 'Postingan berhasil dihapus', null);
  }

  async toggleRepost(userId: string, postId: string) {
    await this.findPostOrFail(postId);

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.forumPostRepost.findUnique({
        where: { postId_userId: { postId, userId } },
      });

      let isReposted: boolean;
      if (existing) {
        await tx.forumPostRepost.delete({ where: { id: existing.id } });
        isReposted = false;
      } else {
        await tx.forumPostRepost.create({
          data: { postId, userId },
        });
        isReposted = true;
      }

      const repostsCount = await tx.forumPostRepost.count({
        where: { postId },
      });

      await tx.forumPost.update({
        where: { id: postId },
        data: { repostsCount },
      });

      return { isReposted, repostsCount } satisfies ToggleForumPostRepostDto;
    });

    return ResponseHelper.success(
      200,
      result.isReposted ? 'Postingan di-repost' : 'Repost dibatalkan',
      result,
    );
  }

  async getRepostStatus(userId: string, postId: string) {
    await this.findPostOrFail(postId);

    const [existing, repostsCount] = await Promise.all([
      this.prisma.forumPostRepost.findUnique({
        where: { postId_userId: { postId, userId } },
      }),
      this.prisma.forumPostRepost.count({
        where: { postId },
      }),
    ]);

    return ResponseHelper.success(200, 'Status repost berhasil diambil', {
      isReposted: Boolean(existing),
      repostsCount,
    } satisfies ToggleForumPostRepostDto);
  }

  async toggleLike(userId: string, postId: string) {
    const post = await this.findPostOrFail(postId);

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.forumPostLike.findUnique({
        where: { postId_userId: { postId, userId } },
      });

      let isLiked: boolean;
      if (existing) {
        await tx.forumPostLike.delete({ where: { id: existing.id } });
        isLiked = false;
      } else {
        await tx.forumPostLike.create({
          data: { postId, userId },
        });
        isLiked = true;
      }

      const likesCount = await tx.forumPostLike.count({
        where: { postId },
      });
      const score = Math.max(0, post.score + (isLiked ? 1 : -1));

      await tx.forumPost.update({
        where: { id: postId },
        data: { likesCount, score },
      });

      return {
        isLiked,
        likesCount,
        score,
      } satisfies ToggleForumPostLikeDto;
    });

    return ResponseHelper.success(
      200,
      result.isLiked ? 'Menyukai postingan' : 'Batal menyukai postingan',
      result,
    );
  }

  private async findForumOrFail(forumIdOrSlug: string) {
    const forum = await this.prisma.forum.findFirst({
      where: UUID_PATTERN.test(forumIdOrSlug)
        ? { OR: [{ id: forumIdOrSlug }, { slug: forumIdOrSlug }] }
        : { slug: forumIdOrSlug },
      select: { id: true, name: true },
    });

    if (!forum) {
      throw new NotFoundException('Forum tidak ditemukan');
    }

    return forum;
  }

  private async findPostOrFail(
    postId: string,
  ): Promise<ForumPostWithRelations> {
    const post = await this.prisma.forumPost.findUnique({
      where: { id: postId },
      include: POST_INCLUDE,
    });

    if (!post) {
      throw new NotFoundException('Postingan tidak ditemukan');
    }

    return post;
  }

  private assertCanModify(
    post: { authorId: string; status: string },
    userId: string,
    action: 'menyunting' | 'menghapus',
  ): void {
    if (post.authorId !== userId) {
      throw new ForbiddenException(
        `Hanya penulis yang dapat ${action} postingan ini.`,
      );
    }

    if (action === 'menyunting' && post.status === 'terkunci') {
      throw new BadRequestException(
        'Postingan terkunci tidak dapat disunting.',
      );
    }
  }

  private async getViewerInteractionFlags(
    userId: string | undefined,
    postIds: string[],
  ): Promise<{ likedPostIds: Set<string>; repostedPostIds: Set<string> }> {
    if (!userId || postIds.length === 0) {
      return { likedPostIds: new Set(), repostedPostIds: new Set() };
    }

    const [likes, reposts] = await Promise.all([
      this.prisma.forumPostLike.findMany({
        where: { userId, postId: { in: postIds } },
        select: { postId: true },
      }),
      this.prisma.forumPostRepost.findMany({
        where: { userId, postId: { in: postIds } },
        select: { postId: true },
      }),
    ]);

    return {
      likedPostIds: new Set(likes.map((item) => item.postId)),
      repostedPostIds: new Set(reposts.map((item) => item.postId)),
    };
  }

  private toDto(
    post: ForumPostWithRelations,
    viewerFlags?: { isLiked: boolean; isReposted: boolean },
  ): ForumPostDto {
    return {
      id: post.id,
      forumId: post.forumId,
      forumName: post.forum?.name ?? null,
      authorId: post.authorId,
      title: post.title,
      content: post.content,
      callout: post.callout,
      coverImageUrl: post.coverImageUrl,
      imageCaption: post.imageCaption,
      flair: post.flair,
      tags: post.tags ?? [],
      status: post.status,
      isHighlighted: post.isHighlighted,
      score: post.score,
      likesCount: post.likesCount,
      commentsCount: post.commentsCount,
      repostsCount: post.repostsCount,
      isReposted: viewerFlags?.isReposted ?? false,
      isLiked: viewerFlags?.isLiked ?? false,
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
      author: {
        id: post.author.id,
        displayName: post.author.displayName,
        avatarUrl: post.author.avatarUrl,
        avatarColor: DEFAULT_AVATAR_COLOR,
        username: null,
        faculty: null,
        major: null,
        generation: null,
      },
    };
  }
}
