import { generateLeadId, LeadEntity } from '@leads-router/common';
import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation } from '@nestjs/swagger';

import { CaptchaGuard } from '../../../captcha/captcha.guard';
import { CAPTCHA_TOKEN_HEADER } from '../../../captcha/captcha-verifier.interface';
import { SuccessHttpResponseDto } from '../../../common/presentation/http/http-response.dto';
import { ApiTooManyRequestsErrorResponse } from '../../../common/presentation/http/swagger-error-response.decorator';
import { ApiSuccessCreatedResponse } from '../../../common/presentation/http/swagger-success-response.decorator';
import { BroadcastLeadUseCase } from '../../application/use-cases/broadcast-lead.use-case';
import { LeadRequestDto } from './dto/lead-request.dto';
import { LeadResponseDto } from './dto/lead-response.dto';
import {
  ApiCaptchaFailedErrorResponse,
  ApiEnqueueFailedErrorResponse,
  ApiLeadValidationErrorResponse,
} from './leads-swagger.decorators';

@Controller({ path: 'leads', version: '1' })
export class LeadsController {
  constructor(private readonly broadcastLeadUseCase: BroadcastLeadUseCase) {}

  @Post()
  @UseGuards(CaptchaGuard)
  @ApiOperation({ summary: 'Рассылает лид по всем доступным каналам' })
  @ApiHeader({
    name: CAPTCHA_TOKEN_HEADER,
    required: false,
    description: 'Токен капчи (обязателен, если на инстансе включён CAPTCHA_PROVIDER != none)',
  })
  @ApiSuccessCreatedResponse(LeadResponseDto, 'Лид принят в очередь доставки по всем каналам')
  @ApiLeadValidationErrorResponse()
  @ApiCaptchaFailedErrorResponse()
  @ApiEnqueueFailedErrorResponse()
  @ApiTooManyRequestsErrorResponse()
  async broadcast(@Body() req: LeadRequestDto): Promise<SuccessHttpResponseDto<LeadResponseDto>> {
    const lead = new LeadEntity(req.id ?? generateLeadId(), req.name, req.contact, req.message);

    await this.broadcastLeadUseCase.execute(lead);
    return SuccessHttpResponseDto.create(LeadResponseDto.from(lead));
  }
}
