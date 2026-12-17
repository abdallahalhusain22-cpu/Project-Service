import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
import { env } from '../env.js';
import { User, toPublicUser, type PublicUser, type UserDocument } from '../users/user.schema.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { JwtPayload } from './jwt-payload.js';

export type AuthResult = { user: PublicUser; accessToken: string; expiresIn: string };

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly jwt: JwtService,
  ) {}

  // A duplicate email is turned into 409 by MongoDuplicateKeyFilter.
  async register(dto: RegisterDto): Promise<AuthResult> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const role = env.adminEmails.includes(dto.email) ? 'admin' : 'customer';
    const user = await this.users.create({ name: dto.name, email: dto.email, passwordHash, role });
    return this.issueToken(user);
  }

  // Same message for "no such email" and "wrong password", so nobody can test which emails exist.
  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.users.findOne({ email: dto.email }).select('+passwordHash');
    const ok = user ? await bcrypt.compare(dto.password, user.passwordHash) : false;
    if (!user || !ok) throw new UnauthorizedException('Wrong email or password');
    return this.issueToken(user);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return toPublicUser(user);
  }

  private async issueToken(user: UserDocument): Promise<AuthResult> {
    const payload: JwtPayload = { sub: user.id as string, email: user.email, name: user.name, role: user.role };
    const accessToken = await this.jwt.signAsync(payload);
    return { user: toPublicUser(user), accessToken, expiresIn: env.jwtExpiresIn };
  }
}
