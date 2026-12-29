import { usePdfExport } from '../../../shared/lib/usePdfExport';
import { downloadNotesPdf } from '../../notes/api';

/** Opens one page of a book as a PDF in a new tab, laid out with its marks and margin notes. */
export function useExportPage() {
  return usePdfExport({
    fetchPdf: ({ bookId, pageIndex }: { bookId: string; pageIndex: number }) =>
      downloadNotesPdf({ bookId, pageIndex, layout: 'pages' }),
    fileName: ({ pageIndex }) => `matn-page-${pageIndex}-${new Date().toISOString().slice(0, 10)}.pdf`,
  });
}
