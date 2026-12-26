import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FoldersRepository } from './folders.repository.js';
import { FoldersService } from './folders.service.js';

describe('FoldersService', () => {
  const repository = { isOwned: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const service = new FoldersService(repository as unknown as FoldersRepository);

  beforeEach(() => vi.resetAllMocks());

  it('rejects a folder that is unknown or belongs to someone else', async () => {
    repository.isOwned.mockResolvedValue(false);
    await expect(service.assertOwned('u', 'f')).rejects.toThrow(BadRequestException);
  });

  it('checks the parent folder before creating a subfolder', async () => {
    repository.isOwned.mockResolvedValue(false);
    await expect(service.create('u', 'x', 'p')).rejects.toThrow(BadRequestException);
  });

  it('answers 404 when renaming or deleting a folder the user does not have', async () => {
    repository.update.mockResolvedValue(null);
    repository.delete.mockResolvedValue(false);
    await expect(service.update('u', 'f', { name: 'x' })).rejects.toThrow(NotFoundException);
    await expect(service.delete('u', 'f')).rejects.toThrow(NotFoundException);
  });
});
