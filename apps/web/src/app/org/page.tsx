import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser, supabaseServer } from "@/lib/supabase/server";

async function createOrg(form: FormData) {
  "use server";
  const db = await supabaseServer();
  const name = String(form.get("name") ?? "").trim();
  const { data, error } = await db.rpc("create_organisation", { p_name: name });
  if (error) throw new Error(error.message);
  redirect(`/org/${data}`);
}

export default async function OrgsPage() {
  const { db, user } = await requireUser("/org");
  const { data: rows } = await db.from("memberships").select("role, organisations(id, name)").eq("user_id", user.id);
  const orgs = (rows ?? []) as unknown as { role: string; organisations: { id: string; name: string } }[];
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-12">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your organisations</h1>
        <form action="/auth/signout" method="post"><button className="btn">Sign out</button></form>
      </header>
      <ul className="space-y-2">
        {orgs.map((m) => (
          <li key={m.organisations.id} className="card flex items-center justify-between">
            <span>{m.organisations.name} <span className="ml-2 text-xs text-white/50">{m.role}</span></span>
            <Link className="btn" href={m.role === "employee" ? "/kit" : `/org/${m.organisations.id}`}>
              {m.role === "employee" ? "My kit" : "Open"}
            </Link>
          </li>
        ))}
        {!orgs.length && <li className="text-white/60">No organisation yet.</li>}
      </ul>
      <form action={createOrg} className="card flex gap-2">
        <input className="field flex-1" name="name" required maxLength={120} placeholder="Company name" />
        <button className="btn-primary">Create organisation</button>
      </form>
    </main>
  );
}
