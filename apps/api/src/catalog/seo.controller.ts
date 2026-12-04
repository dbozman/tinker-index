import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SitemapQueryDto } from './seo-query.dto';
import { SeoService } from './seo.service';

@ApiTags('seo')
@Controller('seo')
export class SeoController {
  constructor(private readonly seoService: SeoService) {}

  @Get('sitemap')
  @ApiOperation({ summary: 'Return indexable published slugs and DB timestamps for sitemap.xml' })
  @ApiOkResponse({ description: 'Published sitemap entries' })
  getSitemap(@Query() query: SitemapQueryDto) {
    return this.seoService.getSitemapData(query.includeDemo === 'true');
  }
}
