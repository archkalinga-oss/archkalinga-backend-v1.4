import { ApiOperation } from '@nestjs/swagger';
import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Database } from '../../database/database.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(Database) private readonly database: Database) {}

  @ApiOperation({ operationId: 'HealthController_live' })
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @ApiOperation({ operationId: 'HealthController_ready' })
  @Get('ready')
  async ready() {
    try {
      await this.database.dataSource.query('select 1');
      return { status: 'ready' };
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}
