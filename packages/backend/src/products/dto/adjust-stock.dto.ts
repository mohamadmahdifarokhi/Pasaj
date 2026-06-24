import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Min, NotEquals } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';
import { InventoryChangeReason } from '../../schemas/inventory-change.schema';

export class AdjustStockDto {
  /**
   * Positive to add stock, negative to remove stock.
   * Must not be zero.
   */
  @IsNumber()
  @NotEquals(0, { message: 'تغییر موجودی نمی‌تواند صفر باشد' })
  delta: number;

  @IsOptional()
  @IsEnum(['manual_adjustment', 'sale', 'return', 'restock', 'correction', 'initial'])
  reason?: InventoryChangeReason;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  note?: string;
}

export class SetStockDto {
  /**
   * Absolute quantity to set. Must be >= 0.
   */
  @IsNumber()
  quantity: number;

  @IsOptional()
  @IsEnum(['manual_adjustment', 'sale', 'return', 'restock', 'correction', 'initial'])
  reason?: InventoryChangeReason;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  note?: string;
}

export class EnableTrackingDto {
  /**
   * Initial stock quantity. Must be >= 0.
   */
  @IsNumber()
  initialQuantity: number;

  @IsOptional()
  @IsNumber()
  lowStockThreshold?: number;
}

export class ProcessSaleDto {
  /**
   * Number of items sold. Must be a positive integer.
   */
  @IsInt({ message: 'تعداد فروش باید عدد صحیح باشد' })
  @Min(1, { message: 'تعداد فروش باید بیشتر از صفر باشد' })
  quantity: number;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  note?: string;
}

export class ProcessReturnDto {
  /**
   * Number of items returned. Must be a positive integer.
   */
  @IsInt({ message: 'تعداد مرجوعی باید عدد صحیح باشد' })
  @Min(1, { message: 'تعداد مرجوعی باید بیشتر از صفر باشد' })
  quantity: number;

  @IsOptional()
  @IsString()
  @SanitizePlainText()
  note?: string;
}
