import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { usePdfExport } from './usePdfExport';

function renderExport(fetchPdf: () => Promise<Blob>) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  return renderHook(() => usePdfExport({ fetchPdf, fileName: () => 'notes.pdf' }), { wrapper });
}

describe('usePdfExport', () => {
  afterEach(() => vi.restoreAllMocks());

  it('downloads the PDF instead when the browser blocks the tab', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:pdf'), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const onDone = vi.fn();
    const { result } = renderExport(async () => new Blob(['%PDF'], { type: 'application/pdf' }));
    act(() => result.current.run(undefined, onDone));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('notes.pdf');
    expect(onDone).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
