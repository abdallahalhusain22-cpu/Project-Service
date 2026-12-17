import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// Collection "profiles" in the users database.
// auth-service owns login data (email, password). This service owns the profile.
// A profile is created the first time a logged-in user reaches this service:
// id, name, email and role come from the token (x-user-* headers from the gateway).
@Schema({ collection: 'profiles', timestamps: true, versionKey: false })
export class Profile {
  @Prop({ type: String, required: true, unique: true })
  userId: string;

  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: String, required: true })
  email: string;

  @Prop({ type: String, enum: ['customer', 'admin'], default: 'customer' })
  role: string;

  // Fields the user edits on /profile
  @Prop({ type: String, default: '' })
  phone: string;

  @Prop({ type: String, default: '' })
  faculty: string;

  @Prop({ type: String, default: '' })
  bio: string;

  @Prop({ type: Date, default: null })
  lastSeenAt: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type ProfileDocument = HydratedDocument<Profile>;
export const ProfileSchema = SchemaFactory.createForClass(Profile);

// What the owner sees on /profile
export type MyProfile = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  faculty: string;
  bio: string;
  createdAt?: Date;
  lastSeenAt: Date | null;
};

// What everyone sees on /users: no email, no phone
export type PublicProfile = { id: string; name: string; role: string; faculty: string; bio: string; createdAt?: Date; lastSeenAt: Date | null };

export function toMyProfile(p: Profile): MyProfile {
  return {
    id: p.userId, name: p.name, email: p.email, role: p.role, phone: p.phone,
    faculty: p.faculty, bio: p.bio, createdAt: p.createdAt, lastSeenAt: p.lastSeenAt,
  };
}

export function toPublicProfile(p: Profile): PublicProfile {
  return { id: p.userId, name: p.name, role: p.role, faculty: p.faculty, bio: p.bio, createdAt: p.createdAt, lastSeenAt: p.lastSeenAt };
}
