import { IsNumber, IsOptional, Min } from 'class-validator';

export class SetLowStockThresholdDto {
  /**
   * The low stock threshold value.
   * When inventory falls at or below this number, an alert is triggered.
   * Set to null/undefined to disable low stock alerts.
   * Must be >= 0 if provided.
   */
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'آستانه موجودی کم نمی‌تواند منفی باشد' })
  threshold?: number;
}
