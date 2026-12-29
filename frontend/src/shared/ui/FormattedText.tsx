import { parseNoteMarkup } from '@matn/contracts';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

/**
 * Note text with its **bold**, *italic* and __underline__ markers shown as
 * formatting, and its links to the library as links.
 */
export function FormattedText({ text }: { text: string }) {
  return (
    <>
      {parseNoteMarkup(text).map((run, index) => {
        let content: ReactNode = run.text;
        if (run.underline) content = <u>{content}</u>;
        if (run.italic) content = <em>{content}</em>;
        if (run.bold) content = <strong>{content}</strong>;
        if (run.href) {
          content = (
            // Following the link must not also open the note it sits in for editing.
            <Link to={run.href} className="library-link" onClick={(event) => event.stopPropagation()}>
              {content}
            </Link>
          );
        }
        return <span key={index}>{content}</span>;
      })}
    </>
  );
}
