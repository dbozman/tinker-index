import { Injectable } from '@nestjs/common';
import type { ToolOption } from '@tinker-index/contracts';
import { PublicationStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ToolsService {
  constructor(private readonly prisma: PrismaService) {}

  async listTools(): Promise<ToolOption[]> {
    const tools = await this.prisma.prisma.tool.findMany({
      where: {
        projects: {
          some: {
            project: { status: PublicationStatus.PUBLISHED },
          },
        },
      },
      orderBy: [{ name: 'asc' }, { slug: 'asc' }],
      include: {
        _count: {
          select: {
            projects: {
              where: { project: { status: PublicationStatus.PUBLISHED } },
            },
          },
        },
      },
    });

    return tools.map((tool) => ({
      slug: tool.slug,
      name: tool.name,
      publishedProjectCount: tool._count.projects,
    }));
  }
}
