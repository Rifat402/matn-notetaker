import { http, HttpResponse } from 'msw';
import type { ShamelaLibraryBookDto, UserDto } from '@matn/contracts';
import { server } from './server';
import { user } from './fixtures';

/** The API answers as a signed-in student (or a visitor, with null). */
export function useSessionAs(current: UserDto | null = user) {
  server.use(
    http.get('/api/auth/me', () =>
      current ? HttpResponse.json(current) : HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
    ),
    http.get('/api/tags', () => HttpResponse.json([])),
    http.get('/api/folders', () => HttpResponse.json([])),
    http.get('/api/review/summary', () => HttpResponse.json({ due: 0, total: 0, nextDueAt: null })),
  );
}

/** Records the JSON bodies a handler received, for asserting on what the UI sent. */
export function recordBodies() {
  const bodies: unknown[] = [];
  return { bodies, capture: async (request: Request) => bodies.push(await request.clone().json()) };
}

/** The server's local Shamela library: absent (null) or holding these books, filtered by title. */
export function useShamelaLibrary(books: ShamelaLibraryBookDto[] | null) {
  server.use(
    http.get('/api/shamela/library', ({ request }) => {
      if (!books) return HttpResponse.json({ available: false, items: [] });
      const q = new URL(request.url).searchParams.get('q') ?? '';
      return HttpResponse.json({ available: true, items: books.filter((book) => book.title.includes(q)) });
    }),
  );
}
