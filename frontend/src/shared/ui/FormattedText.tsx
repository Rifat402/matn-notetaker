import { parseNoteMarkup } from '@matn/contracts';
import type { ReactNode } from 'react';

/** Note text with its **bold**, *italic* and __underline__ markers shown as formatting. */
export function FormattedText({ text }: { text: string }) {
  return (
    <>
      {parseNoteMarkup(text).map((run, index) => {
        let content: ReactNode = run.text;
        if (run.underline) content = <u>{content}</u>;
        if (run.italic) content = <em>{content}</em>;
        if (run.bold) content = <strong>{content}</strong>;
        return <span key={index}>{content}</span>;
      })}
    </>
  );
}
