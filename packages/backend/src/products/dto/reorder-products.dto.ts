import { IsArray, IsString, ArrayNotEmpty } from 'class-validator';
import { SanitizePlainText } from '../../utils/sanitize.decorator';

export class ReorderProductsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @SanitizePlainText()
  productIds: string[];
}
