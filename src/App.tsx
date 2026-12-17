import { useEffect, useState } from 'react'
import { supabase } from './lib/supabaseClient'

export default function App() {
  const [log, setLog] = useState<string[]>(['mulai...'])
  const add = (s: string) => setLog(l => [...l, s])

  useEffect(() => {
    async function run() {
      try {
        const url = import.meta.env.VITE_SUPABASE_URL as string
        const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string
        add(`URL: ${url}`)
        add(`Panjang kunci: ${key?.length} (anon key biasanya 200+ karakter)`)

        for (const table of ['regions', 'indicators', 'province_year']) {
          const { count, error } = await supabase
            .from(table)
            .select('*', { count: 'exact', head: true })
          add(error ? `${table}: ERROR ${error.message}` : `${table}: ${count}`)
        }

        const { data, error } = await supabase
          .from('v_region_year')
          .select('*')
          .eq('name', 'Kota Ambon')
          .eq('year', 2025)
        add(error ? `view: ERROR ${error.message}` : `view: ${JSON.stringify(data)}`)
        add('selesai')
      } catch (e) {
        add(`CRASH: ${String(e)}`)
      }
    }
    run()
  }, [])

  return (
    <div style={{ padding: 24, fontFamily: 'monospace' }}>
      <h2>Tes koneksi Supabase</h2>
      {log.map((l, i) => <div key={i}>{l}</div>)}
    </div>
  )
}