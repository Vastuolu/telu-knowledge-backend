import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseHelper } from '../common/helpers/response.helper.js';
import { CreateForumCommentDto } from './dto/create-forum-comment.dto.js';
import { UpdateForumCommentDto } from './dto/update-forum-comment.dto.js';
import type { ForumCommentDto } from './dto/forum-comment-response.dto.js';

const COMMENT_INCLUDE = {
  author: {
    select: { id: true, displayName: true, avatarUrl: true },
  },
} satisfies Prisma.ForumCommentInclude;

type CommentWithAuthor = Prisma.ForumCommentGetPayload<{
  include: typeof COMMENT_INCLUDE;
}>;

const DEFAULT_AVATAR_COLOR = '#E53E3E';

@Injectable()
export class ForumCommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async createComment(
    userId: string,
    postId: string,
    dto: CreateForumCommentDto,
  ) {
    const post = await this.prisma.forumPost.findUnique({
      where: { id: postId },
      select: { id: true, status: true },
    });
    if (!post) {
      throw new NotFoundException('Postingan tidak ditemukan');
    }
    if (post.status === 'terkunci') {
      throw new BadRequestException(
        'Postingan terkunci tidak dapat dikomentari.',
      );
    }

    if (dto.parentId) {
      const parent = await this.prisma.forumComment.findUnique({
        where: { id: dto.parentId },
        select: { postId: true },
      });
      if (!parent || parent.postId !== postId) {
        throw new BadRequestException('Komentar induk tidak valid');
      }
    }

    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.forumComment.create({
        data: {
          postId,
          authorId: userId,
          parentId: dto.parentId ?? null,
          content: dto.content,
        },
        include: COMMENT_INCLUDE,
      });
      await this.syncCommentsCount(tx, postId);
      return created;
    });

    return ResponseHelper.success(
      201,
      'Komentar berhasil dibuat',
      this.toDto(comment),
    );
  }

  async listComments(postId: string) {
    const post = await this.prisma.forumPost.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    if (!post) {
      throw new NotFoundException('Postingan tidak ditemukan');
    }

    const comments = await this.prisma.forumComment.findMany({
      where: { postId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: COMMENT_INCLUDE,
    });

    return ResponseHelper.success(
      200,
      'Daftar komentar berhasil diambil',
      comments.map((c) => this.toDto(c)),
    );
  }

  async getComment(commentId: string) {
    const comment = await this.findCommentOrFail(commentId);
    return ResponseHelper.success(
      200,
      'Detail komentar berhasil diambil',
      this.toDto(comment),
    );
  }

  async updateComment(
    userId: string,
    commentId: string,
    dto: UpdateForumCommentDto,
  ) {
    const comment = await this.findCommentOrFail(commentId);
    this.assertAuthor(comment.authorId, userId, 'menyunting');

    const updated = await this.prisma.forumComment.update({
      where: { id: comment.id },
      data: { content: dto.content, updatedAt: new Date() },
      include: COMMENT_INCLUDE,
    });

    return ResponseHelper.success(
      200,
      'Komentar berhasil diperbarui',
      this.toDto(updated),
    );
  }

  async deleteComment(userId: string, commentId: string) {
    const comment = await this.findCommentOrFail(commentId);
    this.assertAuthor(comment.authorId, userId, 'menghapus');

    await this.prisma.$transaction(async (tx) => {
      await tx.forumComment.delete({ where: { id: comment.id } });
      await this.syncCommentsCount(tx, comment.postId);
    });

    return ResponseHelper.success(200, 'Komentar berhasil dihapus', null);
  }

  private async syncCommentsCount(
    tx: Prisma.TransactionClient,
    postId: string,
  ) {
    const total = await tx.forumComment.count({ where: { postId } });
    await tx.forumPost.update({
      where: { id: postId },
      data: { commentsCount: total },
    });
  }

  private async findCommentOrFail(commentId: string) {
    const comment = await this.prisma.forumComment.findUnique({
      where: { id: commentId },
      include: COMMENT_INCLUDE,
    });
    if (!comment) {
      throw new NotFoundException('Komentar tidak ditemukan');
    }
    return comment;
  }

  private assertAuthor(
    authorId: string,
    userId: string,
    action: 'menyunting' | 'menghapus',
  ) {
    if (authorId !== userId) {
      throw new ForbiddenException(
        `Hanya penulis yang dapat ${action} komentar ini.`,
      );
    }
  }

    private toDto(comment: CommentWithAuthor): ForumCommentDto {
    return {
      id: comment.id,
      postId: comment.postId,
      authorId: comment.authorId,
      parentId: comment.parentId,
      content: comment.content,
      score: comment.score,
      userVote: 0,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
      author: {
        id: comment.author.id,
        displayName: comment.author.displayName,
        avatarUrl: comment.author.avatarUrl,
        avatarColor: DEFAULT_AVATAR_COLOR,
        username: null,
      },
    };
  }
}