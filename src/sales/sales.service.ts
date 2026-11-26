import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UserRole } from '../common/enums/role.enum';
import { AuthenticatedUser } from '../common/interfaces/authenticated-request.interface';
import { User } from '../users/entities/user.entity';
import { Product } from '../products/entities/product.entity';
import { CreateSaleDto } from './dto/create-sale.dto';
import { CreateSaleItemDto } from './dto/create-sale-item.dto';
import { SaleQueryDto } from './dto/sale-query.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { UpdateSaleItemDto } from './dto/update-sale-item.dto';
import { SaleItem } from './entities/sale-item.entity';
import { Sale } from './entities/sale.entity';
import { PaymentMethod } from '../common/enums/payment-method.enum';

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale) private readonly sales: Repository<Sale>,
    @InjectRepository(SaleItem) private readonly saleItems: Repository<SaleItem>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: SaleQueryDto) {
    const builder = this.sales
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.user', 'user')
      .orderBy('sale.saleDate', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    if (query.userId) builder.andWhere('sale.user_id = :userId', { userId: query.userId });
    if (query.startDate) builder.andWhere('sale.saleDate >= :startDate', { startDate: query.startDate });
    if (query.endDate) builder.andWhere('sale.saleDate <= :endDate', { endDate: query.endDate });

    const [data, total] = await builder.getManyAndCount();
    return {
      data: data.map((sale) => this.presentSale(sale)),
      meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    };
  }

  async findOne(id: number) {
    const sale = await this.sales.findOne({
      where: { id },
      relations: { user: true, saleItems: { product: true } },
    });
    if (!sale) throw new NotFoundException('Sale not found.');
    return this.presentSale(sale);
  }

  async create(dto: CreateSaleDto, currentUser: AuthenticatedUser) {
    const userId = dto.userId ?? currentUser.id;
    if (dto.userId && currentUser.role !== UserRole.OWNER) {
      throw new ForbiddenException('Only the owner can create a sale for another user.');
    }
    if (!(await this.users.exists({ where: { id: userId } }))) {
      throw new NotFoundException('User not found.');
    }

    const sale = this.sales.create({
      userId,
      paymentMethod: dto.paymentMethod ?? PaymentMethod.CASH,
      totalAmount: '0.00',
      saleDate: new Date(),
    });
    return this.presentSale(await this.sales.save(sale));
  }

  async update(id: number, dto: UpdateSaleDto) {
    const sale = await this.sales.findOne({ where: { id } });
    if (!sale) throw new NotFoundException('Sale not found.');
    Object.assign(sale, dto);
    return this.presentSale(await this.sales.save(sale));
  }

  async findItems(saleId: number) {
    await this.ensureSale(saleId);
    return this.saleItems.find({
      where: { saleId },
      relations: { product: true },
      order: { id: 'ASC' },
    });
  }

  async findItem(id: number) {
    const item = await this.saleItems.findOne({ where: { id }, relations: { product: true, sale: true } });
    if (!item) throw new NotFoundException('Sale item not found.');
    return item;
  }

  async addItem(saleId: number, dto: CreateSaleItemDto) {
    return this.dataSource.transaction(async (manager) => {
      const sale = await manager.findOne(Sale, { where: { id: saleId } });
      if (!sale) throw new NotFoundException('Sale not found.');

      const product = await manager.findOne(Product, { where: { id: dto.productId } });
      if (!product) throw new NotFoundException('Product not found.');
      if (product.stockQuantity < dto.quantity) {
        throw new ConflictException(`Insufficient stock for ${product.productName}.`);
      }

      const unitPrice = Number(product.price);
      const subtotal = unitPrice * dto.quantity;
      const item = manager.create(SaleItem, {
        saleId,
        productId: dto.productId,
        quantity: dto.quantity,
        unitPrice: unitPrice.toFixed(2),
        subtotal: subtotal.toFixed(2),
      });

      product.stockQuantity -= dto.quantity;
      sale.totalAmount = (Number(sale.totalAmount) + subtotal).toFixed(2);
      await manager.save(product);
      await manager.save(sale);
      return manager.save(item);
    });
  }

  async updateItem(id: number, dto: UpdateSaleItemDto) {
    return this.dataSource.transaction(async (manager) => {
      const item = await manager.findOne(SaleItem, { where: { id }, relations: { sale: true, product: true } });
      if (!item) throw new NotFoundException('Sale item not found.');

      const difference = dto.quantity - item.quantity;
      if (difference > 0 && item.product.stockQuantity < difference) {
        throw new ConflictException(`Insufficient stock for ${item.product.productName}.`);
      }

      item.product.stockQuantity -= difference;
      item.quantity = dto.quantity;
      item.subtotal = (Number(item.unitPrice) * dto.quantity).toFixed(2);
      item.sale.totalAmount = (
        Number(item.sale.totalAmount) + Number(item.unitPrice) * difference
      ).toFixed(2);
      await manager.save(item.product);
      await manager.save(item.sale);
      return manager.save(item);
    });
  }

  async removeItem(id: number) {
    return this.dataSource.transaction(async (manager) => {
      const item = await manager.findOne(SaleItem, { where: { id }, relations: { sale: true, product: true } });
      if (!item) throw new NotFoundException('Sale item not found.');
      item.product.stockQuantity += item.quantity;
      item.sale.totalAmount = Math.max(0, Number(item.sale.totalAmount) - Number(item.subtotal)).toFixed(2);
      await manager.save(item.product);
      await manager.save(item.sale);
      await manager.remove(item);
    });
  }

  private async ensureSale(id: number) {
    if (!(await this.sales.exists({ where: { id } }))) throw new NotFoundException('Sale not found.');
  }

  private presentSale(sale: Sale) {
    return {
      id: sale.id,
      userId: sale.userId,
      user: sale.user
        ? { id: sale.user.id, fullName: sale.user.fullName, username: sale.user.username, role: sale.user.role }
        : undefined,
      saleDate: sale.saleDate,
      totalAmount: Number(sale.totalAmount),
      paymentMethod: sale.paymentMethod,
      saleItems: sale.saleItems?.map((item) => ({
        id: item.id,
        saleId: item.saleId,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        subtotal: Number(item.subtotal),
        product: item.product,
      })),
    };
  }
}
