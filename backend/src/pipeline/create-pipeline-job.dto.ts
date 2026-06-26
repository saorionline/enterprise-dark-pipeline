// ============================================================
// Pillar 1: Predictable Domain Architecture
// class-validator decorators enforce the shared contract at
// runtime. NestJS rejects malformed payloads before they reach
// the service layer — no defensive checks polluting business logic.
// ============================================================

import { IsString, IsIn, IsNotEmpty, MaxLength, IsInt, Min, Max } from 'class-validator';
import { CreatePipelineJobDto as ICreatePipelineJobDto } from '../../../shared/interfaces';

export class CreatePipelineJobDto implements ICreatePipelineJobDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['webhook', 'batch', 'stream', 'manual'])
  source: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  payload: string;

  @IsInt()
  @Min(1)
  @Max(3)
  priority: 1 | 2 | 3;
}
