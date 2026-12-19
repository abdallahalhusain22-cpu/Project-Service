import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';

// Unit tests with a fake Mongo model (no database needed). JWT_SECRET comes from vitest.config.ts.
function fakeUser(fields: Record<string, unknown>) {
  return { id: 'u1', role: 'customer', createdAt: new Date(), ...fields };
}

function setup() {
  const created: Record<string, unknown>[] = [];
  let stored: ReturnType<typeof fakeUser> | null = null;
  const model = {
    create: vi.fn(async (doc: Record<string, unknown>) => {
      created.push(doc);
      stored = fakeUser(doc);
      return stored;
    }),
    findOne: vi.fn(() => ({ select: async () => stored })),
    findById: vi.fn(async () => stored),
  };
  const jwt = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: '1h' } });
  const service = new AuthService(model as never, jwt);
  return { service, jwt, model, created };
}

describe('AuthService', () => {
  it('register saves a bcrypt hash, not the password, and returns a valid token', async () => {
    const { service, jwt, created } = setup();
    const result = await service.register({ name: 'Mona', email: 'mona@msa.edu', password: 'secret123' });

    expect(created[0].passwordHash).not.toBe('secret123');
    expect(await bcrypt.compare('secret123', created[0].passwordHash as string)).toBe(true);
    expect(result.user).not.toHaveProperty('passwordHash');

    const payload = await jwt.verifyAsync(result.accessToken);
    expect(payload).toMatchObject({ sub: 'u1', email: 'mona@msa.edu', name: 'Mona', role: 'customer' });
  });

  it('register gives the admin role to emails in ADMIN_EMAILS', async () => {
    const { service, created } = setup();
    await service.register({ name: 'Boss', email: 'boss@msa.edu', password: 'secret123' });
    expect(created[0].role).toBe('admin');
  });

  it('login works with the right password', async () => {
    const { service } = setup();
    await service.register({ name: 'Mona', email: 'mona@msa.edu', password: 'secret123' });
    const result = await service.login({ email: 'mona@msa.edu', password: 'secret123' });
    expect(result.accessToken).toBeTypeOf('string');
  });

  it('login refuses a wrong password and an unknown email with the same error', async () => {
    const { service, model } = setup();
    await service.register({ name: 'Mona', email: 'mona@msa.edu', password: 'secret123' });
    await expect(service.login({ email: 'mona@msa.edu', password: 'nope12345' })).rejects.toThrow(
      new UnauthorizedException('Wrong email or password'),
    );
    model.findOne.mockReturnValueOnce({ select: async () => null });
    await expect(service.login({ email: 'x@msa.edu', password: 'secret123' })).rejects.toThrow('Wrong email or password');
  });
});
