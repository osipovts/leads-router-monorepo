import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';

import { SuccessHttpResponseDto } from '../../../common/presentation/http/http-response.dto';
import { QUEUE_PORT, QueuePort } from '../../application/ports/queue.port';

/**
 * Проверка готовности для healthcheck контейнера: gateway жив, пока может ставить лиды в очередь.
 * Лимит запросов не применяется: он сам ходит в Redis, а проверка опрашивается постоянно.
 */
@ApiExcludeController()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(@Inject(QUEUE_PORT) private readonly queue: QueuePort) {}

  @Get()
  check(): SuccessHttpResponseDto<{ status: 'ok' }> {
    if (!this.queue.isReady()) {
      throw new ServiceUnavailableException('Queue service is temporarily unavailable');
    }

    return SuccessHttpResponseDto.create({ status: 'ok' });
  }
}
