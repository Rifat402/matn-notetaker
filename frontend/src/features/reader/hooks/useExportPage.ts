import { useMutation } from '@tanstack/react-query';
import { downloadBlob } from '../../../shared/lib/downloadBlob';
import { downloadNotesPdf } from '../../notes/api';

/** Downloads one page of a book as a PDF, laid out with its marks and margin notes. */
export function useExportPage() {
  return useMutation({
    mutationFn: ({ bookId, pageIndex }: { bookId: string; pageIndex: number }) =>
      downloadNotesPdf({ bookId, pageIndex, layout: 'pages' }),
    onSuccess: (pdf, { pageIndex }) => {
      const date = new Date().toISOString().slice(0, 10);
      downloadBlob(pdf, `matn-page-${pageIndex}-${date}.pdf`);
    },
  });
}
