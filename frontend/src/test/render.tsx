import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../app/routes';
import { useReaderStore } from '../features/reader/readerStore';
import { DialogsProvider } from '../shared/ui/dialogs/DialogsProvider';

/** Renders the whole app at a URL, with a fresh cache and the reader preferences reset. */
export function renderApp(url: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  useReaderStore.setState({ tool: 'select', color: 'yellow', fontScale: 1, tocOpen: false, activeAnnotationId: null });
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  const user = userEvent.setup();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <DialogsProvider>
        <RouterProvider router={router} />
      </DialogsProvider>
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient, user };
}
