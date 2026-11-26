import { IsEnum, IsOptional } from 'class-validator';
import { PaymentMethod } from '../../common/enums/payment-method.enum';

export class UpdateSaleDto {
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;
}
