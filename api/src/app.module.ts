import { Module } from '@nestjs/common';
import { CanModule } from './can/can.module';

@Module({
  imports: [CanModule],
})
export class AppModule {}
