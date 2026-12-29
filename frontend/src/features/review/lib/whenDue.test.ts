import { whenDue } from './whenDue';

const now = Date.parse('2026-12-28T10:00:00Z');
const at = (ms: number) => new Date(now + ms).toISOString();

describe('whenDue', () => {
  it('says when a card comes due in words', () => {
    expect(whenDue(at(10 * 60_000), now)).toBe('in 10 minutes');
    expect(whenDue(at(3 * 3600_000), now)).toBe('in 3 hours');
    expect(whenDue(at(24 * 3600_000), now)).toBe('tomorrow');
    expect(whenDue(at(5 * 86_400_000), now)).toBe('in 5 days');
    expect(whenDue(at(-60_000), now)).toBe('now');
  });
});
