import type { RouteObject } from 'react-router';
import { AuthPage } from '../features/auth/AuthPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { LibraryPage } from '../features/library/LibraryPage';
import { NotesPage } from '../features/notes/NotesPage';
import { ReaderPage } from '../features/reader/ReaderPage';
import { EmptyState } from '../shared/ui/StatusMessage';
import { AppLayout } from './AppLayout';

export const routes: RouteObject[] = [
  { path: '/sign-in', element: <AuthPage mode="sign-in" /> },
  { path: '/register', element: <AuthPage mode="register" /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <LibraryPage /> },
          { path: 'notes', element: <NotesPage /> },
        ],
      },
      { path: 'books/:bookId/pages/:pageIndex', element: <ReaderPage /> },
    ],
  },
  { path: '*', element: <EmptyState title="Page not found" /> },
];
