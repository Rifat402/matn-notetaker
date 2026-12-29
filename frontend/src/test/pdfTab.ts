import { vi } from 'vitest';

/**
 * Stands in for the tab a PDF export opens: window.open answers with a fake
 * tab whose address the test can read, and blob addresses get a fixed name.
 */
export function fakePdfTab() {
  const tab = {
    closed: false,
    opener: window as Window | null,
    document: document.implementation.createHTMLDocument(''),
    location: { href: '' },
    close: vi.fn(),
  };
  const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:pdf'), revokeObjectURL: vi.fn() }));
  return {
    tab,
    open,
    restore: () => {
      open.mockRestore();
      vi.unstubAllGlobals();
    },
  };
}
