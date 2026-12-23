import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { RedisModule } from './common/redis/redis.module';
import { env } from './config/env';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { DestinationsModule } from './modules/destinations/destinations.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { ServicesModule } from './modules/services/services.module';
import { TransportModule } from './modules/transport/transport.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: env.THROTTLE_TTL_MS,
        limit: env.THROTTLE_LIMIT,
      },
    ]),
    DatabaseModule,
    RedisModule,
    RealtimeModule,
    AuthModule,
    DestinationsModule,
    TransportModule,
    ServicesModule,
    AssistantModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
