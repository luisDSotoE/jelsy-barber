import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Settings = {
  tagline?: string; about?: string; whatsapp?: string; address?: string; schedule_text?: string
  instagram?: string; facebook?: string; tiktok?: string
}

export function useSettings() {
  const [s, setS] = useState<Settings>({})
  useEffect(() => {
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => data && setS(data))
  }, [])
  return s
}
