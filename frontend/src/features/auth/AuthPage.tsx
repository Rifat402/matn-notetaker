import { PASSWORD_MIN_LENGTH } from '@matn/contracts';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { ErrorMessage } from '../../shared/ui/StatusMessage';
import { useRegister, useSession, useSignIn } from './hooks';
import styles from './AuthPage.module.css';

type Mode = 'sign-in' | 'register';

const COPY: Record<Mode, { title: string; submit: string; switchText: string; switchTo: string; switchLabel: string }> = {
  'sign-in': {
    title: 'Sign in to your notebook',
    submit: 'Sign in',
    switchText: 'New here?',
    switchTo: '/register',
    switchLabel: 'Create an account',
  },
  register: {
    title: 'Create your notebook',
    submit: 'Create account',
    switchText: 'Already have an account?',
    switchTo: '/sign-in',
    switchLabel: 'Sign in',
  },
};

export function AuthPage({ mode }: { mode: Mode }) {
  const session = useSession();
  const signIn = useSignIn();
  const registerUser = useRegister();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '', displayName: '' });
  const mutation = mode === 'sign-in' ? signIn : registerUser;
  const copy = COPY[mode];
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/';

  if (session.data) return <Navigate to={returnTo} replace />;

  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const onSuccess = () => navigate(returnTo, { replace: true });
    if (mode === 'sign-in') signIn.mutate({ email: form.email, password: form.password }, { onSuccess });
    else registerUser.mutate(form, { onSuccess });
  };

  return (
    <main className={styles.page}>
      <form className={styles.card} onSubmit={submit} aria-labelledby="auth-title">
        <p className={styles.bismillah} lang="ar">
          بسم الله الرحمن الرحيم
        </p>
        <h1 id="auth-title">{copy.title}</h1>
        {mode === 'register' && (
          <Field label="Name" htmlFor="displayName">
            <input id="displayName" required autoComplete="name" value={form.displayName} onChange={update('displayName')} />
          </Field>
        )}
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" required autoComplete="email" value={form.email} onChange={update('email')} />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          hint={mode === 'register' ? `At least ${PASSWORD_MIN_LENGTH} characters` : undefined}
        >
          <input
            id="password"
            type="password"
            required
            minLength={mode === 'register' ? PASSWORD_MIN_LENGTH : undefined}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            value={form.password}
            onChange={update('password')}
          />
        </Field>
        {mutation.isError && <ErrorMessage error={mutation.error} />}
        <Button type="submit" variant="primary" busy={mutation.isPending} className={styles.submit}>
          {copy.submit}
        </Button>
        <p className={styles.switch}>
          {copy.switchText} <Link to={copy.switchTo}>{copy.switchLabel}</Link>
        </p>
      </form>
    </main>
  );
}
