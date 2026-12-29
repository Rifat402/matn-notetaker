import type { NotebookDto, SourceItemDto } from '@matn/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { recordBodies, useSessionAs } from '../../test/handlers';
import { fakePdfTab } from '../../test/pdfTab';
import { renderApp } from '../../test/render';
import { server } from '../../test/server';

const notebook: NotebookDto = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'دفتر الطهارة',
  body: '## المياه\n\n**الماء** طهور',
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-02T10:00:00Z',
};
const fatiha2: SourceItemDto = { kind: 'ayah', surah: 1, ayah: 2, surahName: 'الفاتحة', text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' };

let served = 0;

/**
 * Serves the notebook and records every change saved to it. Each test's copy
 * has its own id, so a save made as one test's page closes cannot reach the next.
 */
function serveNotebook(changes: Partial<NotebookDto> = {}) {
  const { bodies: saves, capture } = recordBodies();
  const start = { ...notebook, ...changes, id: `33333333-3333-4333-8333-${String(++served).padStart(12, '0')}` };
  let current = start;
  server.use(
    http.get(`/api/notebooks/${start.id}`, () => HttpResponse.json(current)),
    http.patch(`/api/notebooks/${start.id}`, async ({ request }) => {
      await capture(request);
      current = { ...current, ...((await request.json()) as Partial<NotebookDto>), updatedAt: new Date().toISOString() };
      return HttpResponse.json(current);
    }),
  );
  return { saves, id: start.id };
}

const editorOf = () => screen.findByRole('textbox', { name: 'Notebook text' }) as Promise<HTMLTextAreaElement>;

describe('A notebook', () => {
  beforeEach(() => useSessionAs());

  it('saves the text by itself after a pause in typing, and previews it', async () => {
    const { saves, id } = serveNotebook();
    const { user } = renderApp(`/notebooks/${id}`);
    const editor = await editorOf();
    expect(within(screen.getByRole('region', { name: 'Preview' })).getByRole('heading', { name: 'المياه' })).toBeInTheDocument();

    await user.type(editor, '\n\n> قال');
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes');
    await waitFor(() => expect(saves).toEqual([{ body: `${notebook.body}\n\n> قال` }]), { timeout: 3000 });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved'));
    expect(screen.getByRole('region', { name: 'Preview' }).querySelector('blockquote')).toHaveTextContent('قال');
  });

  it('formats from the toolbar: headings, lists and the same bold, italic and underline as notes', async () => {
    const { id } = serveNotebook({ body: '' });
    const { user } = renderApp(`/notebooks/${id}`);
    const editor = await editorOf();
    await user.type(editor, 'باب');
    await user.click(screen.getByRole('button', { name: 'Heading' }));
    expect(editor).toHaveValue('## باب');
    await user.type(editor, '{End}\n');
    await user.click(screen.getByRole('button', { name: 'Bulleted list' }));
    await user.click(screen.getByRole('button', { name: 'Underline' }));
    await user.keyboard('مهم');
    expect(editor).toHaveValue('## باب\n- __مهم__');
    const preview = screen.getByRole('region', { name: 'Preview' });
    await waitFor(() => expect(preview.querySelector('li u')).toHaveTextContent('مهم'));
  });

  it('quotes an ayah with the \\ command panel', async () => {
    const { id } = serveNotebook({ body: '' });
    server.use(http.get('/api/sources/quran/lookup', () => HttpResponse.json([fatiha2])));
    const { user } = renderApp(`/notebooks/${id}`);
    const editor = await editorOf();
    await user.type(editor, 'قال تعالى: \\quran.1:2');
    const option = await screen.findByRole('option', { name: /الفاتحة 1:2/ });
    await user.click(option);
    expect(editor).toHaveValue(`قال تعالى: ﴿${fatiha2.text}﴾ [الفاتحة: 2]`);
  });

  it('saves what was typed before exporting the PDF', async () => {
    const { saves, id } = serveNotebook();
    let exported = false;
    server.use(
      http.get(`/api/exports/notebooks/${id}`, () => {
        exported = saves.length > 0;
        return new HttpResponse(new Blob(['%PDF']), { headers: { 'Content-Type': 'application/pdf' } });
      }),
    );
    const pdfTab = fakePdfTab();
    try {
      const { user } = renderApp(`/notebooks/${id}`);
      await user.type(await editorOf(), ' جدا');
      await user.click(screen.getByRole('button', { name: 'Export PDF' }));
      expect(pdfTab.open).toHaveBeenCalledWith('', '_blank');
      await waitFor(() => expect(pdfTab.tab.location.href).toBe('blob:pdf'));
      expect(exported).toBe(true);
    } finally {
      pdfTab.restore();
    }
  });

  it('follows a link into the library from the preview, inside the app', async () => {
    const bookId = '11111111-1111-4111-8111-111111111111';
    const { id } = serveNotebook({ body: `انظر [الشرح، صفحة 2](/books/${bookId}/pages/2) و[موقع](https://example.com)` });
    server.use(http.get(`/api/books/${bookId}`, () => new HttpResponse(null, { status: 404 })));
    const { user, router } = renderApp(`/notebooks/${id}`);
    await editorOf();
    const preview = screen.getByRole('region', { name: 'Preview' });
    expect(within(preview).getByRole('link', { name: 'موقع' })).toHaveAttribute('target', '_blank');
    await user.click(within(preview).getByRole('link', { name: 'الشرح، صفحة 2' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/books/${bookId}/pages/2`));
  });

  it('switches between writing, side by side and the preview alone, and remembers the choice', async () => {
    const { id } = serveNotebook();
    const { user, unmount } = renderApp(`/notebooks/${id}`);
    const editor = await editorOf();
    const view = (name: string) => within(screen.getByRole('group', { name: 'View' })).getByRole('button', { name });
    expect(view('Side by side')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: 'Preview' })).toBeInTheDocument();

    await user.click(view('Preview'));
    expect(view('Preview')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: 'Preview' })).toBeInTheDocument();
    expect(editor).not.toBeVisible();

    await user.click(view('Write'));
    expect(editor).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Preview' })).not.toBeInTheDocument();

    unmount();
    renderApp(`/notebooks/${id}`);
    await editorOf();
    expect(view('Write')).toHaveAttribute('aria-pressed', 'true');
  });

  it('renames the notebook in place', async () => {
    const { saves, id } = serveNotebook();
    const { user } = renderApp(`/notebooks/${id}`);
    const title = await screen.findByRole('textbox', { name: 'Notebook title' });
    await user.clear(title);
    await user.type(title, 'دفتر المياه{Enter}');
    await waitFor(() => expect(saves).toEqual([{ title: 'دفتر المياه' }]));
  });

  it('deletes the notebook after asking, and goes back to the shelf', async () => {
    const { id } = serveNotebook();
    let deleted = false;
    server.use(
      http.get('/api/shelf', () => HttpResponse.json([])),
      http.delete(`/api/notebooks/${id}`, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router } = renderApp(`/notebooks/${id}`);
    await user.click(await screen.findByRole('button', { name: `Actions for ${notebook.title}` }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete…' }));
    await user.click(within(screen.getByRole('dialog', { name: `Delete "${notebook.title}"?` })).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(deleted).toBe(true);
  });

  it('says so when the notebook is not there', async () => {
    server.use(http.get(`/api/notebooks/${notebook.id}`, () => HttpResponse.json({ statusCode: 404, message: 'Notebook not found' }, { status: 404 })));
    renderApp(`/notebooks/${notebook.id}`);
    expect(await screen.findByRole('heading', { name: 'Notebook not found' })).toBeInTheDocument();
  });
});
