import {
  IsBoolean,
  IsNumber,
  IsOptional,
  Min,
  ValidateIf,
} from 'class-validator';

export class UpdateInventoryDto {
  @IsBoolean()
  tracked: boolean;

  /**
   * Required when tracked is true. Must be >= 0.
   */
  @ValidateIf((o) => o.tracked === true)
  @IsNumber()
  @Min(0)
  quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  lowStockThreshold?: number;

  @IsBoolean()
  allowBackorder: boolean;
}
