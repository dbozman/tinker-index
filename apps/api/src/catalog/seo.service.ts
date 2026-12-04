import { Injectable } from '@nestjs/common';
import type { SitemapResponse } from '@tinker-index/contracts';
import { Prisma, PublicationStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SeoService {
  constructor(private readonly prisma: PrismaService) {}

  async getSitemapData(includeDemo = false): Promise<SitemapResponse> {
    const projectWhere: Prisma.ProjectWhereInput = {
      status: PublicationStatus.PUBLISHED,
      ...(includeDemo ? {} : { isDemo: false }),
    };

    const [projects, categories] = await Promise.all([
      this.prisma.prisma.project.findMany({
        where: projectWhere,
        select: {
          slug: true,
          updatedAt: true,
          publishedAt: true,
          isDemo: true,
        },
        orderBy: [{ publishedAt: 'desc' }, { slug: 'asc' }],
      }),
      this.prisma.prisma.category.findMany({
        where: {
          projects: { some: projectWhere },
        },
        select: {
          slug: true,
          updatedAt: true,
          projects: {
            where: projectWhere,
            select: { updatedAt: true },
            orderBy: { updatedAt: 'desc' },
            take: 1,
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
    ]);

    return {
      projects: projects.map((project) => ({
        slug: project.slug,
        updatedAt: project.updatedAt.toISOString(),
        publishedAt: project.publishedAt?.toISOString() ?? null,
        isDemo: project.isDemo,
      })),
      categories: categories.map((category) => {
        const latestProjectUpdate = category.projects[0]?.updatedAt;
        const effectiveUpdate =
          latestProjectUpdate && latestProjectUpdate > category.updatedAt
            ? latestProjectUpdate
            : category.updatedAt;
        return {
          slug: category.slug,
          updatedAt: effectiveUpdate.toISOString(),
        };
      }),
    };
  }
}
