import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ToolsService } from './tools.service';

@ApiTags('tools')
@Controller('tools')
export class ToolsController {
  constructor(private readonly toolsService: ToolsService) {}

  @Get()
  @ApiOperation({ summary: 'List tools used by published projects' })
  @ApiOkResponse({ description: 'Tool filter options with published project counts' })
  list() {
    return this.toolsService.listTools();
  }
}
