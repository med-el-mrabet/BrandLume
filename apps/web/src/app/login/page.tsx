import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-4">
      <h1 className="text-2xl font-semibold tracking-tight">Banner Studio</h1>
      {sp.error === "link" && <p className="text-sm text-red-400">That link is invalid or has expired. Request a new one.</p>}
      <LoginForm next={sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/org"} />
    </main>
  );
}
