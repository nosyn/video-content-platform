import { Global, Module } from '@nestjs/common';
import Redis from 'ioredis';
import { LRUCache } from 'lru-cache';
import { ConfigModule } from '../config/config.module';
import { ConfigService } from '@nestjs/config';

export type CacheMetrics = {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
};

type CacheEntry = { v: unknown };

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: 'REDIS',
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        const url = cfg.get<string>('REDIS_URL') || 'redis://localhost:6379';
        const redis = new Redis(url, { lazyConnect: true });
        redis.connect().catch(() => undefined);
        return redis;
      },
    },
    {
      provide: 'LRU',
      useFactory: () =>
        new LRUCache<string, CacheEntry>({ max: 500, ttl: 1000 * 60 }),
    },
    {
      provide: 'CACHE_METRICS',
      useValue: { hits: 0, misses: 0, sets: 0, deletes: 0 } as CacheMetrics,
    },
    {
      provide: 'CACHE_TTL_DEFAULT',
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) =>
        Number(cfg.get<number>('CACHE_TTL_DEFAULT') ?? 60),
    },
    {
      provide: 'CacheService',
      useFactory: (
        redis: Redis,
        lru: LRUCache<string, CacheEntry>,
        metrics: CacheMetrics,
        defaultTtl: number
      ) => {
        const get = async <T = unknown>(key: string): Promise<T | null> => {
          const entry = lru.get(key);
          if (entry) {
            metrics.hits++;
            return entry.v as T;
          }
          const r = await redis.get(key);
          if (r) {
            metrics.hits++;
            const parsed = JSON.parse(r) as T;
            lru.set(key, { v: parsed });
            return parsed;
          }
          metrics.misses++;
          return null;
        };

        const set = async (key: string, value: unknown, ttlSec?: number) => {
          metrics.sets++;
          lru.set(key, { v: value }, { ttl: (ttlSec ?? defaultTtl) * 1000 });
          await redis.set(
            key,
            JSON.stringify(value),
            'EX',
            ttlSec ?? defaultTtl
          );
        };

        const del = async (key: string) => {
          metrics.deletes++;
          lru.delete(key);
          await redis.del(key);
        };

        const resetLocal = () => lru.clear();

        const getMetrics = () => metrics;

        return { get, set, del, resetLocal, getMetrics };
      },
      inject: ['REDIS', 'LRU', 'CACHE_METRICS', 'CACHE_TTL_DEFAULT'],
    },
  ],
  exports: ['CacheService', 'REDIS'],
})
export class CacheModule {}
