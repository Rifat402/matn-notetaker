import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useSessionAs } from '../test/handlers';
import { renderApp } from '../test/render';
import { server } from '../test/server';

describe('The header', () => {
  beforeEach(() => useSessionAs());

  it('takes the student back to the shelf from the logo', async () => {
    server.use(
      http.get('/api/shelf', () => HttpResponse.json([])),
      http.get('/api/annotations', () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    const { user, router } = renderApp('/notes');
    await user.click(await screen.findByRole('link', { name: 'Matn Notetaker, back to your shelf' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});
