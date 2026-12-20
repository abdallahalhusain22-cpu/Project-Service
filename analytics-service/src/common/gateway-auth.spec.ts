import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { AdminGuard, GatewayGuard, ServiceGuard } from './gateway-auth.js';

// Both secrets are set in vitest.config.ts
const KEY = { 'x-api-key': 'test-internal-key' };
const contextFor = (headers: Record<string, string>) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as unknown as ExecutionContext;

describe('guards', () => {
  it('GatewayGuard lets guests in, but not a request that skips the gateway', () => {
    expect(new GatewayGuard().canActivate(contextFor(KEY))).toBe(true);
    expect(() => new GatewayGuard().canActivate(contextFor({}))).toThrow(UnauthorizedException);
  });

  it('AdminGuard: guest 401, customer 403, admin in', () => {
    const guard = new AdminGuard();
    expect(() => guard.canActivate(contextFor(KEY))).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(contextFor({ ...KEY, 'x-user-id': 'u1', 'x-user-role': 'customer' }))).toThrow(ForbiddenException);
    expect(guard.canActivate(contextFor({ ...KEY, 'x-user-id': 'u9', 'x-user-role': 'admin' }))).toBe(true);
  });

  it('ServiceGuard refuses a browser request that came through the gateway, even from an admin', () => {
    const guard = new ServiceGuard();
    expect(() => guard.canActivate(contextFor({ ...KEY, 'x-user-id': 'u9', 'x-user-role': 'admin' }))).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(contextFor({ ...KEY, 'x-service-secret': 'wrong' }))).toThrow(UnauthorizedException);
    expect(guard.canActivate(contextFor({ ...KEY, 'x-service-secret': 'test-analytics-secret' }))).toBe(true);
  });
});
