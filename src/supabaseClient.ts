import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://lzcyobfaynegxntdxcrk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_yuqwH_gOi6eifWLllyCaOQ_JRIIGl2W';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
