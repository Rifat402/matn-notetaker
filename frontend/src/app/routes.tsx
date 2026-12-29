import type { RouteObject } from 'react-router';
import { AuthPage } from '../features/auth/AuthPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { LibraryPage } from '../features/library/LibraryPage';
import { NotesPage } from '../features/notes/NotesPage';
import { BookBookmark, ReaderPage } from '../features/reader/ReaderPage';
import { ReviewPage } from '../features/review/ReviewPage';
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
          { path: 'review', element: <ReviewPage /> },
          // Loaded when first opened: it brings the Markdown renderer with it.
          // Loaded when first opened: checking a backup file brings the whole backup schema.
          { path: 'data', lazy: async () => ({ Component: (await import('../features/backup/BackupPage')).BackupPage }) },
          {
            path: 'notebooks/:notebookId',
            lazy: async () => ({ Component: (await import('../features/notebooks/NotebookPage')).NotebookPage }),
          },
        ],
      },
      { path: 'books/:bookId/pages/:pageIndex', element: <ReaderPage /> },
      // A link to a book rather than a page opens it where the student left off.
      { path: 'books/:bookId', element: <BookBookmark /> },
    ],
  },
  { path: '*', element: <EmptyState title="Page not found" /> },
];
