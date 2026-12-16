"use server";
/** Employee actions: RLS + kits_guard/employees_guard decide what is allowed (locked fields are refused). */
import { revalidatePath } from "next/cache";
import { Overrides } from "@banner/kits";
import { kitsEnv, regenerateKits } from "@banner/kits/server";
import { supabaseServer } from "@/lib/supabase/server";

type R = { ok: boolean; message: string };
const fail = (e: unknown): R => ({ ok: false, message: e instanceof Error ? e.message : String(e) });

export async function selectVariant(kitId: string, index: number): Promise<R> {
  const db = await supabaseServer();
  const { error } = await db.from("kits").update({ selected_variant: index }).eq("id", kitId);
  if (error) return fail(new Error(error.message));
  revalidatePath("/kit");
  return { ok: true, message: `Variant ${index + 1} selected.` };
}

export async function saveOverrides(kitId: string, raw: unknown): Promise<R> {
  try {
    const overrides = Overrides.parse(raw);
    const db = await supabaseServer();
    const { error } = await db.from("kits").update({ overrides }).eq("id", kitId);
    if (error) throw new Error(error.message);
    await regenerateKits(db, kitsEnv(), [kitId]);
    revalidatePath("/kit");
    return { ok: true, message: "Saved. Your banners are being regenerated." };
  } catch (e) {
    return fail(e);
  }
}

/** Called after the browser uploaded the photo to photos/<org>/<employee>/… (storage RLS). */
export async function savePhoto(employeeId: string, kitId: string, path: string): Promise<R> {
  try {
    const db = await supabaseServer();
    const { error } = await db.from("employees").update({ photo_path: path }).eq("id", employeeId);
    if (error) throw new Error(error.message);
    await regenerateKits(db, kitsEnv(), [kitId]);
    revalidatePath("/kit");
    return { ok: true, message: "Photo saved. Your banners are being regenerated." };
  } catch (e) {
    return fail(e);
  }
}
