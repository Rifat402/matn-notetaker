import type { BookDto, SourceItemDto } from '@matn/contracts';
import { useId, useState, type KeyboardEvent } from 'react';
import type { TextEdit } from '../../shared/lib/textEdit';
import { useSourceResults, type SourceResults } from './hooks';
import { formatCitation } from './lib/citation';
import { findHonorificTyping, honorificText, type Honorific, type HonorificTyping } from './lib/honorifics';
import { findLinkCommand, matchingLinkCommands, type LinkCommand } from './lib/linkCommand';
import { findShelfQuoteCommand, titleCommand, type ShelfQuoteCommand } from './lib/shelfQuoteCommand';
import { findSourceCommand, matchingCommands, type CommandInfo, type SourceCommand } from './lib/sourceCommand';
import { useLinkOptions, type LinkOption, type LinkPlace, type LinkResults } from './useLinkOptions';
import { useShelfQuotes, type QuoteOption, type ShelfQuoteResults } from './useShelfQuotes';

/**
 * Anything the panel offers to complete at the caret: a `\` command quoting a
 * source, linking into the library or quoting a book on the shelf, or an
 * honorific being typed out in words.
 */
export type PanelCommand = SourceCommand | LinkCommand | ShelfQuoteCommand | HonorificTyping;

export const isLinkCommand = (command: PanelCommand | null): command is LinkCommand => command?.kind === 'link' || command?.kind === 'page';
export const isShelfQuoteCommand = (command: PanelCommand | null): command is ShelfQuoteCommand =>
  command?.kind === 'titles' || command?.kind === 'quote';
const isSourceCommand = (command: PanelCommand | null): command is SourceCommand =>
  command !== null && !isLinkCommand(command) && !isShelfQuoteCommand(command) && command.kind !== 'honorific';

export type PanelOption =
  | { kind: 'command'; info: CommandInfo }
  | { kind: 'item'; item: SourceItemDto }
  | { kind: 'link'; link: LinkOption }
  | { kind: 'title'; book: BookDto }
  | { kind: 'quote'; quote: QuoteOption }
  | { kind: 'honorific'; honorific: Honorific };

export interface CommandPanelState {
  /** The command under the caret, while the panel is open. */
  command: PanelCommand | null;
  options: PanelOption[];
  results: SourceResults;
  links: LinkResults;
  quotes: ShelfQuoteResults;
  activeIndex: number;
  listboxId: string;
  optionId: (index: number) => string;
  choose: (option: PanelOption) => void;
  setActiveIndex: (index: number) => void;
}

interface UseCommandPanelArgs {
  value: string;
  /** Applies a change the panel makes to the note, such as an inserted citation. */
  onEdit: (edit: TextEdit) => void;
  /** The book page the text is written on, for `\page`; left out in notebooks. */
  place?: LinkPlace;
}

/**
 * The `\` command panel of a text box: works out the command under the caret,
 * fetches what it names, and replaces the command with the chosen command
 * name, citation or link. The text box reports its caret and keys; the panel shows
 * the state.
 */
export function useCommandPanel({ value, onEdit, place }: UseCommandPanelArgs) {
  const [caret, setCaret] = useState<number | null>(null);
  /** Where the command the student dismissed with Escape starts. */
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [active, setActive] = useState({ key: '', index: 0 });
  const listboxId = useId();

  // The built-in commands are tried before titles, so \quran is never read as a book called "quran".
  const found =
    caret === null
      ? null
      : (findLinkCommand(value, caret) ?? findSourceCommand(value, caret) ?? findShelfQuoteCommand(value, caret) ?? findHonorificTyping(value, caret));
  const command = found && found.start !== dismissedAt ? found : null;
  const results = useSourceResults(isSourceCommand(command) ? command : null);
  const links = useLinkOptions(isLinkCommand(command) ? command : null, place);
  const quotes = useShelfQuotes(isShelfQuoteCommand(command) ? command : null, command?.kind === 'collections' ? command.prefix : null);
  const options = optionsFor(command, { results, links, quotes, inBook: place !== undefined });

  // The highlighted option goes back to the first whenever the command's text changes.
  const commandText = command ? `${command.start}|${value.slice(command.start, command.end)}` : '';
  const activeIndex = active.key === commandText ? Math.min(active.index, Math.max(options.length - 1, 0)) : 0;
  const setActiveIndex = (index: number) => setActive({ key: commandText, index });

  const replaceCommand = (insert: string) => {
    if (!command) return;
    const next = value.slice(0, command.start) + insert + value.slice(command.end);
    const position = command.start + insert.length;
    setCaret(position);
    onEdit({ value: next, selectionStart: position, selectionEnd: position });
  };

  const choose = (option: PanelOption) => {
    if (!command) return;
    if (option.kind === 'command') return replaceCommand(`\\${option.info.command}.`);
    // A title is written in full, keeping any words already typed for the quote.
    if (option.kind === 'title') return replaceCommand(titleCommand(option.book.title, command.kind === 'quote' ? command.text : ''));
    if (option.kind === 'link') return replaceCommand(option.link.markdown);
    if (option.kind === 'quote') return replaceCommand(option.quote.markdown);
    if (option.kind === 'honorific') {
      return replaceCommand(honorificText(option.honorific) + (command.kind === 'honorific' && command.trailingSpace ? ' ' : ''));
    }
    replaceCommand(formatCitation(option.item));
  };

  /** Handles the panel's keys; true when the key was used and the text box should ignore it. */
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!command) return false;
    if (event.key === 'Escape') {
      setDismissedAt(command.start);
      return true;
    }
    if (options.length === 0) return false;
    // An honorific is offered while ordinary words are typed, so Enter and the arrows keep their
    // usual meaning unless there is a list to move through; Tab takes it.
    const offered = command.kind === 'honorific';
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && (!offered || options.length > 1)) {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((activeIndex + step + options.length) % options.length);
      return true;
    }
    if ((event.key === 'Enter' && !event.shiftKey && !offered) || event.key === 'Tab') {
      choose(options[activeIndex]);
      return true;
    }
    return false;
  };

  /** Call when the caret may have moved: typing, clicking, selecting. */
  const trackCaret = (textarea: HTMLTextAreaElement) =>
    setCaret(textarea.selectionStart === textarea.selectionEnd ? textarea.selectionStart : null);

  const state: CommandPanelState = {
    command,
    options,
    results,
    links,
    quotes,
    activeIndex,
    listboxId,
    optionId: (index) => `${listboxId}-option-${index}`,
    choose,
    setActiveIndex,
  };
  return { state, onKeyDown, trackCaret, close: () => setCaret(null) };
}

interface Found {
  results: SourceResults;
  links: LinkResults;
  quotes: ShelfQuoteResults;
  inBook: boolean;
}

/** What the panel lists for the command under the caret. */
function optionsFor(command: PanelCommand | null, { results, links, quotes, inBook }: Found): PanelOption[] {
  if (!command) return [];
  if (command.kind === 'collections') {
    const commands = [...matchingCommands(command.prefix), ...matchingLinkCommands(command.prefix, { inBook })];
    return [
      ...commands.map((info): PanelOption => ({ kind: 'command', info })),
      ...quotes.titles.map((book): PanelOption => ({ kind: 'title', book })),
    ];
  }
  if (command.kind === 'honorific') return command.matches.map((honorific) => ({ kind: 'honorific', honorific }));
  if (isLinkCommand(command)) return links.options.map((link) => ({ kind: 'link', link }));
  if (isShelfQuoteCommand(command)) {
    return quotes.titles.length > 0
      ? quotes.titles.map((book) => ({ kind: 'title', book }))
      : quotes.quotes.map((quote) => ({ kind: 'quote', quote }));
  }
  return results.items.map((item) => ({ kind: 'item', item }));
}
