import { createClient } from '@supabase/supabase-js'

// Estas duas informações são públicas por natureza (vão para o navegador de
// qualquer forma). Quem protege os dados são as regras de segurança (RLS) do
// banco: cada usuário só enxerga as próprias missões.
// NUNCA coloque aqui a "secret" / "service_role" key.
const SUPABASE_URL = 'https://rnemvgukgzfbzfhjpxei.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_LLradFQFagz7xFNkRFPb4w_4gvUWbU4'

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
