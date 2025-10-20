import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { AdminController } from './admin.controller';

@Module({
  controllers: [HealthController, AdminController],
})
export class HealthModule {}
