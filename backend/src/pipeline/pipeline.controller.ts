// ============================================================
// Pillar 1: Strict Request Boundary
// The controller is intentionally thin — routing + validation only.
// No business logic, no DB calls. Delegates entirely to PipelineService.
// ============================================================

import {
  Controller, Post, Get, Body, HttpCode, HttpStatus, Logger,
} from '@nestjs/common';
import { PipelineService } from './pipeline.service';
import { CreatePipelineJobDto } from './create-pipeline-job.dto';
import { PipelineJob, PipelineMetrics } from '../../../shared/interfaces';

@Controller('api/pipeline')
export class PipelineController {
  private readonly logger = new Logger(PipelineController.name);

  constructor(private readonly service: PipelineService) {}

  // Single job ingestion (e.g. from a webhook)
  @Post('jobs')
  @HttpCode(HttpStatus.CREATED)
  async enqueue(@Body() body: CreatePipelineJobDto): Promise<PipelineJob> {
    this.logger.log(`Ingesting job from source: ${body.source}`);
    return this.service.enqueue(body);
  }

  // Bulk ingestion (e.g. from a batch file or stream flush)
  @Post('jobs/batch')
  @HttpCode(HttpStatus.CREATED)
  async enqueueBatch(@Body() body: CreatePipelineJobDto[]): Promise<PipelineJob[]> {
    this.logger.log(`Batch ingestion: ${body.length} jobs`);
    return this.service.enqueueBatch(body);
  }

  // Aggregated metrics for the React dashboard panel
  @Get('metrics')
  async getMetrics(): Promise<PipelineMetrics> {
    return this.service.getMetrics();
  }
}
