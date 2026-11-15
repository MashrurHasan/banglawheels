import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  // Fail fast in development; in CI the build still succeeds.
  console.warn(
    '[BanglaWheels] VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not set. ' +
      'Copy .env.example → .env.local and fill in your Supabase project values.',
  )
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '')
