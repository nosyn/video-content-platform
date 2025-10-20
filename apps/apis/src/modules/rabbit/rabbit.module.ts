import { Global, Module } from '@nestjs/common';
import { RabbitService } from './rabbit.service';
import { ConfigModule } from '../config/config.module';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [RabbitService],
  exports: [RabbitService],
})
export class RabbitModule {}
