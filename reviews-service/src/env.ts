// Loads .env (locally) before anything reads process.env. Online, the host sets the variables.
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return value;
}

function url(name: string, fallback: string): string {
  return (process.env[name] || fallback).replace(/\/+$/, '');
}

export const env = {
  port: Number(process.env.PORT ?? 4011),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/campus_reviews',
  // Same value as the API Gateway. Every request from the gateway carries it in x-api-key.
  internalApiKey: required('INTERNAL_API_KEY'),
  productsUrl: url('PRODUCTS_SERVICE_URL', 'http://localhost:4003'),
  analyticsUrl: url('ANALYTICS_SERVICE_URL', 'http://localhost:4012'),
  // Optional: without it reviews still work, only the live dashboard is not told about them.
  analyticsSecret: process.env.ANALYTICS_SERVICE_SECRET ?? '',
};
