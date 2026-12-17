// Loads .env (locally) before anything reads process.env. Online, the host sets the variables.
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4001),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/campus_auth',
  // Shared with the API Gateway, which checks every token with the same secret.
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  // Emails that get the "admin" role when they register (comma separated).
  adminEmails: (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};
