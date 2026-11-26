import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthenticatedUser } from '../common/interfaces/authenticated-request.interface';
import { CreateSaleDto } from './dto/create-sale.dto';
import { CreateSaleItemDto } from './dto/create-sale-item.dto';
import { SaleQueryDto } from './dto/sale-query.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { UpdateSaleItemDto } from './dto/update-sale-item.dto';
import { SalesService } from './sales.service';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Get('sales')
  findAll(@Query() query: SaleQueryDto) {
    return this.sales.findAll(query);
  }

  @Get('sales/:saleId')
  findOne(@Param('saleId', ParseIntPipe) saleId: number) {
    return this.sales.findOne(saleId);
  }

  @Post('sales')
  @Roles(UserRole.OWNER, UserRole.CASHIER)
  create(@Body() dto: CreateSaleDto, @CurrentUser() user: AuthenticatedUser) {
    return this.sales.create(dto, user);
  }

  @Patch('sales/:saleId')
  @Roles(UserRole.OWNER)
  update(@Param('saleId', ParseIntPipe) saleId: number, @Body() dto: UpdateSaleDto) {
    return this.sales.update(saleId, dto);
  }

  @Get('sales/:saleId/sale-items')
  findItems(@Param('saleId', ParseIntPipe) saleId: number) {
    return this.sales.findItems(saleId);
  }

  @Post('sales/:saleId/sale-items')
  @Roles(UserRole.OWNER, UserRole.CASHIER)
  addItem(@Param('saleId', ParseIntPipe) saleId: number, @Body() dto: CreateSaleItemDto) {
    return this.sales.addItem(saleId, dto);
  }

  @Get('sale-items/:saleItemId')
  findItem(@Param('saleItemId', ParseIntPipe) saleItemId: number) {
    return this.sales.findItem(saleItemId);
  }

  @Patch('sale-items/:saleItemId')
  @Roles(UserRole.OWNER, UserRole.CASHIER)
  updateItem(@Param('saleItemId', ParseIntPipe) saleItemId: number, @Body() dto: UpdateSaleItemDto) {
    return this.sales.updateItem(saleItemId, dto);
  }

  @Delete('sale-items/:saleItemId')
  @Roles(UserRole.OWNER, UserRole.CASHIER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeItem(@Param('saleItemId', ParseIntPipe) saleItemId: number) {
    await this.sales.removeItem(saleItemId);
  }
}
