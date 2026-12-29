import type { SourceItemDto } from '@matn/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/server';
import { book, shelfEntry } from '../../../test/fixtures';
import type { LinkPlace } from '../../sources/useLinkOptions';
import { NoteEditor } from './NoteEditor';

const ayatul_kursi: SourceItemDto = { kind: 'ayah', surah: 2, ayah: 255, surahName: 'البقرة', text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ' };
const fatiha2: SourceItemDto = { kind: 'ayah', surah: 1, ayah: 2, surahName: 'الفاتحة', text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' };
const anam1: SourceItemDto = { kind: 'ayah', surah: 6, ayah: 1, surahName: 'الأنعام', text: 'الْحَمْدُ لِلَّهِ الَّذِي خَلَقَ' };
const niyyah: SourceItemDto = { kind: 'hadith', collection: 'bukhari', number: 1, variant: 0, label: '1', text: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ' };

function Harness({ onDone = () => undefined, place }: { onDone?: () => void; place?: LinkPlace }) {
  const [value, setValue] = useState('');
  return <NoteEditor value={value} onChange={setValue} onDone={onDone} place={place} />;
}

function renderEditor(onDone?: () => void, place?: LinkPlace) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={queryClient}>
      <Harness onDone={onDone} place={place} />
    </QueryClientProvider>,
  );
  return { user, note: screen.getByRole('textbox', { name: 'Note' }) as HTMLTextAreaElement };
}

/** Answers lookups and searches from these items, recording what was asked. */
function useSources(items: SourceItemDto[]) {
  const requests: string[] = [];
  server.use(
    http.get('/api/sources/:collection/:action', ({ params, request }) => {
      const url = new URL(request.url);
      requests.push(`${params.collection} ${params.action} ${url.searchParams.get('ref') ?? url.searchParams.get('q')}`);
      const ref = url.searchParams.get('ref');
      const q = url.searchParams.get('q') ?? '';
      const found = items.filter((item) =>
        ref
          ? (item.kind === 'ayah' ? `${item.surah}:${item.ayah}` : item.label) === ref
          : item.text.replace(/[\u064B-\u0652]/g, '').includes(q),
      );
      return HttpResponse.json(found.filter((item) => (item.kind === 'ayah' ? 'quran' : item.collection) === params.collection));
    }),
  );
  return requests;
}

describe('NoteEditor commands', () => {
  it('lists the collections on a backslash and completes the chosen one', async () => {
    const { user, note } = renderEditor();
    await user.type(note, 'See \\');
    const list = screen.getByRole('listbox', { name: 'Commands' });
    // The seven sources, and \link; \page needs a book page to link from.
    expect(list.querySelectorAll('[role=option]')).toHaveLength(8);
    await user.type(note, 'bu');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await user.keyboard('{Enter}');
    expect(note.value).toBe('See \\bukhari.');
    expect(screen.getByRole('status')).toHaveTextContent('Type a hadith number');
  });

  it('inserts an ayah found by surah:ayah, typed in Arabic digits', async () => {
    const requests = useSources([ayatul_kursi]);
    const { user, note } = renderEditor();
    await user.type(note, 'قال تعالى: \\quran.٢:٢٥٥');
    const option = await screen.findByRole('option', { name: /البقرة 2:255/ });
    expect(option).toHaveAttribute('aria-selected', 'true');
    expect(note).toHaveAttribute('aria-activedescendant', option.id);
    expect(screen.getByRole('link', { name: 'Tanzil.net' })).toHaveAttribute('href', 'https://tanzil.net');
    await user.keyboard('{Enter}');
    expect(note.value).toBe('قال تعالى: ﴿اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ﴾ [البقرة: 255]');
    expect(note.selectionStart).toBe(note.value.length);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(requests).toEqual(['quran lookup 2:255']);
  });

  it('searches by quoted words and lets the student pick with the arrows', async () => {
    const requests = useSources([fatiha2, anam1]);
    const { user, note } = renderEditor();
    await user.type(note, '\\قرآن."الحمد لله"');
    await screen.findByRole('option', { name: /الأنعام 6:1/ });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(note.value).toBe('﴿الْحَمْدُ لِلَّهِ الَّذِي خَلَقَ﴾ [الأنعام: 1]');
    // One request for the finished words, not one per keystroke.
    expect(requests).toEqual(['quran search الحمد لله']);
  });

  it('inserts a hadith clicked in the list, without leaving the note', async () => {
    useSources([niyyah]);
    const onDone = vi.fn();
    const { user, note } = renderEditor(onDone);
    await user.type(note, '\\bukhari.1');
    await user.click(await screen.findByRole('option', { name: /صحيح البخاري 1/ }));
    expect(note.value).toBe('«إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ» (صحيح البخاري، 1)');
    expect(note).toHaveFocus();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('says when nothing matches, and closes on Escape', async () => {
    useSources([]);
    const { user, note } = renderEditor();
    await user.type(note, '\\quran.2:999');
    expect(await screen.findByText('There is no ayah 2:999')).toHaveAttribute('role', 'status');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    await user.keyboard('{Enter}');
    expect(note.value).toBe('\\quran.2:999\n');
  });
});

describe('NoteEditor links', () => {
  const zad = { ...book, id: '22222222-2222-4222-8222-222222222222', title: 'زاد المستقنع', authorName: 'الحجاوي', pageCount: 400 };
  const notebook = { ...book, id: '33333333-3333-4333-8333-333333333333', title: 'فوائد الطهارة', source: 'notebook' as const, pageCount: 1 };

  function useShelfOf() {
    server.use(
      http.get('/api/shelf', () =>
        HttpResponse.json([
          { ...shelfEntry, id: 'e1', book: zad, lastReadAt: '2026-02-01T00:00:00Z' },
          { ...shelfEntry, id: 'e2', book: zad, folderId: 'f1', lastReadAt: '2026-02-01T00:00:00Z' },
          { ...shelfEntry, id: 'e3', book: notebook, lastReadAt: null },
          { ...shelfEntry, id: 'e4', lastReadAt: '2026-03-01T00:00:00Z' },
        ]),
      ),
    );
  }

  it('links to a page of a book on the shelf, found by words of its title', async () => {
    useShelfOf();
    const { user, note } = renderEditor();
    await user.type(note, 'انظر \\link.المستقنع:١١٢');
    const option = await screen.findByRole('option', { name: /زاد المستقنع/ });
    expect(option).toHaveTextContent('page 112');
    // The same book in two folders is offered once.
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await user.keyboard('{Enter}');
    expect(note.value).toBe(`انظر [زاد المستقنع، صفحة 112](/books/${zad.id}/pages/112)`);
  });

  it('lists recently read books first, links a book to its bookmark and a notebook to itself', async () => {
    useShelfOf();
    const { user, note } = renderEditor();
    await user.type(note, '\\link.');
    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining(book.title),
      expect.stringContaining('زاد المستقنع'),
      expect.stringContaining('فوائد الطهارة'),
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Add :page for a page');
    await user.type(note, 'فوائد');
    await user.keyboard('{Enter}');
    expect(note.value).toBe(`[فوائد الطهارة](/notebooks/${notebook.id})`);
  });

  it('says when no book has the page asked for', async () => {
    useShelfOf();
    const { user, note } = renderEditor();
    await user.type(note, '\\link.زاد:999');
    expect(await screen.findByRole('status')).toHaveTextContent('No book here has a page 999');
  });

  it('links to a page of the book the note is in with \\page', async () => {
    useShelfOf();
    const { user, note } = renderEditor(undefined, { bookId: zad.id, pageIndex: 7 });
    await user.type(note, '\\pa');
    await user.keyboard('{Enter}');
    expect(note.value).toBe('\\page.');
    expect(await screen.findByRole('option', { name: /صفحة 7/ })).toHaveTextContent('the page this note is on');
    await user.type(note, '40');
    await screen.findByRole('option', { name: /صفحة 40/ });
    await user.keyboard('{Enter}');
    expect(note.value).toBe(`[صفحة 40](/books/${zad.id}/pages/40)`);
  });
});

describe('NoteEditor honorifics', () => {
  it('offers the single character once an honorific is being written, and Tab puts it in', async () => {
    const { user, note } = renderEditor();
    await user.type(note, 'قال أبو هريرة رضي');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await user.type(note, ' الله عن');
    const options = screen.getAllByRole('option');
    expect(screen.getByRole('listbox', { name: 'Honorifics' })).toBeInTheDocument();
    expect(options[0]).toHaveTextContent('رضي الله عنه');
    expect(options[0]).toHaveTextContent('For the Companions');
    expect(screen.getByRole('status')).toHaveTextContent('Tab replaces it with \uFD41');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('status')).toHaveTextContent('Tab replaces it with \uFD42');
    await user.keyboard('{ArrowUp}{Tab}');
    expect(note.value).toBe('قال أبو هريرة \uFD41');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps Enter for a new line, and Escape leaves the words as they are', async () => {
    const { user, note } = renderEditor();
    await user.type(note, 'النبي صلى الله عليه وسلم');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await user.type(note, ' ');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(note.value).toBe('النبي صلى الله عليه وسلم ');
  });

  it('takes a bracketed short form, and writes out what no font can show yet', async () => {
    const { user, note } = renderEditor();
    await user.type(note, 'the Prophet (saw) ');
    await user.keyboard('{Tab}');
    expect(note.value).toBe('the Prophet \uFDFA ');
    await user.type(note, 'شيخنا حفظه ال');
    expect(screen.getByRole('status')).toHaveTextContent('Tab writes it in full');
    await user.keyboard('{Tab}');
    expect(note.value).toBe('the Prophet \uFDFA شيخنا حفظه الله');
  });
});

describe('NoteEditor quotes from the shelf', () => {
  const zad = { ...book, id: '22222222-2222-4222-8222-222222222222', title: 'زاد المستقنع', authorName: 'الحجاوي', pageCount: 400 };
  const rawd = { ...book, id: '44444444-4444-4444-8444-444444444444', title: 'الروض المربع شرح زاد المستقنع', authorName: 'البهوتي', pageCount: 900 };
  const notebook = { ...book, id: '33333333-3333-4333-8333-333333333333', title: 'فوائد الطهارة', source: 'notebook' as const, pageCount: 1 };

  function useShelfAndBooks() {
    const searches: string[] = [];
    server.use(
      http.get('/api/shelf', () =>
        HttpResponse.json([
          { ...shelfEntry, id: 'e1', book: zad },
          { ...shelfEntry, id: 'e2', book: rawd },
          { ...shelfEntry, id: 'e3', book: notebook },
        ]),
      ),
      http.get('/api/books/:bookId/search', ({ params, request }) => {
        const q = new URL(request.url).searchParams.get('q');
        searches.push(`${params.bookId} ${q}`);
        return HttpResponse.json({
          hits: [
            { pageIndex: 12, volume: '1', printedPage: 8, part: 'body', ordinal: 0, before: 'كتاب الطهارة: ', match: 'الْمَاءُ طَهُورٌ', after: ' لا ينجسه شيء' },
            { pageIndex: 30, volume: null, printedPage: null, part: 'footnotes', ordinal: 0, before: '', match: 'الماء طهور', after: '…' },
          ],
          truncated: false,
          storedPages: 40,
          pageCount: 400,
        });
      }),
      http.get(`/api/notebooks/${notebook.id}`, () =>
        HttpResponse.json({ id: notebook.id, title: notebook.title, body: '# فوائد\n\nالماء الطهور هو الباقي على خلقته', updatedAt: '2026-12-01T00:00:00Z' }),
      ),
    );
    return searches;
  }

  it('lists titles beside the commands, then searches the chosen book for the quoted words', async () => {
    const searches = useShelfAndBooks();
    const { user, note } = renderEditor();
    await user.type(note, 'وفي المتن \\زا');
    const title = await screen.findByRole('option', { name: /📖 زاد المستقنع/ });
    expect(title).toHaveTextContent('الحجاوي · quote from it');
    await user.click(title);
    expect(note.value).toBe('وفي المتن \\زاد المستقنع."');
    expect(await screen.findByRole('status')).toHaveTextContent('Type the words to find in زاد المستقنع');

    await user.type(note, 'الماء طهور');
    const first = await screen.findByRole('option', { name: /ج1 ص8/ });
    expect(first).toHaveTextContent('كتاب الطهارة: الْمَاءُ طَهُورٌ لا ينجسه شيء');
    expect(screen.getByRole('option', { name: /صفحة 30، الحاشية/ })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Only the 40 of 400 pages opened so far were searched.');
    await user.keyboard('{Enter}');
    expect(note.value).toBe(`وفي المتن «الْمَاءُ طَهُورٌ» ([زاد المستقنع، ج1 ص8](/books/${zad.id}/pages/12))`);
    expect(searches).toEqual([`${zad.id} الماء طهور`]);
  });

  it('takes a title typed out, asks which one when it fits several, and keeps the words typed', async () => {
    useShelfAndBooks();
    const { user, note } = renderEditor();
    await user.type(note, '\\المستقنع."الماء');
    expect(await screen.findByRole('status')).toHaveTextContent('Several titles fit “المستقنع”: choose one');
    await user.click(screen.getByRole('option', { name: /الروض المربع/ }));
    expect(note.value).toBe('\\الروض المربع شرح زاد المستقنع."الماء');
    expect(await screen.findAllByRole('option', { name: /ج1 ص8/ })).toHaveLength(1);
  });

  it('quotes a notebook by finding the words in its text', async () => {
    useShelfAndBooks();
    const { user, note } = renderEditor();
    await user.type(note, '\\فوائد الطهارة."الطهور');
    const found = await screen.findByRole('option', { name: /الماء الطهور هو/ });
    expect(found.querySelector('mark')).toHaveTextContent('الطهور');
    await user.keyboard('{Enter}');
    expect(note.value).toBe(`«الطهور» ([فوائد الطهارة](/notebooks/${notebook.id}))`);
  });

  it('says when no title on the shelf fits', async () => {
    useShelfAndBooks();
    const { user, note } = renderEditor();
    await user.type(note, '\\المغني."الماء');
    expect(await screen.findByRole('status')).toHaveTextContent('Nothing on your shelf is called “المغني”');
  });
});
