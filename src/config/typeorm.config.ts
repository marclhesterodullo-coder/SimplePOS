import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Category } from '../categories/entities/category.entity';
import { Product } from '../products/entities/product.entity';
import { SaleItem } from '../sales/entities/sale-item.entity';
import { Sale } from '../sales/entities/sale.entity';
import { User } from '../users/entities/user.entity';

export function typeOrmOptions(config: ConfigService): TypeOrmModuleOptions {
  return {
    type: 'mysql',
    host: config.get<string>('DB_HOST', 'localhost'),
    port: Number(config.get<string>('DB_PORT', '3306')),
    username: config.get<string>('DB_USERNAME', 'root'),
    password: config.get<string>('DB_PASSWORD', ''),
    database: config.get<string>('DB_DATABASE', 'simple_pos'),
    entities: [User, Category, Product, Sale, SaleItem],
    synchronize:
      config.get<string>('DB_SYNCHRONIZE', 'false') === 'true' &&
      config.get<string>('NODE_ENV', 'development') !== 'production',
    logging: config.get<string>('NODE_ENV', 'development') === 'development',
  };
}
