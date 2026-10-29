import { serializeLiveEventData } from '../serializers/serialize-live-event.js';
import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../../users/guards/session.guard.js';
import type { AuthenticatedRequest } from '../../users/interfaces/authenticated-request.js';
import { NotificationsService } from '../services/notifications.service.js';
import { NotificationQueryDto } from '../dtos/notification-query.dto.js';
import { MarkNotificationDto } from '../dtos/mark-notification.dto.js';
import type { Response } from 'express';
import { liveEvents } from '../services/live-events.js';

@Controller('notifications')
@UseGuards(SessionGuard)
export class NotificationsController {
  constructor(
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
  ) {}

  @ApiOperation({ operationId: 'NotificationsController_list' })
  @Get()
  list(
    @Req() request: AuthenticatedRequest,
    @Query() input: NotificationQueryDto,
  ) {
    return this.notifications.list(request.actor, input);
  }

  @ApiOperation({ operationId: 'NotificationsController_summary' })
  @Get('summary')
  summary(@Req() request: AuthenticatedRequest) {
    return this.notifications.summary(request.actor);
  }

  @ApiOperation({ operationId: 'NotificationsController_update' })
  @Patch(':id')
  async mark(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: MarkNotificationDto,
  ) {
    await this.notifications.mark(request.actor, id, input.action);
    return { updated: true };
  }

  @ApiOperation({ operationId: 'NotificationsController_events' })
  @Get('events')
  events(
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ): void {
    response.setHeader('Content-Type', 'text/event-stream');
    response.setHeader('Cache-Control', 'no-cache');
    response.setHeader('Connection', 'keep-alive');
    response.flushHeaders();
    const stream = liveEvents(() =>
      this.notifications.reconcile(request.actor),
    ).subscribe({
      next: (event) => {
        if (event.comment) {
          response.write(`: ${event.comment}\n\n`);
          return;
        }
        response.write(
          `id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(serializeLiveEventData(event.data))}\n\n`,
        );
      },
      error: () => response.end(),
      complete: () => response.end(),
    });
    response.once('close', () => stream.unsubscribe());
  }
}
