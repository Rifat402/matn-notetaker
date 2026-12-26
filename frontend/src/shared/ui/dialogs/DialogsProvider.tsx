import { useCallback, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { Field } from '../Field';
import { DialogsContext, type ChooseOptions, type ConfirmOptions, type Dialogs, type PromptOptions } from './dialogsContext';
import styles from './DialogsProvider.module.css';

type Request = { id: number } & (
  | { kind: 'confirm'; options: ConfirmOptions; resolve: (answer: boolean) => void }
  | { kind: 'prompt'; options: PromptOptions; resolve: (answer: string | null) => void }
  | { kind: 'choose'; options: ChooseOptions; resolve: (answer: string | null) => void }
);

type NewRequest = Request extends infer R ? (R extends Request ? Omit<R, 'id'> : never) : never;

/**
 * Shows one confirm or prompt dialog at a time for the whole app. Asking while
 * one is open cancels the first, so no caller is left waiting.
 */
export function DialogsProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  /** The open request, so it is answered exactly once however the dialog closes. */
  const current = useRef<Request | null>(null);
  /** Gives every request a fresh form, even two in a row with the same title. */
  const nextId = useRef(0);

  const settle = useCallback((answer: boolean | string | null) => {
    const open = current.current;
    if (!open) return;
    current.current = null;
    setRequest(null);
    if (open.kind === 'confirm') open.resolve(answer === true);
    else open.resolve(typeof answer === 'string' ? answer : null);
  }, []);

  const ask = useCallback(
    (asked: NewRequest) => {
      settle(null);
      nextId.current += 1;
      const next = { ...asked, id: nextId.current } as Request;
      current.current = next;
      setRequest(next);
    },
    [settle],
  );

  const dialogs = useMemo<Dialogs>(
    () => ({
      confirm: (options) => new Promise((resolve) => ask({ kind: 'confirm', options, resolve })),
      prompt: (options) => new Promise((resolve) => ask({ kind: 'prompt', options, resolve })),
      choose: (options) => new Promise((resolve) => ask({ kind: 'choose', options, resolve })),
    }),
    [ask],
  );

  return (
    <DialogsContext.Provider value={dialogs}>
      {children}
      <Dialog open={request !== null} title={request?.options.title ?? ''} onClose={() => settle(null)} size="small">
        {request?.kind === 'confirm' && <ConfirmBody options={request.options} onAnswer={settle} />}
        {request?.kind === 'prompt' && <PromptBody key={request.id} options={request.options} onAnswer={settle} />}
        {request?.kind === 'choose' && <ChooseBody key={request.id} options={request.options} onAnswer={settle} />}
      </Dialog>
    </DialogsContext.Provider>
  );
}

function ConfirmBody({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (answer: boolean) => void }) {
  return (
    <>
      <p className={styles.message} dir="auto">
        {options.message}
      </p>
      <div className={styles.actions}>
        <Button onClick={() => onAnswer(false)}>Cancel</Button>
        <Button variant={options.danger ? 'danger' : 'primary'} data-autofocus onClick={() => onAnswer(true)}>
          {options.confirmLabel}
        </Button>
      </div>
    </>
  );
}

function ChooseBody({ options, onAnswer }: { options: ChooseOptions; onAnswer: (answer: string | null) => void }) {
  const firstEnabled = options.options.find((option) => !option.disabled)?.value ?? '';
  const [value, setValue] = useState(options.defaultValue ?? firstEnabled);
  const selectId = useId();
  const chosen = options.options.find((option) => option.value === value && !option.disabled);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (chosen) onAnswer(chosen.value);
  };

  return (
    <form onSubmit={submit}>
      <Field label={options.label} htmlFor={selectId}>
        <select id={selectId} data-autofocus value={value} onChange={(event) => setValue(event.target.value)}>
          {options.options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      <div className={styles.actions}>
        <Button onClick={() => onAnswer(null)}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!chosen}>
          {options.confirmLabel}
        </Button>
      </div>
    </form>
  );
}

function PromptBody({ options, onAnswer }: { options: PromptOptions; onAnswer: (answer: string | null) => void }) {
  const [value, setValue] = useState(options.defaultValue ?? '');
  const inputId = useId();
  const text = value.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text) onAnswer(text);
  };

  return (
    <form onSubmit={submit}>
      <Field label={options.label} htmlFor={inputId}>
        <input
          id={inputId}
          dir="auto"
          data-autofocus
          autoComplete="off"
          value={value}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setValue(event.target.value)}
        />
      </Field>
      <div className={styles.actions}>
        <Button onClick={() => onAnswer(null)}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!text}>
          {options.confirmLabel}
        </Button>
      </div>
    </form>
  );
}
