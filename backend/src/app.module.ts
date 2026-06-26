import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PipelineModule } from './pipeline/pipeline.module';

@Module({
  imports: [
    ScheduleModule.forRoot(), // enables @Cron decorators for background workers
    PipelineModule,
  ],
})
export class AppModule {}
