import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({ order: { createdAt: 'DESC' } });
  }

  async create(userData: Partial<CreateUserDto>): Promise<User> {
    if (userData.email) {
      userData.email = userData.email.toLowerCase();
    }
    if (userData.password) {
      userData.password = await bcrypt.hash(userData.password, 10);
    }
    if (!userData.role) {
      userData.role = UserRole.USER;
    }
    const user = this.usersRepository.create(userData);
    return this.usersRepository.save(user);
  }

  findOne(id: number) {
    return this.usersRepository.findOne({
      where: { id },
      relations: ['listsOwned', 'memberOfLists'],
    });
  }

  async update(id: number, data: Partial<UpdateUserDto>) {
    if (data.email) {
      data.email = data.email.toLowerCase();
    }
    await this.usersRepository.update(id, data);
    return this.findOne(id);
  }

  async remove(id: number) {
    await this.usersRepository.delete(id);
    return { delete: true };
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email: email.toLowerCase() } });
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect(['user.password', 'user.refreshTokenHash'])
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
  }

  async findByIdWithRefreshToken(id: number): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect(['user.refreshTokenHash'])
      .where('user.id = :id', { id })
      .getOne();
  }

  async updateRefreshTokenHash(userId: number, hash: string | null) {
    await this.usersRepository.update(userId, {
      refreshTokenHash: hash,
    });
  }

  async promoteToAdmin(userId: number) {
    await this.usersRepository.update(userId, { role: UserRole.ADMIN });
    return this.findOne(userId);
  }
}
