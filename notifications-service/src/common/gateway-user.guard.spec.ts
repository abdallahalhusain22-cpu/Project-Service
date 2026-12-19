
import {
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import { jest } from '@jest/globals';

import {
  GatewayUserGuard,
  isGatewayKey,
  userFromHeaders,
} from './gateway-user.guard';

describe('GatewayUserGuard', () => {
  let guard: GatewayUserGuard;
  let originalApiKey: string | undefined;

  const createContext = (
    headers: Record<string, unknown>,
  ) => {
    const request = {
      headers,
      user: undefined,
    };

    const context = {
      switchToHttp: jest.fn(() => ({
        getRequest: jest.fn(() => request),
      })),
    } as unknown as ExecutionContext;

    return { context, request };
  };

  beforeEach(() => {
    originalApiKey = process.env.INTERNAL_API_KEY;

    process.env.INTERNAL_API_KEY = 'test-api-key';

    guard = new GatewayUserGuard();
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.INTERNAL_API_KEY;
    } else {
      process.env.INTERNAL_API_KEY = originalApiKey;
    }

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should accept a valid API key', () => {
    expect(isGatewayKey('test-api-key')).toBe(true);
  });

  it('should reject an invalid API key', () => {
    expect(isGatewayKey('wrong-key')).toBe(false);
  });

  it('should reject an invalid key of the same length', () => {
    expect(isGatewayKey('fake-api-key')).toBe(false);
  });

  it('should reject missing or invalid API key types', () => {
    expect(isGatewayKey(undefined)).toBe(false);
    expect(isGatewayKey(null)).toBe(false);
    expect(isGatewayKey('')).toBe(false);
    expect(isGatewayKey(123)).toBe(false);
    expect(isGatewayKey(['test-api-key'])).toBe(false);
  });

  it('should reject keys when server configuration is missing', () => {
    delete process.env.INTERNAL_API_KEY;

    expect(isGatewayKey('test-api-key')).toBe(false);
  });

  it('should extract authenticated customer information', () => {
    const user = userFromHeaders({
      'x-user-id': 'user-001',
      'x-user-email': 'test@example.com',
      'x-user-name': 'Test%20User',
      'x-user-role': 'customer',
    });

    expect(user).toEqual({
      id: 'user-001',
      email: 'test@example.com',
      name: 'Test User',
      role: 'customer',
    });
  });

  it('should extract admin role correctly', () => {
    const user = userFromHeaders({
      'x-user-id': 'admin-001',
      'x-user-role': 'admin',
    });

    expect(user?.role).toBe('admin');
  });

  it('should default unknown roles to customer', () => {
    const user = userFromHeaders({
      'x-user-id': 'user-001',
      'x-user-role': 'unknown',
    });

    expect(user?.role).toBe('customer');
  });

  it('should reject missing or invalid user IDs', () => {
    expect(userFromHeaders({})).toBeNull();

    expect(
      userFromHeaders({
        'x-user-id': '',
      }),
    ).toBeNull();

    expect(
      userFromHeaders({
        'x-user-id': 123,
      }),
    ).toBeNull();
  });

  it('should reject requests with an invalid API key', () => {
    const { context, request } = createContext({
      'x-api-key': 'wrong-key',
      'x-user-id': 'user-001',
    });

    expect(() =>
      guard.canActivate(context),
    ).toThrow(UnauthorizedException);

    expect(request.user).toBeUndefined();
  });

  it('should reject requests with a missing API key', () => {
    const { context } = createContext({
      'x-user-id': 'user-001',
    });

    expect(() =>
      guard.canActivate(context),
    ).toThrow(
      'Call this service through the API Gateway',
    );
  });

  it('should reject unauthenticated requests', () => {
    const { context, request } = createContext({
      'x-api-key': 'test-api-key',
    });

    expect(() =>
      guard.canActivate(context),
    ).toThrow('Login required');

    expect(request.user).toBeUndefined();
  });

  it('should accept authenticated requests and attach user data', () => {
    const { context, request } = createContext({
      'x-api-key': 'test-api-key',
      'x-user-id': 'user-001',
      'x-user-email': 'test@example.com',
      'x-user-name': 'Test%20User',
      'x-user-role': 'customer',
    });

    expect(guard.canActivate(context)).toBe(true);

    expect(request.user).toEqual({
      id: 'user-001',
      email: 'test@example.com',
      name: 'Test User',
      role: 'customer',
    });
  });

  it('should reject requests when server API key is missing', () => {
    delete process.env.INTERNAL_API_KEY;

    const { context } = createContext({
      'x-api-key': 'test-api-key',
      'x-user-id': 'user-001',
    });

    expect(() =>
      guard.canActivate(context),
    ).toThrow(UnauthorizedException);
  });

  // Additional Security Tests

  it('should reject whitespace-only user IDs', () => {
    expect(
      userFromHeaders({
        'x-user-id': '   ',
      }),
    ).toBeNull();
  });

  it('should reject malformed URL-encoded names', () => {
    expect(
      userFromHeaders({
        'x-user-id': 'user-001',
        'x-user-name': '%E0%A4%A',
      }),
    ).toBeNull();

    expect(
      userFromHeaders({
        'x-user-id': 'user-001',
        'x-user-name': '%ZZ',
      }),
    ).toBeNull();
  });

  it('should reject invalid name header types', () => {
    expect(
      userFromHeaders({
        'x-user-id': 'user-001',
        'x-user-name': 123,
      }),
    ).toBeNull();

    expect(
      userFromHeaders({
        'x-user-id': 'user-001',
        'x-user-name': ['Test User'],
      }),
    ).toBeNull();
  });

  it('should reject invalid email header types', () => {
    expect(
      userFromHeaders({
        'x-user-id': 'user-001',
        'x-user-email': 123,
      }),
    ).toBeNull();

    expect(
      userFromHeaders({
        'x-user-id': 'user-001',
        'x-user-email': ['test@example.com'],
      }),
    ).toBeNull();
  });

  it('should correctly decode Unicode user names', () => {
    const name = 'مازن هلال';

    const user = userFromHeaders({
      'x-user-id': 'user-001',
      'x-user-name': encodeURIComponent(name),
    });

    expect(user?.name).toBe(name);
  });

  it('should reject malformed names without throwing URIError', () => {
    const { context, request } = createContext({
      'x-api-key': 'test-api-key',
      'x-user-id': 'user-001',
      'x-user-name': '%ZZ',
    });

    expect(() =>
      guard.canActivate(context),
    ).toThrow(UnauthorizedException);

    expect(request.user).toBeUndefined();
  });
});
