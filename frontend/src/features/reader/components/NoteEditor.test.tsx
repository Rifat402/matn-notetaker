import type { SourceItemDto } from '@matn/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/server';
import { NoteEditor } from './NoteEditor';

const ayatul_kursi: SourceItemDto = { kind: 'ayah', surah: 2, ayah: 255, surahName: 'البقرة', text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ' };
const fatiha2: SourceItemDto = { kind: 'ayah', surah: 1, ayah: 2, surahName: 'الفاتحة', text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' };
const anam1: SourceItemDto = { kind: 'ayah', surah: 6, ayah: 1, surahName: 'الأنعام', text: 'الْحَمْدُ لِلَّهِ الَّذِي خَلَقَ' };
const niyyah: SourceItemDto = { kind: 'hadith', collection: 'bukhari', number: 1, variant: 0, label: '1', text: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ' };

function Harness({ onDone = () => undefined }: { onDone?: () => void }) {
  const [value, setValue] = useState('');
  return <NoteEditor value={value} onChange={setValue} onDone={onDone} />;
}

function renderEditor(onDone?: () => void) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={queryClient}>
      <Harness onDone={onDone} />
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
    const list = screen.getByRole('listbox', { name: 'Sources' });
    expect(list.querySelectorAll('[role=option]')).toHaveLength(7);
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
