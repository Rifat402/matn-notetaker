import { errorMessage } from '../lib/errorMessage';
import styles from './StatusMessage.module.css';

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <p className={styles.status} role="status">
      <span className={styles.spinner} aria-hidden="true" /> {label}
    </p>
  );
}

export function ErrorMessage({ error }: { error: unknown }) {
  return (
    <p className={styles.error} role="alert">
      {errorMessage(error)}
    </p>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className={styles.empty}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
