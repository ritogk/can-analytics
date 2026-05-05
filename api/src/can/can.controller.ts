import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CanService } from './can.service';
import { getSignalMap } from './signal-map';

@ApiTags('CAN')
@Controller('can')
export class CanController {
  constructor(private readonly canService: CanService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload a new ASC trace file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file'))
  uploadTrace(@UploadedFile() file: Express.Multer.File) {
    const content = file.buffer.toString('utf-8');
    this.canService.loadContent(content, file.originalname);
    return this.canService.getTraceInfo();
  }

  @Get('summary')
  @ApiOperation({ summary: 'Get summary statistics for all CAN IDs' })
  getSummary() {
    return this.canService.getSummary();
  }

  @Get('trace-info')
  @ApiOperation({ summary: 'Get trace file metadata' })
  getTraceInfo() {
    return this.canService.getTraceInfo();
  }

  @Get('signal-map')
  @ApiOperation({ summary: 'Get signal mapping definitions for known CAN IDs' })
  getSignalMap() {
    return getSignalMap();
  }

  @Get('playback')
  @ApiOperation({ summary: 'Get decoded signal playback data at fixed interval' })
  @ApiQuery({ name: 'interval', required: false, description: 'Sample interval in ms (default 50)' })
  getPlayback(@Query('interval') interval?: string) {
    return this.canService.getPlaybackData(interval ? parseInt(interval, 10) : 50);
  }

  @Get('ids/:canId/frames')
  @ApiOperation({ summary: 'Get time-series frames for a specific CAN ID' })
  @ApiParam({ name: 'canId', description: 'CAN ID in decimal or hex (e.g. 342 or 0x156)' })
  @ApiQuery({ name: 'downsample', required: false, description: 'Max number of points to return' })
  getFrames(
    @Param('canId') canIdStr: string,
    @Query('downsample') downsample?: string,
  ) {
    const canId = canIdStr.startsWith('0x')
      ? parseInt(canIdStr, 16)
      : parseInt(canIdStr, 10);
    const maxPoints = downsample ? parseInt(downsample, 10) : undefined;
    return this.canService.getFrames(canId, maxPoints);
  }

  @Get('ids/:canId/bytes')
  @ApiOperation({ summary: 'Get per-byte time-series for a specific CAN ID' })
  @ApiParam({ name: 'canId', description: 'CAN ID in decimal or hex (e.g. 342 or 0x156)' })
  @ApiQuery({ name: 'downsample', required: false, description: 'Max number of points to return' })
  getByteTimeSeries(
    @Param('canId') canIdStr: string,
    @Query('downsample') downsample?: string,
  ) {
    const canId = canIdStr.startsWith('0x')
      ? parseInt(canIdStr, 16)
      : parseInt(canIdStr, 10);
    const maxPoints = downsample ? parseInt(downsample, 10) : undefined;
    return this.canService.getByteTimeSeries(canId, maxPoints);
  }
}
