import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { user } from '../../test/fixtures';
import { recordBodies, useSessionAs } from '../../test/handlers';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

describe('Signing in', () => {
  beforeEach(() => server.use(http.get('/api/shelf', () => HttpResponse.json([]))));

  it('sends visitors to sign in, then back to where they were going', async () => {
    useSessionAs(null);
    const { bodies, capture } = recordBodies();
    server.use(
      http.post('/api/auth/sign-in', async ({ request }) => {
        await capture(request);
        return HttpResponse.json(user);
      }),
    );
    const { user: actor, router } = renderApp('/notes');
    expect(await screen.findByRole('heading', { name: 'Sign in to your notebook' })).toBeInTheDocument();

    await actor.type(screen.getByLabelText('Email'), 'talib@example.com');
    await actor.type(screen.getByLabelText('Password'), 'correct horse battery');
    server.use(http.get('/api/annotations', () => HttpResponse.json({ items: [], nextCursor: null })));
    await actor.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/notes'));
    expect(bodies).toEqual([{ email: 'talib@example.com', password: 'correct horse battery' }]);
  });

  it('shows the server message when the password is wrong', async () => {
    useSessionAs(null);
    server.use(
      http.post('/api/auth/sign-in', () =>
        HttpResponse.json({ statusCode: 401, message: 'Invalid email or password' }, { status: 401 }),
      ),
    );
    const { user: actor } = renderApp('/sign-in');
    await actor.type(await screen.findByLabelText('Email'), 'talib@example.com');
    await actor.type(screen.getByLabelText('Password'), 'wrong');
    await actor.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('registers a new student with a name', async () => {
    useSessionAs(null);
    const { bodies, capture } = recordBodies();
    server.use(
      http.post('/api/auth/register', async ({ request }) => {
        await capture(request);
        return HttpResponse.json(user, { status: 201 });
      }),
    );
    const { user: actor, router } = renderApp('/register');
    await actor.type(await screen.findByLabelText('Name'), 'Talib');
    await actor.type(screen.getByLabelText('Email'), 'talib@example.com');
    await actor.type(screen.getByLabelText('Password'), 'correct horse battery');
    await actor.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(bodies[0]).toMatchObject({ displayName: 'Talib' });
  });

  it('signs out and returns to the sign-in page', async () => {
    let signedIn = true;
    server.use(
      http.get('/api/auth/me', () =>
        signedIn ? HttpResponse.json(user) : HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
      ),
      http.post('/api/auth/sign-out', () => {
        signedIn = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user: actor, router } = renderApp('/');
    await actor.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(await screen.findByRole('heading', { name: 'Sign in to your notebook' })).toBeInTheDocument();
  });
});
