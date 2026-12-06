'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useSignIn } from '@/lib/queries/session';
import { signInFailureMessage } from '@/lib/failure-messages';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * The console's sign-in form.
 *
 * A plain form: two controlled inputs and a submit handler. There is no validation library here
 * and none is approved, which is the right constraint for this screen — the API validates the
 * body, and the only thing worth checking before sending it is that both fields have something in
 * them, which the browser's `required` already does.
 *
 * ## What it does not do
 *
 * It never stores the credentials, the token or anything else. The session is an `HttpOnly` cookie
 * the browser attaches by itself, so on success all this component does is navigate: there is no
 * session state to set, and nothing for a later edit to accidentally put in `localStorage`.
 *
 * The failure message comes from `lib/failure-messages.ts` rather than from the error's own text,
 * so a refusal reads as Portuguese and an unknown username is indistinguishable from a wrong
 * password.
 */
const PRODUCTS_PATH = '/admin';

export function SignInForm() {
  const router = useRouter();
  const signIn = useSignIn();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    signIn.mutate(
      { username, password },
      // Navigating only after the server accepted, so a failure leaves the person on this screen
      // with the form still filled in rather than on a list they cannot read.
      { onSuccess: () => router.replace(PRODUCTS_PATH) },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-sm space-y-4">
      <div className="space-y-2">
        <Label htmlFor="username">Usuário</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Senha</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {signIn.isError && (
        <p role="alert" className="text-destructive text-sm">
          {signInFailureMessage(signIn.error)}
        </p>
      )}

      <Button type="submit" disabled={signIn.isPending} className="w-full">
        {signIn.isPending ? 'Entrando…' : 'Entrar'}
      </Button>
    </form>
  );
}
