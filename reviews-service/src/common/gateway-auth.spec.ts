import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { GatewayGuard, LoggedInGuard, isGatewayKey, userFromHeaders } from './gateway-auth.js';

// INTERNAL_API_KEY is set to "test-internal-key" in vitest.config.ts
const contextFor = (headers: Record<string, string>) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as unknown as ExecutionContext;

describe('gateway headers', () => {
  it('accepts only the exact internal key', () => {
    expect(isGatewayKey('test-internal-key')).toBe(true);
    expect(isGatewayKey('test-internal-kex')).toBe(false);
    expect(isGatewayKey(undefined)).toBe(false);
  });

  it('reads a URI-encoded name, and any unknown role is customer', () => {
    const user = userFromHeaders({ 'x-user-id': 'u1', 'x-user-name': encodeURIComponent('منى علي'), 'x-user-role': 'superuser' });
    expect(user).toEqual({ id: 'u1', email: '', name: 'منى علي', role: 'customer' });
  });

  it('GatewayGuard lets guests in, LoggedInGuard does not, and both refuse a request with no key', () => {
    const guest = contextFor({ 'x-api-key': 'test-internal-key' });
    expect(new GatewayGuard().canActivate(guest)).toBe(true);
    expect(() => new LoggedInGuard().canActivate(guest)).toThrow(UnauthorizedException);

    const noKey = contextFor({ 'x-user-id': 'u1' });
    expect(() => new GatewayGuard().canActivate(noKey)).toThrow(UnauthorizedException);
    expect(() => new LoggedInGuard().canActivate(noKey)).toThrow(UnauthorizedException);
  });
});
