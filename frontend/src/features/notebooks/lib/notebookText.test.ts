import { fileNameFor } from './notebookText';

describe('fileNameFor', () => {
  it('keeps Arabic and removes characters files cannot hold', () => {
    expect(fileNameFor('فوائد: الطهارة/المياه?')).toBe('فوائد الطهارةالمياه');
    expect(fileNameFor(' :: ')).toBe('notebook');
  });
});
