import { renderNotebookMarkdown } from '@matn/contracts';
import { useDeferredValue, useMemo, type MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import styles from './MarkdownPreview.module.css';

/**
 * The notebook as it reads, rendered by the same code as its PDF. That
 * renderer never lets raw HTML through, so setting its output is safe. It
 * follows the typing a moment behind, so long notebooks stay quick to type in.
 * Links into the library open in the app, like any of its own links.
 */
export function MarkdownPreview({ text }: { text: string }) {
  const deferred = useDeferredValue(text);
  const html = useMemo(() => renderNotebookMarkdown(deferred), [deferred]);
  const navigate = useNavigate();

  const followLibraryLink = (event: MouseEvent) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[data-internal]');
    // Ctrl/⌘-click and middle-click keep their usual meaning: open in a new tab.
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void navigate(link.getAttribute('href')!);
  };
  return (
    <section className={styles.preview} aria-label="Preview">
      {deferred.trim() ? (
        <div className={styles.content} onClick={followLibraryLink} dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className={styles.empty}>Nothing written yet.</p>
      )}
    </section>
  );
}
