import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@supabase/supabase-js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { BEARER_AUTH_NAME } from '../common/swagger/swagger.setup.js';
import {
  ApiErrorResponseDto,
  INTERNAL_SERVER_ERROR_EXAMPLE,
} from '../common/swagger/api-response.dto.js';
import { ArticlesService } from './articles.service.js';
import { CommentsService } from './comments.service.js';
import { RepostsService } from './reposts.service.js';
import { CreateArticleDto } from './dto/create-article.dto.js';
import { UpdateArticleDto } from './dto/update-article.dto.js';
import { GetMyArticlesQueryDto } from './dto/get-my-articles-query.dto.js';
import {
  ArticleDetailResponseDto,
  CreateArticleResponseDto,
  MyArticlesListResponseDto,
  PublishArticleResponseDto,
  ToggleBookmarkResponseDto,
  ToggleLikeResponseDto,
  UpdateArticleResponseDto,
} from './dto/article-response.dto.js';
import {
  CommentListResponseDto,
  CommentResponseDto,
  CreateCommentDto,
  DeleteCommentResponseDto,
  UpdateCommentDto,
} from './dto/article-comment.dto.js';
import {
  ToggleRepostResponseDto,
} from './dto/article-repost.dto.js';

const UNAUTHORIZED_EXAMPLES = {
  missingToken: {
    summary: 'Token tidak dikirim',
    value: {
      statusCode: 401,
      message: 'Access token tidak ditemukan',
      isError: true,
      data: null,
    },
  },
  invalidToken: {
    summary: 'Token tidak valid / kedaluwarsa',
    value: {
      statusCode: 401,
      message: 'Access token tidak valid',
      isError: true,
      data: null,
    },
  },
};

const ARTICLE_NOT_FOUND_EXAMPLE = {
  statusCode: 404,
  message: 'Artikel tidak ditemukan',
  isError: true,
  data: null,
};

@ApiTags('Articles')
@UseGuards(SupabaseAuthGuard)
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiUnauthorizedResponse({
  description: 'Token tidak dikirim atau tidak valid',
  type: ApiErrorResponseDto,
  examples: UNAUTHORIZED_EXAMPLES,
})
@ApiTooManyRequestsResponse({
  description: 'Terlalu banyak permintaan (rate limit terlampaui)',
  type: ApiErrorResponseDto,
  example: {
    statusCode: 429,
    message: 'Terlalu banyak permintaan, silakan coba beberapa saat lagi.',
    isError: true,
    data: null,
  },
})
@ApiInternalServerErrorResponse({
  description: 'Kesalahan tak terduga di server',
  type: ApiErrorResponseDto,
  example: INTERNAL_SERVER_ERROR_EXAMPLE,
})
@Controller('articles')
export class ArticlesController {
  constructor(
    private readonly articlesService: ArticlesService,
    private readonly commentsService: CommentsService,
    private readonly repostsService: RepostsService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Buat draft artikel baru',
    description:
      'Membuat draft artikel baru di Editor Studio. Semua field pada body bersifat opsional.',
  })
  @ApiCreatedResponse({
    description: 'Draft artikel berhasil dibuat',
    type: CreateArticleResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Validasi body atau struktur konten Tiptap gagal',
    type: ApiErrorResponseDto,
    examples: {
      validation: {
        summary: 'Validasi field gagal',
        value: {
          statusCode: 400,
          message: ['Judul artikel maksimal 150 karakter'],
          isError: true,
          data: null,
        },
      },
      invalidContent: {
        summary: 'Node/mark konten Tiptap tidak diizinkan',
        value: {
          statusCode: 400,
          message: 'Tipe node "script" tidak diizinkan dalam konten artikel',
          isError: true,
          data: null,
        },
      },
    },
  })
  createDraft(@GetUser() user: User, @Body() dto: CreateArticleDto) {
    return this.articlesService.createDraft(user.id, dto);
  }

  @Get('me')
  @ApiOperation({
    summary: 'Daftar artikel milik sendiri',
    description:
      'Mengambil daftar artikel milik pengguna yang sedang login (tanpa field content) dengan urutan updated_at DESC, id DESC dan cursor pagination.',
  })
  @ApiOkResponse({
    description: 'Daftar artikel berhasil diambil',
    type: MyArticlesListResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Parameter query atau cursor tidak valid',
    type: ApiErrorResponseDto,
    examples: {
      invalidQuery: {
        summary: 'Filter status atau limit tidak valid',
        value: {
          statusCode: 400,
          message: [
            'Status harus bernilai draft atau published',
            'Limit maksimal 50',
          ],
          isError: true,
          data: null,
        },
      },
      invalidCursor: {
        summary: 'Cursor pagination tidak valid',
        value: {
          statusCode: 400,
          message: 'Cursor tidak valid',
          isError: true,
          data: null,
        },
      },
    },
  })
  getMyArticles(
    @GetUser() user: User,
    @Query() query: GetMyArticlesQueryDto,
  ) {
    return this.articlesService.getMyArticles(user.id, query);
  }

  @Get('feed')
  @ApiOperation({
    summary: 'Ambil feed artikel publik',
    description:
      'Mengambil daftar artikel terpublikasi terbaru beserta statistik interaksi pengguna.',
  })
  getArticleFeed(@GetUser() user: User, @Query('limit') limit?: string) {
    const parsedLimit = limit ? Number(limit) : undefined;
    return this.articlesService.getArticleFeed(user.id, parsedLimit);
  }

  // ─── COMMENTS ───
  @Get(':id/comments')
  @ApiOperation({ summary: 'Daftar komentar artikel' })
  @ApiOkResponse({ type: CommentListResponseDto })
  @ApiNotFoundResponse({ description: 'Artikel tidak ditemukan' })
  listComments(
    @Param('id', new ParseUUIDPipe()) id: string,
    @GetUser() user: User,
  ) {
    return this.commentsService.list(id, user);
  }

  @Post(':id/comments')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Tambah komentar / balasan' })
  @ApiCreatedResponse({ type: CommentResponseDto })
  addComment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCommentDto,
    @GetUser() user: User,
  ) {
    return this.commentsService.create(id, dto, user);
  }

  @Patch(':id/comments/:commentId')
  @ApiOperation({ summary: 'Sunting komentar milik sendiri' })
  @ApiOkResponse({ type: CommentResponseDto })
  @ApiForbiddenResponse({ description: 'Bukan pemilik komentar' })
  @ApiNotFoundResponse()
  updateComment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('commentId', new ParseUUIDPipe()) commentId: string,
    @Body() dto: UpdateCommentDto,
    @GetUser() user: User,
  ) {
    return this.commentsService.update(id, commentId, dto, user);
  }

  @Delete(':id/comments/:commentId')
  @ApiOperation({ summary: 'Hapus komentar milik sendiri (cascade replies)' })
  @ApiOkResponse({ type: DeleteCommentResponseDto })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  deleteComment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('commentId', new ParseUUIDPipe()) commentId: string,
    @GetUser() user: User,
  ) {
    return this.commentsService.delete(id, commentId, user);
  }

  // ─── REPOSTS ───
  @Post(':id/repost')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Toggle repost artikel' })
  @ApiOkResponse({ type: ToggleRepostResponseDto })
  @ApiNotFoundResponse()
  toggleRepost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @GetUser() user: User,
  ) {
    return this.repostsService.toggle(id, user);
  }

  // ─── ARTICLE DETAILS (Must remain below the above specific routes) ───
  @Get(':id')
  @ApiOperation({
    summary: 'Ambil detail artikel berdasarkan ID',
    description:
      'Pemilik artikel dapat melihat semua status (draft/published). Pengguna lain hanya dapat melihat artikel berstatus published; selain itu mengembalikan 404.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID artikel',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiOkResponse({
    description: 'Artikel berhasil diambil',
    type: ArticleDetailResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Format UUID tidak valid',
    type: ApiErrorResponseDto,
    example: {
      statusCode: 400,
      message: 'Validation failed (uuid is expected)',
      isError: true,
      data: null,
    },
  })
  @ApiNotFoundResponse({
    description: 'Artikel tidak ditemukan atau bukan milik pengguna (masih draft)',
    type: ApiErrorResponseDto,
    example: ARTICLE_NOT_FOUND_EXAMPLE,
  })
  getArticleById(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.articlesService.getArticleById(user.id, id);
  }

  @Patch(':id')
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary: 'Perbarui artikel (autosave / partial update)',
    description:
      'Memperbarui sebagian field artikel milik sendiri dan menghitung ulang excerpt serta readingTimeMinutes dari content.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID artikel',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiOkResponse({
    description: 'Artikel berhasil diperbarui',
    type: UpdateArticleResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Format UUID, field body, atau konten Tiptap tidak valid',
    type: ApiErrorResponseDto,
    example: {
      statusCode: 400,
      message: ['Judul artikel maksimal 150 karakter'],
      isError: true,
      data: null,
    },
  })
  @ApiNotFoundResponse({
    description: 'Artikel tidak ditemukan atau bukan milik pengguna',
    type: ApiErrorResponseDto,
    example: ARTICLE_NOT_FOUND_EXAMPLE,
  })
  updateArticle(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateArticleDto,
  ) {
    return this.articlesService.updateArticle(user.id, id, dto);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Publikasikan artikel',
    description:
      'Memvalidasi kelengkapan judul (1-150 karakter) dan konten (minimal satu teks non-kosong), mengubah status menjadi published, serta mengatur publishedAt dan slug secara idempoten.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID artikel',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiOkResponse({
    description: 'Artikel berhasil dipublikasikan',
    type: PublishArticleResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Syarat publikasi belum terpenuhi (judul/konten kosong)',
    type: ApiErrorResponseDto,
    example: {
      statusCode: 400,
      message: [
        'Judul artikel wajib diisi (minimal 1 karakter)',
        'Konten artikel wajib memiliki minimal satu teks yang tidak kosong',
      ],
      isError: true,
      data: null,
    },
  })
  @ApiNotFoundResponse({
    description: 'Artikel tidak ditemukan atau bukan milik pengguna',
    type: ApiErrorResponseDto,
    example: ARTICLE_NOT_FOUND_EXAMPLE,
  })
  publishArticle(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.articlesService.publishArticle(user.id, id);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Batalkan publikasi artikel',
    description:
      'Mengubah status artikel milik sendiri dari published kembali menjadi draft.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID artikel',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiOkResponse({
    description: 'Publikasi artikel berhasil dibatalkan',
    type: PublishArticleResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Artikel tidak ditemukan atau bukan milik pengguna',
    type: ApiErrorResponseDto,
    example: ARTICLE_NOT_FOUND_EXAMPLE,
  })
  unpublishArticle(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.articlesService.unpublishArticle(user.id, id);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Hapus artikel milik sendiri',
    description:
      'Menghapus artikel berdasarkan ID milik pengguna yang sedang login.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID artikel',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiOkResponse({
    description: 'Artikel berhasil dihapus',
  })
  @ApiNotFoundResponse({
    description: 'Artikel tidak ditemukan atau bukan milik pengguna',
    type: ApiErrorResponseDto,
    example: ARTICLE_NOT_FOUND_EXAMPLE,
  })
  deleteArticle(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.articlesService.deleteArticle(user.id, id);
  }

  @Post(':id/bookmark')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Simpan atau hapus simpanan artikel (bookmark)',
    description:
      'Menyimpan artikel ke koleksi atau menghapusnya jika sudah disimpan (toggle).',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID artikel',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiOkResponse({
    description: 'Status simpan artikel berhasil diperbarui',
    type: ToggleBookmarkResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Artikel tidak ditemukan',
    type: ApiErrorResponseDto,
    example: ARTICLE_NOT_FOUND_EXAMPLE,
  })
  toggleBookmark(
    @GetUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.articlesService.toggleBookmark(user.id, id);
  }

  @Post(':id/like')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Sukai atau batal sukai artikel',
    description:
      'Menyukai artikel atau membatalkannya jika sudah disukai (toggle).',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID artikel',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiOkResponse({
    description: 'Status suka artikel berhasil diperbarui',
    type: ToggleLikeResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Artikel tidak ditemukan',
    type: ApiErrorResponseDto,
    example: ARTICLE_NOT_FOUND_EXAMPLE,
  })
  toggleLike(@GetUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.articlesService.toggleLike(user.id, id);
  }
}
