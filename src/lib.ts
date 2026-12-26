import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const hasSupabaseConfig = Boolean(url && anon && !url.includes("YOUR_PROJECT_ID"));
export const supabase = hasSupabaseConfig
  ? createClient(url!, anon!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export const BUCKET = "cert-pdfs";

export type Category = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  created_at: string;
};

export type Certificate = {
  id: string;
  title: string;
  category_id: string;
  issuer: string;
  issue_date: string | null;
  description: string;
  file_path: string;
  sort_order: number;
  created_at: string;
  category?: Category;
};

export function publicFileUrl(path: string) {
  if (!supabase) return "";
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function wordCount(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}
