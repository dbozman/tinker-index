import { describe, expect, it, vi } from 'vitest';
import { ToolsService } from './tools.service';

describe('ToolsService', () => {
  it('maps published tool counts and orders by name', async () => {
    const findMany = vi.fn().mockResolvedValue([
      { slug: '3d-printer', name: '3D printer', _count: { projects: 5 } },
      { slug: 'soldering-iron', name: 'Soldering iron', _count: { projects: 4 } },
    ]);
    const service = new ToolsService({
      prisma: { tool: { findMany } },
    } as never);

    const result = await service.listTools();

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          projects: { some: { project: { status: 'PUBLISHED' } } },
        },
        orderBy: [{ name: 'asc' }, { slug: 'asc' }],
      }),
    );
    expect(result).toEqual([
      { slug: '3d-printer', name: '3D printer', publishedProjectCount: 5 },
      { slug: 'soldering-iron', name: 'Soldering iron', publishedProjectCount: 4 },
    ]);
  });
});
