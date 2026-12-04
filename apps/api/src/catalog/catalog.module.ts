import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { SeoController } from './seo.controller';
import { SeoService } from './seo.service';
import { ToolsController } from './tools.controller';
import { ToolsService } from './tools.service';

@Module({
  controllers: [ProjectsController, CategoriesController, ToolsController, SeoController],
  providers: [ProjectsService, CategoriesService, ToolsService, SeoService],
  exports: [ProjectsService, CategoriesService, ToolsService, SeoService],
})
export class CatalogModule {}
