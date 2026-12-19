import { PasswordHasher } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import { CredentialsService } from './credentials.service.js';

describe('CredentialsService', () => {
  const hasher = new PasswordHasher({ logN: 10 });
  const users = { create: vi.fn(), findCredentials: vi.fn(), updatePasswordHash: vi.fn() };
  const service = new CredentialsService(users as unknown as UsersRepository, hasher);
  const user = { id: 'u1', email: 'a@b.c', displayName: 'A' };

  beforeEach(() => vi.resetAllMocks());

  it('stores a hash, never the password', async () => {
    users.create.mockImplementation(async (input) => ({ ...user, input }));
    await service.register({ email: 'a@b.c', password: 'correct horse battery', displayName: 'A' });
    const stored = users.create.mock.calls[0][0];
    expect(stored.passwordHash).not.toContain('correct horse battery');
    await expect(hasher.verify('correct horse battery', stored.passwordHash)).resolves.toBe(true);
  });

  it('returns the user for the right password', async () => {
    users.findCredentials.mockResolvedValue({ user, passwordHash: await hasher.hash('right password') });
    await expect(service.verify({ email: 'a@b.c', password: 'right password' })).resolves.toEqual(user);
  });

  it('returns null for a wrong password or an unknown email, checking a hash either way', async () => {
    const verify = vi.spyOn(hasher, 'verify');
    users.findCredentials.mockResolvedValueOnce({ user, passwordHash: await hasher.hash('right password') });
    await expect(service.verify({ email: 'a@b.c', password: 'wrong' })).resolves.toBeNull();
    users.findCredentials.mockResolvedValueOnce(null);
    await expect(service.verify({ email: 'x@b.c', password: 'wrong' })).resolves.toBeNull();
    expect(verify).toHaveBeenCalledTimes(2);
  });
});
