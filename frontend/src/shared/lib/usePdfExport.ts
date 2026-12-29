import { useMutation } from '@tanstack/react-query';
import { downloadBlob } from './downloadBlob';

interface PdfExport<TInput> {
  /** Asks the server for the PDF. */
  fetchPdf: (input: TInput) => Promise<Blob>;
  /** The file name to save it under when the browser will not open a tab. */
  fileName: (input: TInput) => string;
}

/**
 * Makes a PDF and shows it in a new tab, in the browser's own PDF viewer,
 * where it can be read, printed or saved.
 *
 * Browsers only let a page open a tab while handling a click, and the PDF
 * takes a while to make. So `run` opens the tab straight away, with a
 * "Preparing" note in it, and puts the PDF in it once it arrives. If the tab
 * is blocked, the PDF is downloaded instead; if making it fails, the tab
 * closes and the error is shown where the button is.
 */
export function usePdfExport<TInput>({ fetchPdf, fileName }: PdfExport<TInput>) {
  const mutation = useMutation({
    mutationFn: ({ input }: { input: TInput; tab: Window | null }) => fetchPdf(input),
    onSuccess: (pdf, { input, tab }) => {
      if (tab && !tab.closed) showIn(tab, pdf);
      else downloadBlob(pdf, fileName(input));
    },
    onError: (_error, { tab }) => tab?.close(),
  });

  /** Call from the click itself. `onDone` runs once the PDF is showing. */
  const run = (input: TInput, onDone?: () => void) => {
    mutation.mutate({ input, tab: openWaitingTab() }, { onSuccess: () => onDone?.() });
  };

  return { run, isPending: mutation.isPending, isError: mutation.isError, error: mutation.error };
}

function openWaitingTab(): Window | null {
  const tab = window.open('', '_blank');
  if (!tab) return null;
  // The tab will only ever show our own PDF; it has no business with this page.
  tab.opener = null;
  tab.document.title = 'Preparing PDF…';
  tab.document.body.style.font = '16px system-ui, sans-serif';
  tab.document.body.textContent = 'Preparing the PDF…';
  return tab;
}

function showIn(tab: Window, pdf: Blob): void {
  // The address stays valid until this page closes, so the viewer can still save or print it later.
  tab.location.href = URL.createObjectURL(pdf.type === 'application/pdf' ? pdf : new Blob([pdf], { type: 'application/pdf' }));
}
