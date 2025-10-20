import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import * as Joi from 'joi';

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      validationSchema: Joi.object({
        DATABASE_URL: Joi.string().uri().allow('').optional(),
        JWT_SECRET: Joi.string().default('change-me'),
        JWT_EXPIRES_IN: Joi.alternatives()
          .try(Joi.string(), Joi.number())
          .default('1d'),
        PORT: Joi.number().default(4000),
        WEB_ORIGIN: Joi.string().default('http://localhost:3000'),
        REDIS_URL: Joi.string().uri().allow('').optional(),
        THROTTLE_TTL_MS: Joi.number().default(60000),
        THROTTLE_LIMIT: Joi.number().default(300),
      }),
    }),
  ],
  exports: [NestConfigModule],
})
export class ConfigModule {}
