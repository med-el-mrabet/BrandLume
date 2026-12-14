import Link from "next/link";
import { testSpecs } from "@banner/templates";
import { themes } from "@banner/templates";

export default function Home() {
  return (
    <main className="mx-auto max-w-[1680px] px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Banner Studio</h1>
      <p className="mt-2 text-white/60">
        Style presets × QA fixtures. Each frame is the live 1584×396 render route.{" "}
        <Link href="/preview" className="text-white underline underline-offset-4">Profile preview (desktop / mobile) →</Link>
      </p>
      {Object.values(themes).map((t) => (
        <section key={t.id} className="mt-10">
          <h2 className="text-lg font-medium">{t.name} <span className="text-white/40">— {t.goodFor.join(", ")}</span></h2>
          <div className="mt-4 flex flex-col gap-6">
            {Object.keys(testSpecs).map((s) => (
              <iframe key={s} src={`/render/${t.id}?sample=${s}`} width={1584} height={396}
                className="max-w-full rounded-lg border border-white/10" style={{ aspectRatio: "1584/396", height: "auto" }} />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
