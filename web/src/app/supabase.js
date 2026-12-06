import { createClient } from '@supabase/supabase-js';

// Chave publicável: pode ficar no código. Quem protege os dados é a RLS.
export const SUPABASE_URL = 'https://htksfxaqzsbwkbaklprf.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_5rpsByqQGmRtLlvT7WzB4w_kFW0z76z';

export const supabase = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true },
});

export const INGEST_URL = `${SUPABASE_URL}/functions/v1/ingest`;
