import { Module } from '@nestjs/common';
import { CanController } from './can.controller';
import { CanService } from './can.service';

@Module({
  controllers: [CanController],
  providers: [CanService],
})
export class CanModule {}
