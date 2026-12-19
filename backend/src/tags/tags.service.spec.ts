import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TagsRepository } from './tags.repository.js';
import { TagsService } from './tags.service.js';

describe('TagsService', () => {
  const repository = { countOwned: vi.fn(), rename: vi.fn(), delete: vi.fn() };
  const service = new TagsService(repository as unknown as TagsRepository);

  beforeEach(() => vi.resetAllMocks());

  it('accepts tag ids the user owns, counting duplicates once', async () => {
    repository.countOwned.mockResolvedValue(1);
    await expect(service.assertOwned('u', ['t1', 't1'])).resolves.toBeUndefined();
    expect(repository.countOwned).toHaveBeenCalledWith('u', ['t1']);
  });

  it('rejects ids that are unknown or belong to someone else', async () => {
    repository.countOwned.mockResolvedValue(1);
    await expect(service.assertOwned('u', ['t1', 't2'])).rejects.toThrow(BadRequestException);
  });

  it('answers 404 when renaming or deleting a tag the user does not have', async () => {
    repository.rename.mockResolvedValue(null);
    repository.delete.mockResolvedValue(false);
    await expect(service.rename('u', 't', 'x')).rejects.toThrow(NotFoundException);
    await expect(service.delete('u', 't')).rejects.toThrow(NotFoundException);
  });
});
