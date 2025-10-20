import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { UsersModule } from '../users/users.module';
import { JwtStrategy } from './jwt.strategy';
import { AuthController } from './auth.controller';
import { ConfigModule } from '../config/config.module';
import { ConfigService } from '@nestjs/config';
import type { StringValue } from 'ms';

@Module({
  imports: [
    ConfigModule,
    UsersModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const expiresRaw = (config.get('JWT_EXPIRES_IN') ?? '1d') as
          | string
          | number;
        const expires: number | StringValue =
          typeof expiresRaw === 'number'
            ? expiresRaw
            : (expiresRaw as unknown as StringValue);
        return {
          secret: config.get<string>('JWT_SECRET') ?? 'change-me',
          signOptions: { expiresIn: expires },
        };
      },
    }),
  ],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
