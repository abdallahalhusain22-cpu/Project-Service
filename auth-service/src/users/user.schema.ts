import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type Role = 'customer' | 'agent' | 'admin';

// Collection "users" in the auth database. Only this service reads it.
@Schema({ collection: 'users', timestamps: true, versionKey: false })
export class User {
  @Prop({ type: String, required: true, trim: true, maxlength: 60 })
  name: string;

  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  email: string;

  // bcrypt hash, never the password itself. select:false keeps it out of normal queries.
  @Prop({ type: String, required: true, select: false })
  passwordHash: string;

  @Prop({ type: String, required: true, enum: ['customer', 'agent', 'admin'], default: 'customer' })
  role: Role;

  createdAt?: Date;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);

// What the API returns: never the hash.
export type PublicUser = { id: string; name: string; email: string; role: Role; createdAt?: Date };

export function toPublicUser(user: UserDocument): PublicUser {
  return { id: user.id as string, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
}
