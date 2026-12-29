import { Link, NavLink, Outlet } from 'react-router';
import { useSession, useSignOut } from '../features/auth/hooks';
import { useReviewSummary } from '../features/review/hooks';
import { Button } from '../shared/ui/Button';
import styles from './AppLayout.module.css';

/** The chrome around the shelf, notes and notebook pages. The reader brings its own. */
export function AppLayout() {
  const session = useSession();
  const signOut = useSignOut();
  const review = useReviewSummary();
  const due = review.data?.due ?? 0;
  return (
    <>
      <header className={`${styles.header} no-print`}>
        <Link to="/" className={styles.brand} aria-label="Matn Notetaker, back to your shelf">
          <span lang="ar">مَتْن</span> Notetaker
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Shelf
          </NavLink>
          <NavLink to="/notes">Notes</NavLink>
          <NavLink to="/review" aria-label={due > 0 ? `Review, ${due} ${due === 1 ? 'card' : 'cards'} due` : undefined}>
            Review
            {due > 0 && (
              <span className={styles.badge} aria-hidden="true">
                {due > 99 ? '99+' : due}
              </span>
            )}
          </NavLink>
        </nav>
        <div className={styles.user}>
          <span>{session.data?.displayName}</span>
          <NavLink to="/data" className={styles.dataLink}>
            Your data
          </NavLink>
          <Button variant="ghost" onClick={() => signOut.mutate()}>
            Sign out
          </Button>
        </div>
      </header>
      <Outlet />
    </>
  );
}
