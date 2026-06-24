import {
  IsString,
  IsNumber,
  IsOptional,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

class PositionDto {
  @IsNumber()
  @Min(0)
  @Max(1)
  x: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  y: number;
}

export class LinkProductDto {
  @IsString()
  @SanitizePlainText()
  contentId: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  timestamp?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => PositionDto)
  position?: PositionDto;
}

export class UnlinkProductDto {
  @IsString()
  @SanitizePlainText()
  contentId: string;
}
