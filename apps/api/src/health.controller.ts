import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RedisService } from './common/redis/redis.service';
import { DatabaseService } from './database/database.service';

@ApiTags('Health')
@Controller()
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  @Get('health')
  health() {
    return { status: 'ok', service: 'sarthak-kumbh-api', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  async ready() {
    const [dbOk, redisOk] = await Promise.all([this.db.healthCheck(), this.redis.healthCheck()]);
    return {
      status: dbOk ? 'ready' : 'degraded',
      postgres: dbOk ? 'up' : 'down',
      redis: redisOk ? 'up' : 'down',
    };
  }
}
