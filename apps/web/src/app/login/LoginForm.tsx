"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const db = supabaseBrowser();

  async function magic() {
    const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    setMsg(error ? error.message : "Check your inbox for a sign-in link.");
  }
  async function withPassword() {
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) return setMsg(error.message);
    router.push(next);
    router.refresh();
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void (password ? withPassword() : magic()); }}>
      <input className="field" type="email" required placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="field" type="password" placeholder="Password (optional)" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn-primary" type="submit">{password ? "Sign in" : "Email me a magic link"}</button>
      {msg && <p className="text-sm text-white/70">{msg}</p>}
    </form>
  );
}
