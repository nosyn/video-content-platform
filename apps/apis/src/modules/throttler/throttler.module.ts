import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ThrottlerModule as BaseThrottlerModule } from '@nestjs/throttler';
import Redis from 'ioredis';
import { ThrottlerGuard } from './throttler.guard';

@Module({
  imports: [
    BaseThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const redisUrl = configService.get<string>('REDIS_URL') as string;
        const throttleTtlMs = Number(configService.get<number>('THROTTLE_TTL_MS') ?? 60000);
        const throttleLimit = Number(configService.get<number>('THROTTLE_LIMIT') ?? 300);

        return {
          throttlers:[{
            name: 'global',
            ttl: throttleTtlMs,
            limit: throttleLimit,
          }],
          storage: new ThrottlerStorageRedisService(
            new Redis(redisUrl, {
              connectTimeout: 5000,
              keyPrefix: 'throttler:',
              retryStrategy: (times) => Math.min(times * 50, 2000),
            }),
          )
        };
      },
    }),
  ],
  providers: [
    Reflector,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class ThrottlerModule {}
