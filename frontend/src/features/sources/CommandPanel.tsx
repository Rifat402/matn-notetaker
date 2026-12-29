import { errorMessage } from '../../shared/lib/errorMessage';
import { formatReference } from './lib/citation';
import { excerptAround } from './lib/excerpt';
import { HONORIFIC_GROUPS } from './lib/honorifics';
import { LINK_COMMANDS } from './lib/linkCommand';
import { COMMANDS } from './lib/sourceCommand';
import { isLinkCommand, isShelfQuoteCommand, type CommandPanelState, type PanelCommand, type PanelOption } from './useCommandPanel';
import styles from './CommandPanel.module.css';

interface CommandPanelProps {
  state: CommandPanelState;
  /**
   * Where the panel's top goes, in px from the top of the text box's
   * positioned parent: under the caret's line in a tall text box. Left out,
   * the panel sits under the whole box.
   */
  top?: number;
}

/**
 * The list under a note while a `\` command is typed (commands and titles,
 * then ayat, ahadith, links or passages to insert), or while an honorific is
 * written out in words.
 */
export function CommandPanel({ state, top }: CommandPanelProps) {
  const { command, options, results, activeIndex } = state;
  if (!command) return null;
  const status = statusText(command, state);
  return (
    <div className={styles.panel} style={top === undefined ? undefined : { top }}>
      {options.length > 0 && (
        <div role="listbox" id={state.listboxId} aria-label={listLabel(command)} className={styles.list}>
          {options.map((option, index) => (
            <div
              key={optionKey(option)}
              id={state.optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              className={styles.option}
              // Keep the caret in the note while the option is clicked.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => state.setActiveIndex(index)}
              onClick={() => state.choose(option)}
            >
              <OptionContent option={option} query={command.kind === 'search' ? command.text : undefined} />
            </div>
          ))}
        </div>
      )}
      {status && (
        <p className={styles.status} role="status">
          {status}
        </p>
      )}
      {results.error === null && 'collection' in command && command.collection === 'quran' && options.length > 0 && (
        <p className={styles.credit}>
          Quran text:{' '}
          <a href="https://tanzil.net" target="_blank" rel="noreferrer">
            Tanzil.net
          </a>
        </p>
      )}
    </div>
  );
}

function OptionContent({ option, query }: { option: PanelOption; query: string | undefined }) {
  if (option.kind === 'honorific') {
    const { honorific } = option;
    return (
      <span className={styles.honorific}>
        {honorific.drawable && (
          <span className={styles.ligature} lang="ar" aria-hidden="true">
            {honorific.char}
          </span>
        )}
        <span className={styles.text} dir="rtl" lang="ar">
          {honorific.phrase}
        </span>
        <span className={styles.example}>{HONORIFIC_GROUPS[honorific.group]}</span>
      </span>
    );
  }
  if (option.kind === 'title') {
    const notebook = option.book.source === 'notebook';
    return (
      <>
        <span className={styles.text} dir="auto">
          {notebook ? '📓' : '📖'} {option.book.title}
        </span>
        <span className={styles.example}>{notebook ? 'notebook' : (option.book.authorName ?? 'book')} · quote from it</span>
      </>
    );
  }
  if (option.kind === 'quote') {
    const { quote } = option;
    return (
      <>
        {quote.place && (
          <span className={styles.reference} dir="auto">
            {quote.place}
          </span>
        )}
        <span className={styles.text} dir="auto">
          {quote.before}
          <mark className={styles.found}>{quote.match}</mark>
          {quote.after}
        </span>
      </>
    );
  }
  if (option.kind === 'link') {
    return (
      <>
        <span className={styles.text} dir="auto">
          ↪ {option.link.title}
        </span>
        <span className={styles.example}>{option.link.detail}</span>
      </>
    );
  }
  if (option.kind === 'command') {
    return (
      <>
        <span className={styles.reference}>\{option.info.command}</span>
        <span className={styles.text} dir="rtl">
          {option.info.title}
        </span>
        <span className={styles.example}>{option.info.example}</span>
      </>
    );
  }
  return (
    <>
      <span className={styles.reference} dir="rtl">
        {formatReference(option.item)}
      </span>
      <span className={styles.text} dir="rtl" lang="ar">
        {excerptAround(option.item.text, query)}
      </span>
    </>
  );
}

function optionKey(option: PanelOption): string {
  if (option.kind === 'command') return option.info.id;
  if (option.kind === 'title') return `title:${option.book.id}`;
  if (option.kind === 'quote') return option.quote.key;
  if (option.kind === 'honorific') return option.honorific.char;
  if (option.kind === 'link') return option.link.key;
  return option.item.kind === 'ayah' ? `${option.item.surah}:${option.item.ayah}` : option.item.label;
}

function listLabel(command: PanelCommand): string {
  if (isLinkCommand(command)) return 'Links';
  if (command.kind === 'honorific') return 'Honorifics';
  if (command.kind === 'titles') return 'Books and notebooks';
  if (command.kind === 'quote') return 'Passages';
  return command.kind === 'collections' ? 'Commands' : command.collection === 'quran' ? 'Ayat' : 'Ahadith';
}

/** What to tell the student when there is no list, or the list needs explaining. */
function statusText(command: PanelCommand, { options, results, links, quotes, activeIndex }: CommandPanelState): string | null {
  if (command.kind === 'collections') {
    const names = [...COMMANDS, ...LINK_COMMANDS].map((info) => info.command).join(', ');
    return options.length === 0 ? `No command or title on your shelf by that name. Try ${names}, or a book’s title.` : null;
  }
  if (command.kind === 'honorific') {
    const chosen = command.matches[activeIndex] ?? command.matches[0];
    return chosen.drawable
      ? `Tab replaces it with ${chosen.char}`
      : 'Tab writes it in full: its single character is too new for any font to show yet';
  }
  if (isShelfQuoteCommand(command)) {
    if (quotes.isLoading) return quotes.book ? 'Searching…' : 'Looking through your shelf…';
    if (quotes.problem) return quotes.problem;
    if (command.kind === 'quote' && quotes.book && command.text.length < 2) return `Type the words to find in ${quotes.book.title}, in quotes`;
    return quotes.note;
  }
  if (isLinkCommand(command)) {
    if (links.isLoading) return 'Looking through your shelf…';
    if (links.problem) return links.problem;
    return command.kind === 'link' && command.page === null ? 'Add :page for a page, e.g. \\link.زاد:112' : null;
  }
  if (command.kind === 'incomplete') {
    return command.collection === 'quran'
      ? 'Type surah:ayah, e.g. 2:255, or words in quotes, e.g. "الحمد لله"'
      : 'Type a hadith number, e.g. 1234, or words in quotes';
  }
  if (results.error) return errorMessage(results.error);
  if (results.isLoading) return command.kind === 'search' ? 'Searching…' : 'Looking up…';
  if (options.length > 0) return null;
  if (command.kind === 'lookup') return command.collection === 'quran' ? `There is no ayah ${command.ref}` : `There is no hadith ${command.ref} in this collection`;
  return command.text.length < 2 ? 'Type a little more to search' : 'Nothing found';
}
