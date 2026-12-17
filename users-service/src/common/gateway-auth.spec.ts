import { isGatewayKey, userFromHeaders } from './gateway-auth.js';

// INTERNAL_API_KEY is set to "test-internal-key" in vitest.config.ts
describe('gateway headers', () => {
  it('accepts only the exact internal key', () => {
    expect(isGatewayKey('test-internal-key')).toBe(true);
    expect(isGatewayKey('test-internal-kex')).toBe(false);
    expect(isGatewayKey('')).toBe(false);
    expect(isGatewayKey(undefined)).toBe(false);
  });

  it('reads the user the gateway sends, with a URI-encoded name', () => {
    const user = userFromHeaders({
      'x-user-id': 'u1',
      'x-user-email': 'mona@msa.edu',
      'x-user-name': encodeURIComponent('منى علي'),
      'x-user-role': 'admin',
    });
    expect(user).toEqual({ id: 'u1', email: 'mona@msa.edu', name: 'منى علي', role: 'admin' });
  });

  it('is a guest when there is no x-user-id, and any unknown role is customer', () => {
    expect(userFromHeaders({})).toBeNull();
    expect(userFromHeaders({ 'x-user-id': 'u1', 'x-user-role': 'superuser' })?.role).toBe('customer');
  });
});
