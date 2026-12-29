import type { SourceItemDto } from '@matn/contracts';
import { useId, useState, type KeyboardEvent } from 'react';
import type { TextEdit } from '../../shared/lib/textEdit';
import { useSourceResults, type SourceResults } from './hooks';
import { formatCitation } from './lib/citation';
import { findLinkCommand, matchingLinkCommands, type LinkCommand } from './lib/linkCommand';
import { findSourceCommand, matchingCommands, type CommandInfo, type SourceCommand } from './lib/sourceCommand';
import { useLinkOptions, type LinkOption, type LinkPlace, type LinkResults } from './useLinkOptions';

/** Any command the panel understands: quoting a source, or linking into the library. */
export type PanelCommand = SourceCommand | LinkCommand;

export const isLinkCommand = (command: PanelCommand | null): command is LinkCommand => command?.kind === 'link' || command?.kind === 'page';

export type PanelOption = { kind: 'command'; info: CommandInfo } | { kind: 'item'; item: SourceItemDto } | { kind: 'link'; link: LinkOption };

export interface CommandPanelState {
  /** The command under the caret, while the panel is open. */
  command: PanelCommand | null;
  options: PanelOption[];
  results: SourceResults;
  links: LinkResults;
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

  const found = caret === null ? null : (findLinkCommand(value, caret) ?? findSourceCommand(value, caret));
  const command = found && found.start !== dismissedAt ? found : null;
  const results = useSourceResults(isLinkCommand(command) ? null : command);
  const links = useLinkOptions(isLinkCommand(command) ? command : null, place);
  const options: PanelOption[] =
    command?.kind === 'collections'
      ? [...matchingCommands(command.prefix), ...matchingLinkCommands(command.prefix, { inBook: place !== undefined })].map((info) => ({
          kind: 'command',
          info,
        }))
      : isLinkCommand(command)
        ? links.options.map((link) => ({ kind: 'link', link }))
        : results.items.map((item) => ({ kind: 'item', item }));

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

  const choose = (option: PanelOption) =>
    replaceCommand(
      option.kind === 'command' ? `\\${option.info.command}.` : option.kind === 'link' ? option.link.markdown : formatCitation(option.item),
    );

  /** Handles the panel's keys; true when the key was used and the text box should ignore it. */
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!command) return false;
    if (event.key === 'Escape') {
      setDismissedAt(command.start);
      return true;
    }
    if (options.length === 0) return false;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((activeIndex + step + options.length) % options.length);
      return true;
    }
    if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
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
    activeIndex,
    listboxId,
    optionId: (index) => `${listboxId}-option-${index}`,
    choose,
    setActiveIndex,
  };
  return { state, onKeyDown, trackCaret, close: () => setCaret(null) };
}
