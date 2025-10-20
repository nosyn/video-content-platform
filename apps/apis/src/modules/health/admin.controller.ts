import { Controller, Get, Inject } from '@nestjs/common';

@Controller('admin')
export class AdminController {
  constructor(
    @Inject('CacheService')
    private readonly cache: {
      getMetrics: () => {
        hits: number;
        misses: number;
        sets: number;
        deletes: number;
      };
    }
  ) {}

  @Get('cache-stats')
  getCacheStats() {
    return this.cache.getMetrics();
  }
}
