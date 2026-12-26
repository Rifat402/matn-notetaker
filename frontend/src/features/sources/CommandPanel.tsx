import { errorMessage } from '../../shared/lib/errorMessage';
import { formatReference } from './lib/citation';
import { excerptAround } from './lib/excerpt';
import { COMMANDS, type SourceCommand } from './lib/sourceCommand';
import type { CommandPanelState, PanelOption } from './useCommandPanel';
import styles from './CommandPanel.module.css';

/** The list under a note while a `\` command is typed: collections, then ayat or ahadith to insert. */
export function CommandPanel({ state }: { state: CommandPanelState }) {
  const { command, options, results, activeIndex } = state;
  if (!command) return null;
  const status = statusText(command, state);
  return (
    <div className={styles.panel}>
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
      {results.error === null && command.kind !== 'collections' && command.collection === 'quran' && options.length > 0 && (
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
  if (option.kind === 'command') return option.info.collection;
  return option.item.kind === 'ayah' ? `${option.item.surah}:${option.item.ayah}` : option.item.label;
}

function listLabel(command: SourceCommand): string {
  return command.kind === 'collections' ? 'Sources' : command.collection === 'quran' ? 'Ayat' : 'Ahadith';
}

/** What to tell the student when there is no list, or the list needs explaining. */
function statusText(command: SourceCommand, { options, results }: CommandPanelState): string | null {
  if (command.kind === 'collections') {
    return options.length === 0 ? `No source by that name. Try ${COMMANDS.map((info) => info.command).join(', ')}.` : null;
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
