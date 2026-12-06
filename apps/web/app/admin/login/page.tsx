import { SignInForm } from '@/components/SignInForm';

/**
 * The console's sign-in page.
 *
 * A server component rendering one client component, the same arrangement as the product list: the
 * heading is static HTML and `'use client'` starts at the form, which is the leaf that needs the
 * browser.
 *
 * It is the only admin page that requires no session, and it needs nothing to arrange that — it
 * makes no request, so there is no refusal for it to answer. Whether a session already exists is
 * not asked here either: somebody who opens this page while signed in gets a form that signs them
 * in again, which is harmless, and a redirect would be a request made purely to avoid a screen
 * nobody reaches by accident.
 */
export default function AdminSignInPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Entrar</h1>
        <p className="text-muted-foreground text-sm">
          Acesso restrito à administração da Calangos Gráfica.
        </p>
      </header>

      <SignInForm />
    </div>
  );
}
