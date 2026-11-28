import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { User } from './entities/user.entity';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly auth: AuthService,
  ) {}

  async findAll(query: UserQueryDto) {
    const [items, total] = await this.users.findAndCount({
      order: { id: 'ASC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });

    return {
      data: items.map((user) => this.safeUser(user)),
      meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    };
  }

  async findOne(id: number) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found.');
    return this.safeUser(user);
  }

  async create(dto: CreateUserDto) {
    if (await this.users.exists({ where: { username: dto.username } })) {
      throw new ConflictException('Username is already registered.');
    }

    const user = this.users.create({
      ...dto,
      password: await bcrypt.hash(dto.password, 12),
    });
    await this.users.save(user);
    return this.auth.login({ username: dto.username, password: dto.password });
  }

  async update(id: number, dto: UpdateUserDto) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found.');

    if (dto.username && dto.username !== user.username) {
      const duplicate = await this.users.findOne({ where: { username: dto.username } });
      if (duplicate) throw new ConflictException('Username is already registered.');
    }

    Object.assign(user, dto);
    if (dto.password) user.password = await bcrypt.hash(dto.password, 12);
    return this.safeUser(await this.users.save(user));
  }

  async remove(id: number) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found.');
    await this.users.remove(user);
  }

  private safeUser(user: User) {
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }
}
