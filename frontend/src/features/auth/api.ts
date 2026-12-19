import type { RegisterInput, SignInInput, UserDto } from '@matn/contracts';
import { apiRequest, isUnauthorized } from '../../shared/api/http';

/** The signed-in user, or null for a visitor. */
export async function fetchSession(): Promise<UserDto | null> {
  try {
    return await apiRequest<UserDto>('/auth/me');
  } catch (error) {
    if (isUnauthorized(error)) return null;
    throw error;
  }
}

export const signIn = (input: SignInInput) =>
  apiRequest<UserDto>('/auth/sign-in', { method: 'POST', body: input });

export const register = (input: RegisterInput) =>
  apiRequest<UserDto>('/auth/register', { method: 'POST', body: input });

export const signOut = () => apiRequest<void>('/auth/sign-out', { method: 'POST' });
