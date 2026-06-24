import { IsArray, ValidateNested, ArrayMaxSize, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { InitiateUploadDto } from './initiate-upload.dto';

/**
 * DTO for initiating batch upload
 * Requirements: 3.8 (Batch upload support)
 */
export class InitiateBatchUploadDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one file must be provided' })
  @ArrayMaxSize(50, { message: 'Maximum 50 files can be uploaded in a batch' })
  @ValidateNested({ each: true })
  @Type(() => InitiateUploadDto)
  files: InitiateUploadDto[];
}
