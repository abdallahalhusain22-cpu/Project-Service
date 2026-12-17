import type { Role } from '../users/user.schema.js';

// What is inside every token. The API Gateway reads the same fields and forwards them
// to the other services as headers: x-user-id, x-user-email, x-user-name, x-user-role.
export type JwtPayload = {
  sub: string; // user id
  email: string;
  name: string;
  role: Role;
};
