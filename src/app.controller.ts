import { Controller, Get, Inject, Optional } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';
import { ResponseHelper } from './common/helpers/response.helper.js';
import { SupabaseService } from './supabase/supabase.service.js';

@ApiTags('App')
@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Optional()
    @Inject(SupabaseService)
    private readonly supabaseService?: SupabaseService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Cek status API',
    description: 'Endpoint sederhana untuk memastikan server berjalan.',
  })
  @ApiOkResponse({
    description: 'Server berjalan',
    schema: { type: 'string', example: 'Hello World!' },
  })
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('topics/recommendations')
  @ApiOperation({
    summary: 'Rekomendasi topik populer',
  })
  async getTopicRecommendations() {
    let publishedCount = 0;
    if (this.supabaseService) {
      const { count } = await this.supabaseService
        .getAdminClient()
        .from('articles')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'published');
      publishedCount = count ?? 0;
    }

    const topics = [
      {
        id: 'umum',
        title: 'Umum',
        count: `${publishedCount} artikel`,
        href: '/discover-articles',
      },
      {
        id: 'teknologi-informasi',
        title: 'Teknologi Informasi',
        count: 'Tel-U Knowledge',
        href: '/discover-articles',
      },
      {
        id: 'akademik',
        title: 'Akademik & Riset',
        count: 'Tel-U Knowledge',
        href: '/discover-articles',
      },
    ];

    return ResponseHelper.success(
      200,
      'Rekomendasi topik berhasil diambil',
      topics,
    );
  }
}
