import { NavLink, Outlet } from 'react-router';
import { useSession, useSignOut } from '../features/auth/hooks';
import { Button } from '../shared/ui/Button';
import styles from './AppLayout.module.css';

/** The chrome around the shelf and notes pages. The reader brings its own. */
export function AppLayout() {
  const session = useSession();
  const signOut = useSignOut();
  return (
    <>
      <header className={`${styles.header} no-print`}>
        <span className={styles.brand}>
          <span lang="ar">مَتْن</span> Notetaker
        </span>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Shelf
          </NavLink>
          <NavLink to="/notes">Notes</NavLink>
        </nav>
        <div className={styles.user}>
          <span>{session.data?.displayName}</span>
          <Button variant="ghost" onClick={() => signOut.mutate()}>
            Sign out
          </Button>
        </div>
      </header>
      <Outlet />
    </>
  );
}
