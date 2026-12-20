import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { AdminGuard, GatewayGuard } from './gateway-auth';

function mockContext(headers: Record<string, string | undefined>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('Products GatewayAuth guards', () => {
  const originalKey = process.env.INTERNAL_API_KEY;

  beforeEach(() => {
    process.env.INTERNAL_API_KEY = 'secret-gateway-key';
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.INTERNAL_API_KEY;
    else process.env.INTERNAL_API_KEY = originalKey;
  });

  it('GatewayGuard allows valid internal key and rejects missing/wrong key', () => {
    const guard = new GatewayGuard();
    expect(guard.canActivate(mockContext({ 'x-api-key': 'secret-gateway-key' }))).toBe(true);
    expect(() => guard.canActivate(mockContext({}))).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(mockContext({ 'x-api-key': 'wrong' }))).toThrow(UnauthorizedException);
  });

  it('AdminGuard requires admin role and blocks guests and customers', () => {
    const guard = new AdminGuard();
    expect(() =>
      guard.canActivate(mockContext({ 'x-api-key': 'secret-gateway-key' })),
    ).toThrow(UnauthorizedException);

    expect(() =>
      guard.canActivate(
        mockContext({
          'x-api-key': 'secret-gateway-key',
          'x-user-id': 'u1',
          'x-user-role': 'customer',
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(
      guard.canActivate(
        mockContext({
          'x-api-key': 'secret-gateway-key',
          'x-user-id': 'admin-1',
          'x-user-role': 'admin',
        }),
      ),
    ).toBe(true);
  });
});
