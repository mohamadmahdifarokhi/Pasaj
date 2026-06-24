import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WatermarkService } from './watermark.service';
import { User, UserSchema } from '../schemas/user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
    ]),
  ],
  providers: [WatermarkService],
  exports: [WatermarkService],
})
export class WatermarkModule {}
