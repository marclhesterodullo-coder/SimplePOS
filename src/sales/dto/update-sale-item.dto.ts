import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class UpdateSaleItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}
