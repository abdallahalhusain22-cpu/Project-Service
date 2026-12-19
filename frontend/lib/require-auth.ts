import { redirect } from 'next/navigation';
import { getServerToken } from './auth-server';

export async function requireServerToken(nextPath: string): Promise<string> {
  const token = await getServerToken();
  if (!token) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return token;
}