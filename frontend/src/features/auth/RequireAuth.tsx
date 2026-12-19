import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorMessage, Spinner } from '../../shared/ui/StatusMessage';
import { useSession } from './hooks';

/** Renders the signed-in part of the app, or sends visitors to sign in and back. */
export function RequireAuth() {
  const session = useSession();
  const location = useLocation();
  if (session.isPending) return <Spinner />;
  if (session.isError) return <ErrorMessage error={session.error} />;
  if (!session.data) {
    return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}
