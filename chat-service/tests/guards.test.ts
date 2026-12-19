import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  authenticateSocket,
  GatewayUserGuard,
  isGatewayKey,
  userFromHeaders,
} from '../src/guards/gateway-user.guard.js';
import { InternalApiKeyGuard } from '../src/guards/internal-api-key.guard.js';

function makeHttpContext(headers: Record<string, unknown>) {
  const req: Record<string, unknown> = { headers };
  const ctx = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
  return { ctx, req };
}

function makeWsContext(
  headers: Record<string, unknown>,
  data: Record<string, unknown> = {},
) {
  const client = { handshake: { headers }, data };
  const ctx = {
    getType: () => 'ws',
    switchToWs: () => ({
      getClient: () => client,
    }),
  } as unknown as ExecutionContext;
  return { ctx, client };
}

describe('gateway-user.guard', () => {
  const originalKey = process.env.INTERNAL_API_KEY;
  const guard = new GatewayUserGuard();

  beforeEach(() => {
    process.env.INTERNAL_API_KEY = 'gateway-secret-key';
  });

  afterEach(() => {
    process.env.INTERNAL_API_KEY = originalKey;
  });

  it('validates INTERNAL_API_KEY with timing-safe comparison', () => {
    expect(isGatewayKey('gateway-secret-key')).toBe(true);
    expect(isGatewayKey('wrong-key')).toBe(false);
    expect(isGatewayKey('gateway-secret-key-extra')).toBe(false);
    expect(isGatewayKey(undefined)).toBe(false);
  });

  it('parses gateway headers, normalizes roles, and falls back on malformed URI names', () => {
    expect(
      userFromHeaders({
        'x-user-id': 'u-1',
        'x-user-email': 'agent@msa.edu',
        'x-user-name': encodeURIComponent('Nadia Hassan'),
        'x-user-role': 'agent',
      }),
    ).toEqual({
      id: 'u-1',
      email: 'agent@msa.edu',
      name: 'Nadia Hassan',
      role: 'agent',
    });

    expect(
      userFromHeaders({
        'x-user-id': 'u-2',
        'x-user-name': '%E0%A4%A',
        'x-user-role': 'superuser',
      }),
    ).toEqual({
      id: 'u-2',
      email: '',
      name: '%E0%A4%A',
      role: 'customer',
    });

    expect(userFromHeaders({ 'x-user-email': 'no-id@msa.edu' })).toBeNull();
    expect(userFromHeaders(undefined)).toBeNull();
  });

  it('authenticates valid Socket.IO handshakes and rejects missing keys', () => {
    const validSocket = {
      handshake: {
        headers: {
          'x-api-key': 'gateway-secret-key',
          'x-user-id': 'u-3',
          'x-user-email': 'admin@msa.edu',
          'x-user-name': 'Admin',
          'x-user-role': 'admin',
        },
      },
    };
    expect(authenticateSocket(validSocket as never)).toEqual({
      id: 'u-3',
      email: 'admin@msa.edu',
      name: 'Admin',
      role: 'admin',
    });

    const invalidSocket = {
      handshake: {
        headers: { 'x-user-id': 'u-3', 'x-user-role': 'admin' },
      },
    };
    expect(authenticateSocket(invalidSocket as never)).toBeNull();
  });

  it('enforces HTTP GatewayUserGuard checks and attaches req.user', () => {
    expect(() => guard.canActivate(makeHttpContext({}).ctx)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.canActivate(
        makeHttpContext({ 'x-api-key': 'gateway-secret-key' }).ctx,
      ),
    ).toThrow(UnauthorizedException);

    const { ctx, req } = makeHttpContext({
      'x-api-key': 'gateway-secret-key',
      'x-user-id': 'u-4',
      'x-user-email': 'student@msa.edu',
      'x-user-name': 'Student',
      'x-user-role': 'customer',
    });
    expect(guard.canActivate(ctx)).toBe(true);
    expect(req.user).toEqual({
      id: 'u-4',
      email: 'student@msa.edu',
      name: 'Student',
      role: 'customer',
    });
  });

  it('supports WS GatewayUserGuard using pre-attached client.data.user or handshake', () => {
    const preAuthed = makeWsContext({}, {
      user: { id: 'u-5', email: 'a@msa.edu', name: 'A', role: 'agent' },
    });
    expect(guard.canActivate(preAuthed.ctx)).toBe(true);

    const fromHandshake = makeWsContext({
      'x-api-key': 'gateway-secret-key',
      'x-user-id': 'u-6',
      'x-user-email': 'b@msa.edu',
      'x-user-name': 'B',
      'x-user-role': 'customer',
    });
    expect(guard.canActivate(fromHandshake.ctx)).toBe(true);
    expect(fromHandshake.client.data.user).toMatchObject({ id: 'u-6' });

    expect(() => guard.canActivate(makeWsContext({}).ctx)).toThrow(
      UnauthorizedException,
    );
  });
});

describe('InternalApiKeyGuard', () => {
  const originalKey = process.env.INTERNAL_API_KEY;
  const guard = new InternalApiKeyGuard();

  afterEach(() => {
    process.env.INTERNAL_API_KEY = originalKey;
  });

  it('allows requests through when INTERNAL_API_KEY is unset', () => {
    delete process.env.INTERNAL_API_KEY;
    expect(guard.canActivate(makeHttpContext({}).ctx)).toBe(true);
  });

  it('checks x-api-key on HTTP and WS contexts (including array headers)', () => {
    process.env.INTERNAL_API_KEY = 'internal-key';

    expect(
      guard.canActivate(
        makeHttpContext({ 'x-api-key': ['internal-key', 'other'] }).ctx,
      ),
    ).toBe(true);
    expect(
      guard.canActivate(makeWsContext({ 'x-api-key': 'internal-key' }).ctx),
    ).toBe(true);

    expect(() =>
      guard.canActivate(makeHttpContext({ 'x-api-key': 'wrong' }).ctx),
    ).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(makeWsContext({}).ctx)).toThrow(
      UnauthorizedException,
    );
  });
});