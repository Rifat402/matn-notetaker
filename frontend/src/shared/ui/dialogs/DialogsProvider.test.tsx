import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { DialogsProvider } from './DialogsProvider';
import { useDialogs } from './dialogsContext';

/** Buttons that ask, and a line showing the last answer. */
function Asker() {
  const dialogs = useDialogs();
  const [answer, setAnswer] = useState('none');
  const ask = (name: string) =>
    dialogs.prompt({ title: 'Rename tag', label: 'Tag name', defaultValue: name, confirmLabel: 'Rename' }).then((text) => setAnswer(String(text)));
  return (
    <>
      <button onClick={() => ask('فقه')}>rename fiqh</button>
      <button onClick={() => ask('نحو')}>rename nahw</button>
      <button
        onClick={() =>
          dialogs.confirm({ title: 'Delete tag', message: 'Sure?', confirmLabel: 'Delete', danger: true }).then((yes) => setAnswer(String(yes)))
        }
      >
        delete
      </button>
      <output>{answer}</output>
    </>
  );
}

function renderAsker() {
  const user = userEvent.setup();
  render(
    <DialogsProvider>
      <Asker />
    </DialogsProvider>,
  );
  return user;
}

describe('DialogsProvider', () => {
  it('prompts with the current value selected, and answers with the trimmed text', async () => {
    const user = renderAsker();
    await user.click(screen.getByRole('button', { name: 'rename fiqh' }));
    const dialog = screen.getByRole('dialog', { name: 'Rename tag' });
    const input = within(dialog).getByLabelText<HTMLInputElement>('Tag name');
    expect(input).toHaveFocus();
    expect(input).toHaveValue('فقه');
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 3]);
    await user.keyboard('  أصول ');
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));
    expect(screen.getByRole('status')).toHaveTextContent('أصول');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('will not submit empty text, and answers null when cancelled', async () => {
    const user = renderAsker();
    await user.click(screen.getByRole('button', { name: 'rename fiqh' }));
    await user.clear(screen.getByLabelText('Tag name'));
    await user.keyboard('   {Enter}');
    expect(screen.getByRole('button', { name: 'Rename' })).toBeDisabled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('status')).toHaveTextContent('null');
  });

  it('starts every prompt afresh, even with the same title', async () => {
    const user = renderAsker();
    await user.click(screen.getByRole('button', { name: 'rename fiqh' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('status')).toHaveTextContent('null');
    await user.click(screen.getByRole('button', { name: 'rename nahw' }));
    expect(screen.getByLabelText('Tag name')).toHaveValue('نحو');
  });

  it('confirms, or not', async () => {
    const user = renderAsker();
    await user.click(screen.getByRole('button', { name: 'delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete tag' });
    expect(dialog).toHaveTextContent('Sure?');
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('status')).toHaveTextContent('false');
    await user.click(screen.getByRole('button', { name: 'delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('status')).toHaveTextContent('true');
  });
});
