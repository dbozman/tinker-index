import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export class SitemapQueryDto {
  @ApiPropertyOptional({
    enum: ['true', 'false'],
    default: 'false',
    description: 'Include demo records (isDemo=true) for explicit local development testing only',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  includeDemo?: 'true' | 'false';
}
