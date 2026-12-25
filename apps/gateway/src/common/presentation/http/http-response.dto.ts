import { Layer, Module, SerializedException } from '@leads-router/common';
import { ApiProperty } from '@nestjs/swagger';

// Base response
export abstract class HttpResponseDto {
  @ApiProperty({ type: Boolean })
  abstract success: boolean;
}

// Success response
export class SuccessHttpResponseDto<T extends object> extends HttpResponseDto {
  @ApiProperty({ enum: [true], example: true })
  override success = true;

  @ApiProperty({ type: Object })
  declare data: T;

  static create<T extends object>(data: T): SuccessHttpResponseDto<T> {
    return {
      success: true,
      data,
    };
  }
}

// Error response
export class ErrorDto implements SerializedException {
  @ApiProperty({ enum: Module })
  declare module: Module;

  @ApiProperty({ enum: Layer })
  declare layer: Layer;

  @ApiProperty()
  declare error: string;

  @ApiProperty()
  declare message: string;

  @ApiProperty({ required: false })
  declare details?: Record<string, unknown>;
}

export class ErrorHttpResponseDto<T extends ErrorDto> extends HttpResponseDto {
  @ApiProperty({ enum: [false], example: false })
  override success = false;

  @ApiProperty({ type: Object })
  declare error: T;

  static create<T extends ErrorDto>(error: T): ErrorHttpResponseDto<T> {
    return {
      success: false,
      error,
    };
  }
}
