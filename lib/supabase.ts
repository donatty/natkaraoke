import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const isConfigured = Boolean(url && key);
export const supabase = isConfigured ? createClient(url!, key!) : null;

export type Song = {
  id: string;
  room_id: string;
  video_id: string;
  title: string;
  requested_by: string;
  created_at: string;
  status: 'queued' | 'playing' | 'played';
};

export function youtubeId(input: string): string | null {
  const value = input.trim();
  if (/^[\w-]{11}$/.test(value)) return value;
  try {
    const url = new URL(value);
    const id = url.hostname.includes('youtu.be') ? url.pathname.slice(1) : url.searchParams.get('v');
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
