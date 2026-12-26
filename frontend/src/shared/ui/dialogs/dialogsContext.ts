import { createContext, useContext } from 'react';

export interface ConfirmOptions {
  title: string;
  message: string;
  /** The button that goes ahead, e.g. "Delete". */
  confirmLabel: string;
  /** Styles the button as destructive. */
  danger?: boolean;
}

export interface PromptOptions {
  title: string;
  /** The text box's label. */
  label: string;
  defaultValue?: string;
  confirmLabel: string;
}

export interface ChooseOptions {
  title: string;
  /** The list's label. */
  label: string;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  defaultValue?: string;
  confirmLabel: string;
}

export interface Dialogs {
  /** Resolves true when the student goes ahead, false when they cancel. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Resolves the trimmed text, or null when the student cancels. Empty text cannot be submitted. */
  prompt: (options: PromptOptions) => Promise<string | null>;
  /** Resolves the chosen option's value, or null when the student cancels. */
  choose: (options: ChooseOptions) => Promise<string | null>;
}

export const DialogsContext = createContext<Dialogs | null>(null);

/** The app's own confirm, prompt and choose dialogs, in place of the browser's window.confirm and window.prompt. */
export function useDialogs(): Dialogs {
  const dialogs = useContext(DialogsContext);
  if (!dialogs) throw new Error('useDialogs needs a <DialogsProvider> above it');
  return dialogs;
}
