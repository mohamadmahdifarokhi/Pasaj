import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { BackupService } from './backup.service';
import { BackupStorageService } from './backup-storage.service';
import { BackupController } from './backup.controller';
import { Backup, BackupSchema } from '../schemas/backup.schema';
import { ScheduleModule } from '../utils/safe-require';

// eslint-disable-next-line @typescript-eslint/no-require-imports

/**
 * BackupModule — automated database backup management
 *
 * Requirement 22.1: Full database backup every 24 hours
 * Requirement 22.2: Retain daily backups for minimum 30 days
 * Requirement 22.3: Store backups on separate infrastructure from primary servers
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    MongooseModule.forFeature([{ name: Backup.name, schema: BackupSchema }]),
    ConfigModule,
  ],
  controllers: [BackupController],
  providers: [BackupService, BackupStorageService],
  exports: [BackupService, BackupStorageService],
})
export class BackupModule {}
