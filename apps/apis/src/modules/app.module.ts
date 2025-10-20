import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { VideosModule } from './videos/videos.module';
import { PrismaService } from './prisma/prisma.service';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { CacheModule } from './cache/cache.module';
// import { ThrottlerModule } from './throttler/throttler.module';
import { RabbitModule } from './rabbit/rabbit.module';

@Module({
  imports: [
    ConfigModule,
    HealthModule,
    UsersModule,
    AuthModule,
    VideosModule,
    CacheModule,
    RabbitModule,
    // ThrottlerModule,
  ],
  providers: [PrismaService],
})
export class AppModule {}
