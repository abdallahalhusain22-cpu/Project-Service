import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { GatewayUser } from '../common/gateway-auth.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import { Profile, toMyProfile, toPublicProfile, type MyProfile, type PublicProfile } from './profile.schema.js';

const LIST_LIMIT = 200;

@Injectable()
export class UsersService {
  constructor(@InjectModel(Profile.name) private readonly profiles: Model<Profile>) {}

  // Creates the profile on first visit and keeps name, email and role in step with the token.
  async sync(user: GatewayUser, extra: Partial<Pick<Profile, 'lastSeenAt'>> = {}): Promise<Profile> {
    const profile = await this.profiles
      .findOneAndUpdate(
        { userId: user.id },
        { $set: { name: user.name, email: user.email, role: user.role, ...extra } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      )
      .lean();
    return profile!;
  }

  async getMe(user: GatewayUser): Promise<MyProfile> {
    return toMyProfile(await this.sync(user));
  }

  async updateMe(user: GatewayUser, dto: UpdateProfileDto): Promise<MyProfile> {
    await this.sync(user);
    const changes = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const profile = await this.profiles
      .findOneAndUpdate({ userId: user.id }, { $set: changes }, { returnDocument: 'after', runValidators: true })
      .lean();
    return toMyProfile(profile!);
  }

  // Newest members first
  async list(): Promise<PublicProfile[]> {
    const profiles = await this.profiles.find().sort({ createdAt: -1 }).limit(LIST_LIMIT).lean();
    return profiles.map(toPublicProfile);
  }

  async findOne(userId: string): Promise<PublicProfile> {
    const profile = await this.profiles.findOne({ userId }).lean();
    if (!profile) throw new NotFoundException('User not found');
    return toPublicProfile(profile);
  }

  async markSeen(userId: string): Promise<void> {
    await this.profiles.updateOne({ userId }, { $set: { lastSeenAt: new Date() } });
  }
}
