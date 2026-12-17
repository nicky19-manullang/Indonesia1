import { useEffect, useMemo, useRef, useState } from 'react'
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { geoJSON as leafletGeoJSON } from 'leaflet'
import {
  Area, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine,
  ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts'
import dataset from './data/dashboard.json'
import './App.css'
import './Experience.css'
import './NavigationMobile.css'

type Metric = 'p0' | 'pou' | 'priority'
type Page = 'overview' | 'explore' | 'method'

const format = (value: number | null | undefined, digits = 1) => value == null || !Number.isFinite(value) ? '—' : `${value.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`
const number = (value: number, digits = 1) => value.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const provinceName = (value: string) => value.toLowerCase().replace(/\b\p{L}/gu, (letter) => letter.toUpperCase())
const aliases: Record<string, string> = { 'karang asem': 'karangasem', 'mahakam hulu': 'mahakam ulu' }
const normalizeName = (value = '') => aliases[value.toLocaleLowerCase('id-ID').trim()] ?? value.toLocaleLowerCase('id-ID').trim()
function pearson(x: number[], y: number[]) {
  if (x.length < 2) return null
  const meanX = x.reduce((sum, value) => sum + value, 0) / x.length
  const meanY = y.reduce((sum, value) => sum + value, 0) / y.length
  const numerator = x.reduce((sum, value, index) => sum + (value - meanX) * (y[index] - meanY), 0)
  const denominator = Math.sqrt(x.reduce((sum, value) => sum + (value - meanX) ** 2, 0) * y.reduce((sum, value) => sum + (value - meanY) ** 2, 0))
  return denominator ? numerator / denominator : null
}
function ranks(values: number[]) {
  const sorted = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value)
  const output = Array(values.length).fill(0) as number[]
  for (let start = 0; start < sorted.length;) {
    let end = start + 1
    while (end < sorted.length && sorted[end].value === sorted[start].value) end += 1
    const averageRank = (start + 1 + end) / 2
    for (let index = start; index < end; index += 1) output[sorted[index].index] = averageRank
    start = end
  }
  return output
}
const navItems: { id: Page; label: string; icon: string }[] = [
  { id: 'overview', label: 'Ringkasan', icon: 'overview' },
  { id: 'explore', label: 'Eksplorasi data', icon: 'explore' },
  { id: 'method', label: 'Metodologi', icon: 'method' },
]
const tourSteps = [
  { kicker: 'MULAI DI SINI', title: 'Baca kemiskinan bersama kerentanan pangan', body: 'Dashboard ini membandingkan P0 dan PoU untuk 514 kabupaten/kota. Gunakan keduanya sebagai petunjuk awal untuk melihat wilayah yang mungkin perlu diperiksa lebih lanjut.', note: 'Cakupan data: 2021–2025 · Sumber indikator: BPS' },
  { kicker: 'SESUAIKAN TAMPILAN', title: 'Pilih tahun dan wilayah', body: 'Filter di bagian atas mengubah ringkasan, peta, kuadran, dan daftar wilayah. Garis pembanding kuadran tetap menggunakan cakupan nasional.', note: 'Nilai PoU adalah estimasi survei, bukan hitungan langsung.' },
  { kicker: 'TEMUKAN LOKASI', title: 'Cari atau pilih wilayah di peta', body: 'Ketik nama kabupaten/kota, pilih hasilnya, lalu peta akan menuju lokasi dan membuka profil. Profil menunjukkan tren daerah dibanding agregat provinsi dan PoU nasional.', note: 'Data kosong dibiarkan kosong; tidak diimputasi.' },
  { kicker: 'DALAMI TEMUAN', title: 'Uji prioritas, jangan berhenti pada peringkat', body: 'Di Eksplorasi, ubah bobot P0 dan PoU, bandingkan Top 10 dan Bottom 10, lalu baca korelasi dan rekomendasi yang mengikuti filter.', note: 'Indeks dan kuadran membantu penyaringan awal, bukan penetapan penerima bantuan.' },
]
const TOUR_KEY = 'panganlens-introduction-seen-v1'
function hasSeenIntroduction() {
  try { return localStorage.getItem(TOUR_KEY) === 'true' } catch { return true }
}

function Icon({ children }: { children: string }) {
  return <span className="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {children === 'overview' ? <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></> : children === 'explore' ? <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/><path d="M10.8 7.5v6.6M7.5 10.8h6.6"/></> : <><path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z"/><path d="M14.5 3.8v4h4M8 12h8M8 16h8"/></>}
  </svg></span>
}

type ProfilePoint = { year: number; p0: number | null; pou: number | null; p0Province?: number | null; pouProvince?: number | null; pouNational?: number | null }
type ProfileObservation = { region_id: string; name: string; province: string; type: string; year: number; p0: number | null; pou: number | null }

function ProfileTrendChart({ data }: { data: ProfilePoint[] }) {
  return <><div className="drawer-chart"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{ top: 8, right: 2, left: -25, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0ee"/><XAxis dataKey="year" tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: '#8f9992' }}/><YAxis tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: '#8f9992' }}/><Tooltip formatter={(value, name) => [format(Number(value)), name === 'p0' ? 'P0 daerah' : name === 'pou' ? 'PoU daerah' : name === 'p0Province' ? 'P0 provinsi' : name === 'pouProvince' ? 'PoU provinsi' : 'PoU nasional']}/><Line type="monotone" dataKey="p0" stroke="#d8854d" strokeWidth={2.1} dot={{ r: 2, fill: '#d8854d' }}/><Line type="monotone" dataKey="p0Province" stroke="#d8854d" strokeWidth={1.5} strokeDasharray="4 3" dot={false}/><Line type="monotone" dataKey="pou" stroke="#397e70" strokeWidth={2.1} dot={{ r: 2, fill: '#397e70' }}/><Line type="monotone" dataKey="pouProvince" stroke="#397e70" strokeWidth={1.5} strokeDasharray="4 3" dot={false}/><Line type="monotone" dataKey="pouNational" stroke="#1e5047" strokeWidth={1.4} strokeDasharray="2 3" dot={false}/></ComposedChart></ResponsiveContainer></div><div className="profile-legend"><span><i className="regional-p0"/> P0 daerah</span><span><i className="regional-pou"/> PoU daerah</span><span><i className="provincial-line"/> Provinsi</span><span><i className="national-line"/> PoU nasional</span></div></>
}

function MapFocus({ features, regionId, revision }: { features: FeatureCollection<Geometry, { region_id?: string }> | null; regionId: string | null; revision: number }) {
  const map = useMap()
  useEffect(() => {
    if (!features || !regionId) return
    const feature = features.features.find((item) => item.properties?.region_id === regionId)
    if (!feature) return
    const bounds = leafletGeoJSON(feature).getBounds()
    if (bounds.isValid()) map.flyToBounds(bounds, { padding: [38, 38], maxZoom: 7, duration: 1.1 })
  }, [features, map, regionId, revision])
  return null
}

function RegionProfile({ selected, region, assessment, priority, change, series, year, baseline, p0Cut, pouCut, split, onClose }: {
  selected: ProfileObservation
  region: { name: string; province: string; type: string }
  assessment: string
  priority: number | null
  change: { p0: number | null; pou: number | null } | null
  series: ProfilePoint[]
  year: number
  baseline: ProfileObservation | undefined
  p0Cut: number
  pouCut: number
  split: 'median' | 'mean'
  onClose: () => void
}) {
  const divider = split === 'median' ? 'median nasional' : 'rata-rata nasional'
  const description = assessment === 'Kritis'
    ? `P0 dan PoU sama-sama berada di atas ${divider} pada ${year}. Kedua indikator perlu dibaca bersama sebelum wilayah ini diprioritaskan.`
    : assessment === 'Rawan tersembunyi'
      ? `PoU melampaui ${divider}, sementara P0 berada di bawahnya. Risiko pangan di wilayah ini mungkin kurang terlihat bila hanya melihat kemiskinan.`
      : assessment === 'Miskin tapi cukup pangan'
        ? `P0 berada di atas ${divider}, sedangkan PoU di bawahnya. Kondisi kemiskinan tetap perlu diperhatikan meski PoU relatif lebih rendah.`
        : assessment === 'Relatif aman'
          ? `P0 dan PoU berada di bawah ${divider} pada ${year}. Posisi ini relatif terhadap daerah lain dan bukan berarti risiko sudah tidak ada.`
          : 'Belum ada data lengkap untuk menempatkan wilayah ini pada kuadran.'
  const decision = assessment === 'Kritis'
    ? {
        status: 'PERLU VERIFIKASI LINTAS SEKTOR',
        title: 'Masukkan ke daftar asesmen awal',
        action: 'Koordinasikan Dinas Pangan, Dinas Sosial, dan Bappeda untuk memeriksa kondisi wilayah sebelum memilih bentuk dukungan.',
        evidence: `P0 ${format(selected.p0)} dan PoU ${format(selected.pou)} sama-sama berada di atas garis pembanding. Cocokkan dengan indikator FSVA/IKP dan data rumah tangga tahun yang sama atau terdekat.`,
        next: 'Jika data lokal mengonfirmasi masalah ketersediaan atau akses pangan, susun respons lintas sektor. Jika tidak, catat sebagai pemantauan dan jangan tetapkan bantuan dari indeks ini saja.',
      }
    : assessment === 'Rawan tersembunyi'
      ? {
          status: 'CEK AKSES PANGAN',
          title: 'Jangan gunakan P0 sebagai satu-satunya saringan',
          action: 'Minta Dinas Pangan memeriksa keterjangkauan harga, ketersediaan di pasar, dan hambatan distribusi di wilayah ini.',
          evidence: `PoU ${format(selected.pou)} berada di atas garis pembanding, sementara P0 ${format(selected.p0)} lebih rendah. Bandingkan dengan aspek keterjangkauan dan ketersediaan pada FSVA/IKP.`,
          next: 'Jika indikator akses menguatkan temuan, prioritaskan asesmen kelompok terdampak meskipun P0 daerah tidak tinggi. Jika tidak, lanjutkan pemantauan PoU.',
        }
      : assessment === 'Miskin tapi cukup pangan'
        ? {
            status: 'PISAHKAN KEPUTUSAN PROGRAM',
            title: 'Tindak lanjuti kemiskinan tanpa mengasumsikan rawan pangan',
            action: 'Gunakan P0 untuk meninjau kebutuhan perlindungan sosial; periksa PoU dan data rumah tangga sebelum mengusulkan bantuan pangan.',
            evidence: `P0 ${format(selected.p0)} berada di atas garis pembanding, sedangkan PoU ${format(selected.pou)} berada di bawahnya.`,
            next: 'Jangan menaikkan prioritas bantuan pangan hanya dari P0. Cek kelompok rentan dan perubahan PoU sebelum menentukan respons pangan.',
          }
        : assessment === 'Relatif aman'
          ? {
              status: 'PEMANTAUAN RUTIN',
              title: 'Belum ada sinyal gabungan untuk eskalasi',
              action: 'Pertahankan pemantauan P0 dan PoU pada siklus data berikutnya, terutama bila kondisi harga atau distribusi berubah.',
              evidence: `Kedua indikator berada di bawah garis pembanding pada ${year}; ini posisi relatif antardaerah dan bukan bukti bahwa semua rumah tangga aman.`,
              next: 'Tinjau ulang bila PoU melewati garis pembanding atau data FSVA/IKP dan laporan daerah memberi sinyal kerentanan baru.',
            }
          : {
              status: 'DATA BELUM LENGKAP',
              title: 'Tunda pemeringkatan sampai nilai diverifikasi',
              action: 'Pastikan P0 dan PoU tersedia untuk tahun yang sama dan cocokkan cakupan wilayah.',
              evidence: 'Tanpa dua indikator lengkap, kuadran dan indeks tidak cukup untuk mendukung prioritas.',
              next: 'Setelah data diverifikasi, ulangi penilaian dan bandingkan dengan informasi akses pangan daerah.',
            }
  const risingPou = change?.pou != null && change.pou > 0
  const changeText = (value: number | null | undefined) => value == null ? 'belum tersedia' : `${value > 0 ? 'naik' : value < 0 ? 'turun' : 'tidak berubah'} ${number(Math.abs(value), 1)} poin persentase`

  return <aside className="profile-drawer"><button className="drawer-close" onClick={onClose} aria-label="Tutup profil">×</button><div className="drawer-overline">PROFIL DAERAH · {year}</div><h2>{region.type} {region.name}</h2><p className="drawer-province">{provinceName(region.province)}</p><div className="drawer-metrics"><div><span>Kemiskinan (P0)</span><b>{format(selected.p0)}</b></div><div><span>Kerentanan pangan (PoU)</span><b>{format(selected.pou)}</b></div></div><div className="drawer-quadrant"><span className={`quadrant-tag ${assessment === 'Kritis' ? 'tag-critical' : assessment === 'Rawan tersembunyi' ? 'tag-hidden' : ''}`}>{assessment}</span><span>Indeks prioritas <b>{priority == null ? '—' : number(priority * 100, 0)}</b></span></div><div className="profile-interpretation"><strong>Arti angka untuk wilayah ini</strong><p>{description}</p><small className="profile-cut">Garis {split === 'median' ? 'median' : 'rata-rata'}: P0 {format(p0Cut)}, PoU {format(pouCut)}.</small>{baseline && <small>Dibanding 2021: P0 {changeText(change?.p0)}; PoU {changeText(change?.pou)}.</small>}</div><section className="decision-card"><div className="decision-status">{decision.status}</div><h3>{decision.title}</h3><div className="decision-step"><b>1 · Tindakan awal</b><p>{decision.action}</p></div><div className="decision-step"><b>2 · Data yang perlu dicek</b><p>{decision.evidence}</p></div><div className="decision-step"><b>3 · Keputusan setelah verifikasi</b><p>{decision.next}</p></div>{risingPou && <p className="decision-trend">Perhatian tren: PoU naik {number(change?.pou ?? 0, 1)} poin persentase dibanding 2021. Periksa kondisi terbaru sebelum menetapkan urutan tindak lanjut.</p>}<a className="decision-source" href="https://fsva.badanpangan.go.id/" target="_blank" rel="noreferrer">Bandingkan dengan FSVA/IKP Bapanas ↗</a></section><div className="drawer-chart-title">Tren dan pembanding <span>2021–2025</span></div><ProfileTrendChart data={series} /><div className="drawer-source">FSVA/IKP mencakup dimensi ketersediaan, keterjangkauan, dan pemanfaatan pangan. Gunakan data tahun yang sama atau catat perbedaan tahun. Usulan ini bukan penetapan penerima bantuan.</div></aside>
}

function IntroductionTour({ step, onClose, onBack, onNext, onExplore }: { step: number; onClose: () => void; onBack: () => void; onNext: () => void; onExplore: () => void }) {
  const dialogRef = useRef<HTMLElement>(null)
  const content = tourSteps[step]
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const priorOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight') onNext()
      if (event.key === 'ArrowLeft' && step > 0) onBack()
      if (event.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])')
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = priorOverflow
      window.removeEventListener('keydown', handleKey)
      previous?.focus()
    }
  }, [onBack, onClose, onNext, step])

  return <div className="tour-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="tour-dialog" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1} ref={dialogRef}>
      <div className="tour-topline"><span className="tour-brand"><img src="/indonesia-tumbuh-mark.svg?v=2" alt=""/> PanganLens</span><button className="tour-skip" onClick={onClose}>Lewati panduan <span aria-hidden="true">×</span></button></div>
      <div className="tour-body"><div className="tour-kicker"><i/> {content.kicker}</div><h2 id="tour-title">{content.title}</h2><p>{content.body}</p><div className="tour-note"><span aria-hidden="true">i</span>{content.note}</div></div>
      <div className="tour-footer"><div className="tour-progress" aria-label={`Langkah ${step + 1} dari ${tourSteps.length}`}>{tourSteps.map((item, index) => <i key={item.kicker} className={index === step ? 'current' : index < step ? 'done' : ''}/>)}</div><span className="tour-count">{String(step + 1).padStart(2, '0')} <em>/ {String(tourSteps.length).padStart(2, '0')}</em></span><div className="tour-actions">{step > 0 && <button className="tour-back" onClick={onBack}>Kembali</button>}{step < tourSteps.length - 1 ? <button className="tour-next" onClick={onNext}>Lanjut <span aria-hidden="true">→</span></button> : <button className="tour-next" onClick={onExplore}>Mulai eksplorasi <span aria-hidden="true">→</span></button>}</div></div>
    </section>
  </div>
}

function App() {
  const [page, setPage] = useState<Page>('overview')
  const [year, setYear] = useState(2025)
  const [tourOpen, setTourOpen] = useState(() => !hasSeenIntroduction())
  const [tourStep, setTourStep] = useState(0)
  const [dataSnapshot, setDataSnapshot] = useState(dataset)
  const [usingSupabase, setUsingSupabase] = useState(false)
  const [province, setProvince] = useState('Semua provinsi')
  const [metric, setMetric] = useState<Metric>('priority')
  const [rankMetric, setRankMetric] = useState<Metric>('priority')
  const [rankOrder, setRankOrder] = useState<'top' | 'bottom'>('top')
  const [regionSearch, setRegionSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [focusRevision, setFocusRevision] = useState(0)
  const [pouWeight, setPouWeight] = useState(50)
  const [split, setSplit] = useState<'median' | 'mean'>('median')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [geo, setGeo] = useState<FeatureCollection<Geometry, { shapeName?: string }> | null>(null)
  const [geoError, setGeoError] = useState(false)

  useEffect(() => {
    fetch('/geo/kabkota-simplified.geojson').then((response) => {
      if (!response.ok) throw new Error('GeoJSON tidak tersedia')
      return response.json()
    }).then((data: FeatureCollection<Geometry, { shapeName?: string }>) => setGeo(data)).catch(() => setGeoError(true))
  }, [])

  useEffect(() => {
    let active = true
    async function loadRemoteData() {
      try {
        if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) return
        const { supabase } = await import('./lib/supabaseClient')
        if (!supabase) return
        const [regionResult, provinceResult] = await Promise.all([
          supabase.from('regions').select('region_id,name,type,province').order('region_id'),
          supabase.from('province_year').select('province,year,p0_province,pou_province').order('province').order('year'),
        ])
        if (regionResult.error || provinceResult.error || !regionResult.data?.length || !provinceResult.data?.length) return
        const indicators: typeof dataSnapshot.indicators = []
        for (let start = 0; ; start += 1000) {
          const result = await supabase.from('indicators').select('region_id,year,p0,pou').order('region_id').order('year').range(start, start + 999)
          if (result.error || !result.data) return
          indicators.push(...result.data as typeof dataSnapshot.indicators)
          if (result.data.length < 1000) break
        }
        if (active && indicators.length) {
          setDataSnapshot({ regions: regionResult.data as typeof dataSnapshot.regions, indicators, province_year: provinceResult.data as typeof dataSnapshot.province_year })
          setUsingSupabase(true)
        }
      } catch {
        // The checked-in data snapshot keeps the dashboard usable during a network outage.
      }
    }
    void loadRemoteData()
    return () => { active = false }
  }, [])

  const regionsById = useMemo(() => new Map(dataSnapshot.regions.map((region) => [region.region_id, region])), [])
  const observations = useMemo(() => dataSnapshot.indicators.map((row) => {
    const region = regionsById.get(row.region_id)
    return { ...row, name: region?.name ?? row.name, type: region?.type ?? '', province: region?.province ?? row.province }
  }), [regionsById])
  const provinces = useMemo(() => ['Semua provinsi', ...Array.from(new Set(dataSnapshot.regions.map((region) => region.province))).sort((a, b) => a.localeCompare(b, 'id'))], [])
  const searchMatches = useMemo(() => {
    const query = regionSearch.trim().toLocaleLowerCase('id-ID')
    if (!query) return []
    return dataSnapshot.regions.filter((region) => `${region.name} ${region.province}`.toLocaleLowerCase('id-ID').includes(query)).slice(0, 7)
  }, [dataSnapshot.regions, regionSearch])
  const nationalPou = dataSnapshot.province_year.find((row) => row.year === year && row.province === 'INDONESIA')?.pou_province ?? null
  const yearRows = useMemo(() => observations.filter((row) => row.year === year), [observations, year])
  const currentRows = useMemo(() => yearRows.filter((row) => province === 'Semua provinsi' || row.province === province), [yearRows, province])
  const validP0 = currentRows.filter((row) => row.p0 != null)
  const validPou = currentRows.filter((row) => row.pou != null)
  const yearP0 = yearRows.filter((row) => row.p0 != null)
  const yearPou = yearRows.filter((row) => row.pou != null)
  const meanP0 = validP0.length ? validP0.reduce((sum, row) => sum + (row.p0 ?? 0), 0) / validP0.length : 0
  const meanPou = validPou.length ? validPou.reduce((sum, row) => sum + (row.pou ?? 0), 0) / validPou.length : 0
  const displayPou = province === 'Semua provinsi' ? nationalPou : meanPou
  const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b)
    if (!sorted.length) return 0
    const middle = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
  }
  const p0Cut = split === 'median' ? median(yearP0.map((row) => row.p0 ?? 0)) : yearP0.reduce((sum, row) => sum + (row.p0 ?? 0), 0) / Math.max(1, yearP0.length)
  const pouCut = split === 'median' ? median(yearPou.map((row) => row.pou ?? 0)) : yearPou.reduce((sum, row) => sum + (row.pou ?? 0), 0) / Math.max(1, yearPou.length)
  const p0Min = Math.min(...yearP0.map((row) => row.p0 ?? 0)); const p0Max = Math.max(...yearP0.map((row) => row.p0 ?? 0))
  const pouMin = Math.min(...yearPou.map((row) => row.pou ?? 0)); const pouMax = Math.max(...yearPou.map((row) => row.pou ?? 0))
  const scored = useMemo(() => currentRows.map((row) => {
    const p0Norm = row.p0 == null || p0Max === p0Min ? 0 : (row.p0 - p0Min) / (p0Max - p0Min)
    const pouNorm = row.pou == null || pouMax === pouMin ? 0 : (row.pou - pouMin) / (pouMax - pouMin)
    const priority = row.p0 == null || row.pou == null ? null : (pouWeight / 100) * pouNorm + (1 - pouWeight / 100) * p0Norm
    const quadrant = row.p0 == null || row.pou == null ? 'Data tidak lengkap' : row.p0 >= p0Cut && row.pou >= pouCut ? 'Kritis' : row.p0 < p0Cut && row.pou >= pouCut ? 'Rawan tersembunyi' : row.p0 < p0Cut && row.pou < pouCut ? 'Relatif aman' : 'Miskin tapi cukup pangan'
    return { ...row, priority, quadrant }
  }).filter((row) => row.priority != null), [currentRows, p0Max, p0Min, pouMax, pouMin, pouWeight, p0Cut, pouCut])
  const sortedPriority = [...scored].sort((a, b) => (b.priority ?? -1) - (a.priority ?? -1))
  const scoresById = new Map(scored.map((row) => [row.region_id, row]))
  const rankedRows = currentRows.filter((row) => rankMetric === 'priority' ? scoresById.has(row.region_id) : rankMetric === 'p0' ? row.p0 != null : row.pou != null).map((row) => ({ ...row, ...scoresById.get(row.region_id) }))
  const exploreRanking = rankedRows.sort((a, b) => (rankOrder === 'top' ? -1 : 1) * (metricValue(a, rankMetric) - metricValue(b, rankMetric)))
  const critical = scored.filter((row) => row.quadrant === 'Kritis').length
  const hidden = scored.filter((row) => row.quadrant === 'Rawan tersembunyi').length
  const correlationByYear = [2021, 2022, 2023, 2024, 2025].map((targetYear) => {
    const complete = observations.filter((row) => row.year === targetYear && (province === 'Semua provinsi' || row.province === province) && row.p0 != null && row.pou != null)
    const p0Values = complete.map((row) => row.p0 as number)
    const pouValues = complete.map((row) => row.pou as number)
    return { year: targetYear, count: complete.length, pearson: pearson(p0Values, pouValues), spearman: pearson(ranks(p0Values), ranks(pouValues)) }
  })
  const currentCorrelation = correlationByYear.find((row) => row.year === year)
  const hiddenLeaders = scored.filter((row) => row.quadrant === 'Rawan tersembunyi').sort((a, b) => (b.pou ?? 0) - (a.pou ?? 0)).slice(0, 3)
  const criticalLeaders = scored.filter((row) => row.quadrant === 'Kritis').sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)).slice(0, 3)
  const selected = selectedId ? observations.find((row) => row.region_id === selectedId && row.year === year) : null
  const selectedRegion = selectedId ? regionsById.get(selectedId) : undefined
  const selectedAssessment = !selected || selected.p0 == null || selected.pou == null ? 'Data tidak lengkap' : selected.p0 >= p0Cut && selected.pou >= pouCut ? 'Kritis' : selected.p0 < p0Cut && selected.pou >= pouCut ? 'Rawan tersembunyi' : selected.p0 < p0Cut && selected.pou < pouCut ? 'Relatif aman' : 'Miskin tapi cukup pangan'
  const selectedPriority = selected?.p0 == null || selected.pou == null ? null : (pouWeight / 100) * (pouMax === pouMin ? 0 : (selected.pou - pouMin) / (pouMax - pouMin)) + (1 - pouWeight / 100) * (p0Max === p0Min ? 0 : (selected.p0 - p0Min) / (p0Max - p0Min))
  const selectedBaseline = selectedId ? observations.find((row) => row.region_id === selectedId && row.year === 2021) : undefined
  const selectedChange = selected && selectedBaseline ? { p0: selected.p0 == null || selectedBaseline.p0 == null ? null : selected.p0 - selectedBaseline.p0, pou: selected.pou == null || selectedBaseline.pou == null ? null : selected.pou - selectedBaseline.pou } : null

  function chooseRegion(regionId: string) {
    const region = regionsById.get(regionId)
    if (!region) return
    setSelectedId(regionId)
    setRegionSearch(region.name)
    setSearchOpen(false)
    setFocusRevision((revision) => revision + 1)
  }

  function finishTour(destination: Page = page) {
    try { localStorage.setItem(TOUR_KEY, 'true') } catch { /* Keep this session usable if storage is disabled. */ }
    setTourOpen(false)
    setPage(destination)
  }

  function downloadCsv() {
    const headers = ['rank', 'region_id', 'region', 'province', 'year', 'p0_percent', 'pou_percent', 'priority_index_0_100', 'quadrant']
    const quote = (value: string | number | null | undefined) => `"${String(value ?? '').replaceAll('"', '""')}"`
    const rows = exploreRanking.map((row, index) => [index + 1, row.region_id, row.name, row.province, row.year, row.p0, row.pou, row.priority == null ? '' : +(row.priority * 100).toFixed(4), row.quadrant])
    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(quote).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    const slug = province === 'Semua provinsi' ? 'semua-wilayah' : province.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    link.href = url
    link.download = `panganlens-${year}-${slug}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function downloadDecisionBrief() {
    const scope = province === 'Semua provinsi' ? 'Nasional (seluruh provinsi)' : provinceName(province)
    const regionLines = (rows: typeof criticalLeaders, label: string) => rows.length
      ? rows.map((row, index) => `${index + 1}. ${row.type} ${row.name}, ${provinceName(row.province)} — P0 ${format(row.p0)}, PoU ${format(row.pou)}, indeks ${number((row.priority ?? 0) * 100, 0)}/100.`)
      : [`Tidak ada wilayah dalam kelompok ${label} pada cakupan terpilih.`]
    const lines = [
      'PANGANLENS | RINGKASAN UNTUK TINJAUAN KEPUTUSAN',
      `Cakupan: ${scope} | Tahun data: ${year} | Dibuat: ${new Date().toLocaleDateString('id-ID')}`,
      '',
      'RINGKASAN SINYAL',
      `• ${critical} wilayah berada pada kuadran kritis (P0 dan PoU di atas garis ${split === 'median' ? 'median' : 'rata-rata'} cakupan nasional: P0 ${format(p0Cut)}, PoU ${format(pouCut)}).`,
      `• ${hidden} wilayah berada pada kuadran rawan tersembunyi (PoU tinggi dengan P0 relatif rendah).`,
      `• Bobot indeks saat ini: PoU ${pouWeight}% dan P0 ${100 - pouWeight}%. Indeks mengurutkan nilai relatif per tahun, bukan ukuran besaran kebutuhan anggaran.`,
      '',
      'DAFTAR VERIFIKASI AWAL — KUADRAN KRITIS',
      ...regionLines(criticalLeaders, 'kritis'),
      '',
      'DAFTAR VERIFIKASI AWAL — RAWAN TERSEMBUNYI',
      ...regionLines(hiddenLeaders, 'rawan tersembunyi'),
      '',
      'TINDAK LANJUT YANG DISARANKAN',
      '1. Cocokkan P0 dan PoU dengan data FSVA/IKP, harga dan ketersediaan pangan, serta informasi rumah tangga terbaru.',
      '2. Bila kondisi lokal mengonfirmasi hambatan pangan, lakukan asesmen lintas sektor untuk menentukan respons yang sesuai.',
      '3. Bila temuan tidak terkonfirmasi, dokumentasikan alasan dan lanjutkan pemantauan; jangan tetapkan penerima bantuan hanya dari indeks atau kuadran.',
      '',
      'BATAS PENGGUNAAN',
      'Ringkasan ini adalah alat penyaringan awal dari data agregat. PoU merupakan estimasi survei. Verifikasi tahun, cakupan, dan kondisi lokal sebelum keputusan program atau anggaran.',
      'Sumber pembanding: FSVA/IKP Badan Pangan Nasional — https://fsva.badanpangan.go.id/',
    ]
    const blob = new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const slug = province === 'Semua provinsi' ? 'nasional' : province.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    link.href = url
    link.download = `panganlens-ringkasan-keputusan-${year}-${slug}.txt`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const mapFeatures = useMemo(() => {
    if (!geo) return null
    return {
      ...geo,
      features: geo.features.map((feature) => {
        const name = (feature.properties as { shapeName?: string } | null)?.shapeName ?? ''
        const region = dataSnapshot.regions.find((item) => normalizeName(item.name) === normalizeName(name))
        return { ...feature, properties: { ...feature.properties, region_id: region?.region_id } }
      }).filter((feature) => (feature.properties as { region_id?: string }).region_id),
    } as FeatureCollection<Geometry, { shapeName?: string; region_id?: string }>
  }, [geo])

  const provinceTrend = dataSnapshot.province_year.filter((row) => row.province !== 'INDONESIA' && (row.province === province || province === 'Semua provinsi')).reduce<Record<number, { year: number; p0: number; pou: number; p0Count: number; pouCount: number }>>((acc, row) => {
    const item = acc[row.year] ?? { year: row.year, p0: 0, pou: 0, p0Count: 0, pouCount: 0 }
    if (row.p0_province != null) { item.p0 += row.p0_province; item.p0Count += 1 }
    if (row.pou_province != null) { item.pou += row.pou_province; item.pouCount += 1 }
    acc[row.year] = item
    return acc
  }, {})
  const trend = Object.values(provinceTrend).sort((a, b) => a.year - b.year).map((row) => ({ year: row.year, p0: row.p0Count ? +(row.p0 / row.p0Count).toFixed(2) : null, pou: row.pouCount ? +(row.pou / row.pouCount).toFixed(2) : null }))
  const selectedTrend = selectedId ? [2021, 2022, 2023, 2024, 2025].map((targetYear) => {
    const point = observations.find((row) => row.region_id === selectedId && row.year === targetYear)
    const provincePoint = dataSnapshot.province_year.find((row) => row.province === selectedRegion?.province && row.year === targetYear)
    const nationalPoint = dataSnapshot.province_year.find((row) => row.province === 'INDONESIA' && row.year === targetYear)
    return { year: targetYear, p0: point?.p0 ?? null, pou: point?.pou ?? null, p0Province: provincePoint?.p0_province ?? null, pouProvince: provincePoint?.pou_province ?? null, pouNational: nationalPoint?.pou_province ?? null }
  }) : trend

  function metricValue(row: { p0: number | null; pou: number | null; priority?: number | null }, selectedMetric: Metric) {
    return selectedMetric === 'p0' ? row.p0 ?? -1 : selectedMetric === 'pou' ? row.pou ?? -1 : row.priority ?? -1
  }
  function valueForRegion(regionId: string, selectedMetric: Metric) {
    const row = scored.find((item) => item.region_id === regionId)
    return row ? metricValue(row, selectedMetric) : null
  }
  const mapRanking = [...(metric === 'p0' ? validP0 : metric === 'pou' ? validPou : scored)].sort((a, b) => metricValue(b, metric) - metricValue(a, metric))
  function mapStyle(feature?: Feature<Geometry, { region_id?: string }> | null) {
    const value = feature?.properties.region_id ? valueForRegion(feature.properties.region_id, metric) : null
    const observed = metric === 'p0' ? validP0 : metric === 'pou' ? validPou : scored
    const values = observed.map((row) => metricValue(row, metric)).filter((number) => number >= 0)
    const min = Math.min(...values), max = Math.max(...values)
    const ratio = value == null || max === min ? 0 : (value - min) / (max - min)
    const colors = ['#e4f2ef', '#b7ddd5', '#77bfb0', '#3c9587', '#146b61']
    const color = colors[Math.min(colors.length - 1, Math.floor(ratio * colors.length))]
    const isSelected = feature?.properties.region_id === selectedId
    return { fillColor: value == null ? '#e9ece9' : color, weight: isSelected ? 2 : 0.7, opacity: 1, color: isSelected ? '#174f45' : '#fff', fillOpacity: 0.94 }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#beranda" onClick={(event) => { event.preventDefault(); setPage('overview') }}>
        <img className="brand-logo" src="/indonesia-tumbuh-mark.svg?v=2" alt="Logo Indonesia Tumbuh"/><span className="brand-name">Pangan<span>Lens</span><small>DATA UNTUK KEBIJAKAN</small></span>
      </a>
      <div className="nav-label">MENU UTAMA</div>
      <nav className="main-nav" aria-label="Navigasi utama">
        {navItems.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}><Icon>{item.icon}</Icon>{item.label}{page === item.id && <span className="nav-current" />}</button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><span className="note-icon">✳</span><strong>Data untuk tindakan.</strong><p>Melihat kerentanan pangan adalah langkah awal untuk menjangkau lebih banyak keluarga.</p><button onClick={() => setPage('method')}>Tentang dashboard <span>↗</span></button></div>
        <div className="sidebar-profile"><div className="avatar">ID</div><div><strong>Indonesia</strong><small>Data wilayah • 2021–2025</small></div><span className="profile-dot" /></div>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div className="breadcrumbs">PanganLens <span>/</span> {page === 'overview' ? 'Ringkasan' : page === 'explore' ? 'Eksplorasi data' : 'Metodologi'}</div><div className="top-actions"><span className="data-live"><i /> {usingSupabase ? 'Terhubung ke Supabase' : 'Dataset lokal'}</span><button className="help-button" onClick={() => { setTourStep(0); setTourOpen(true) }}><span aria-hidden="true">?</span>Panduan</button></div></header>
      <div className="page-content">
        <div className="page-heading"><div><div className="eyebrow"><span>●</span> PEMANTAUAN KETAHANAN PANGAN</div><h1>{page === 'overview' ? 'Peta kerentanan pangan' : page === 'explore' ? 'Eksplorasi wilayah' : 'Metodologi & sumber data'}</h1><p>{page === 'overview' ? 'Memahami irisan kemiskinan dan kecukupan konsumsi pangan di Indonesia.' : page === 'explore' ? 'Bandingkan indikator dan temukan daerah yang perlu mendapat perhatian.' : 'Transparansi definisi, perhitungan, sumber, dan keterbatasan data.'}</p></div><div className="heading-controls"><label className="select-wrap"><span>Tahun</span><select aria-label="Pilih tahun" value={year} onChange={(event) => setYear(Number(event.target.value))}>{[2025, 2024, 2023, 2022, 2021].map((value) => <option key={value}>{value}</option>)}</select><b>⌄</b></label><label className="select-wrap province-select"><span>Wilayah</span><select aria-label="Pilih provinsi" value={province} onChange={(event) => setProvince(event.target.value)}>{provinces.map((value) => <option key={value}>{value === 'Semua provinsi' ? value : provinceName(value)}</option>)}</select><b>⌄</b></label></div></div>

        {page === 'method' ? <Methodology /> : <>
          <section className="kpi-grid" aria-label="Ringkasan indikator">
            <article className="kpi-card"><div className="kpi-top"><span>Rata-rata kemiskinan daerah</span><span className="kpi-icon orange">↘</span></div><div className="kpi-value">{format(meanP0)}</div><div className="kpi-foot"><span className="mini-line orange-line">⌁</span><span>Rata-rata kabupaten/kota</span><b className="period-tag">{year}</b></div></article>
            <article className="kpi-card"><div className="kpi-top"><span>Prevalensi ketidakcukupan pangan</span><span className="kpi-icon green">⌁</span></div><div className="kpi-value">{format(displayPou)}</div><div className="kpi-foot"><span className="mini-line green-line">⌁</span><span>PoU · estimasi berbasis survei</span><b className="period-tag">{year}</b></div></article>
            <article className="kpi-card"><div className="kpi-top"><span>Daerah prioritas tinggi</span><span className="kpi-icon red">◎</span></div><div className="kpi-value">{critical}<small> daerah</small></div><div className="kpi-foot"><span className="priority-dot" /><span>P0 dan PoU di atas garis tengah</span><b className="period-tag">{year}</b></div></article>
            <article className="kpi-card"><div className="kpi-top"><span>Kerentanan tersembunyi</span><span className="kpi-icon purple">◌</span></div><div className="kpi-value">{hidden}<small> daerah</small></div><div className="kpi-foot"><span className="priority-dot purple-dot" /><span>PoU tinggi, kemiskinan lebih rendah</span><b className="period-tag">{year}</b></div></article>
          </section>

          <section className="visual-grid">
            <article className="panel map-panel"><div className="panel-heading"><div><div className="panel-title-row"><h2>Peta sebaran daerah</h2><span className="badge">INTERAKTIF</span></div><p>Jelajahi variasi kerentanan antar kabupaten/kota.</p></div><label className="compact-select"><select aria-label="Indikator peta" value={metric} onChange={(event) => setMetric(event.target.value as Metric)}><option value="priority">Indeks prioritas</option><option value="p0">Kemiskinan (P0)</option><option value="pou">Kerentanan pangan (PoU)</option></select><span>⌄</span></label></div>
              <div className="map-search"><label className="map-search-input"><span aria-hidden="true">⌕</span><input aria-label="Cari kabupaten, kota, atau provinsi" placeholder="Cari kabupaten, kota, atau provinsi…" value={regionSearch} onFocus={() => setSearchOpen(true)} onChange={(event) => { setRegionSearch(event.target.value); setSearchOpen(true) }} onKeyDown={(event) => { if (event.key === 'Enter' && searchMatches[0]) chooseRegion(searchMatches[0].region_id); if (event.key === 'Escape') setSearchOpen(false) }}/>{regionSearch && <button type="button" aria-label="Hapus pencarian" onClick={() => { setRegionSearch(''); setSearchOpen(false) }}>×</button>}</label>{searchOpen && regionSearch.trim() && <div className="search-results" role="listbox" aria-label="Hasil pencarian wilayah">{searchMatches.length ? searchMatches.map((region) => <button type="button" role="option" aria-selected={selectedId === region.region_id} key={region.region_id} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseRegion(region.region_id)}><span className="result-pin">⌖</span><span><strong>{region.name}</strong><small>{provinceName(region.province)} · {region.type.toLowerCase()}</small></span><span className="result-arrow">↗</span></button>) : <div className="no-results">Wilayah tidak ditemukan.</div>}</div>}</div>
              <div className="map-wrap">{mapFeatures ? <MapContainer center={[-2.4, 118]} zoom={4.45} minZoom={3.5} maxZoom={8} scrollWheelZoom={false} zoomControl className="indonesia-map"><MapFocus features={mapFeatures} regionId={selectedId} revision={focusRevision}/><TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><GeoJSON key={`${year}-${metric}-${province}`} data={mapFeatures as FeatureCollection<Geometry, { region_id?: string; shapeName?: string }>} style={(feature) => mapStyle(feature)} onEachFeature={(feature, layer) => {
                const id = feature.properties?.region_id
                const region = id ? regionsById.get(id) : undefined
                const value = id ? valueForRegion(id, metric) : null
                const row = id ? scored.find((item) => item.region_id === id) : undefined
                const rank = id ? mapRanking.findIndex((item) => item.region_id === id) + 1 : 0
                const shown = value == null ? 'Data tidak tersedia' : metric === 'priority' ? number(value * 100, 0) : format(value)
                layer.bindTooltip(`<strong>${region?.type ?? 'Wilayah'} ${region?.name ?? feature.properties?.shapeName ?? ''}</strong><br/>${metric === 'p0' ? 'Kemiskinan' : metric === 'pou' ? 'PoU' : 'Indeks prioritas'}: ${shown}${rank ? `<br/>Peringkat: #${rank}` : ''}${row ? `<br/>Kuadran: ${row.quadrant}` : ''}`, { sticky: true, className: 'map-tooltip' })
                layer.on({ click: () => id && setSelectedId(id), mouseover: (event) => event.target.setStyle({ weight: 1.6, color: '#285e54', fillOpacity: 1 }), mouseout: (event) => event.target.setStyle(mapStyle(feature)) })
              }} /></MapContainer> : <div className="map-loading">{geoError ? 'Peta tidak dapat dimuat. Angka indikator tetap tersedia di grafik.' : <><span className="spinner" /> Memuat peta Indonesia…</>}</div>}
              <div className="map-legend"><span>Lebih rendah</span><i className="legend-swatch s1"/><i className="legend-swatch s2"/><i className="legend-swatch s3"/><i className="legend-swatch s4"/><i className="legend-swatch s5"/><span>Lebih tinggi</span></div><div className="map-caption">Batas wilayah: geoBoundaries · CC BY 4.0</div></div>
              <div className="map-footer"><span><i className="footer-dot"/> {scored.length} kabupaten/kota dengan data lengkap</span><button onClick={() => setPage('explore')}>Jelajahi data <span>→</span></button></div>
            </article>

            <article className="panel trend-panel"><div className="panel-heading"><div><h2>Gambaran {province === 'Semua provinsi' ? 'nasional' : provinceName(province)}</h2><p>{province === 'Semua provinsi' ? 'Rata-rata nilai agregat antarprovinsi, 2021–2025.' : 'Nilai agregat provinsi terpilih, 2021–2025.'}</p></div><button className="more-button" onClick={() => setPage('explore')} aria-label="Lihat detail">···</button></div><div className="chart-legend"><span><i className="legend-dot poverty"/> Kemiskinan</span><span><i className="legend-dot food"/> Kerentanan pangan</span></div><div className="trend-chart"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={trend} margin={{ top: 20, right: 0, left: -24, bottom: 0 }}><defs><linearGradient id="p0Fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#df8a50" stopOpacity={0.14}/><stop offset="100%" stopColor="#df8a50" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0ee" strokeDasharray="3 4"/><XAxis dataKey="year" tickLine={false} axisLine={false} tick={{ fill: '#98a09a', fontSize: 11 }} tickFormatter={(value) => String(value).slice(2)}/><YAxis tickLine={false} axisLine={false} tick={{ fill: '#98a09a', fontSize: 11 }} tickFormatter={(value) => `${value}%`}/><Tooltip formatter={(value, name) => [format(Number(value)), name === 'p0' ? 'Kemiskinan (P0)' : 'Kerentanan pangan (PoU)']} labelFormatter={(label) => `Tahun ${label}`} contentStyle={{ borderRadius: 10, borderColor: '#e9eeeb', fontSize: 12 }}/><Area type="monotone" dataKey="p0" stroke="#d8854d" fill="url(#p0Fill)" strokeWidth={2.4} activeDot={{ r: 4 }}/><Line type="monotone" dataKey="pou" stroke="#397e70" strokeWidth={2.4} dot={{ r: 3, fill: '#397e70', strokeWidth: 0 }} activeDot={{ r: 4 }}/></ComposedChart></ResponsiveContainer></div><div className="trend-insight"><span className="insight-icon">↗</span><span><strong>{year}</strong> · PoU {province === 'Semua provinsi' ? 'nasional' : 'wilayah terpilih'} <b>{format(displayPou)}</b>; tren P0 merangkum rata-rata provinsi.</span></div><div className="chart-source">Sumber: BPS · Bapanas <span>•</span> Persentase</div></article>
          </section>

          <section className="bottom-grid">
            <article className="panel ranking-panel"><div className="panel-heading"><div><h2>Daerah dengan indeks tertinggi</h2><p>Gabungan relatif P0 dan PoU · {year}</p></div><button className="text-link" onClick={() => setPage('explore')}>Lihat semua <span>→</span></button></div><div className="ranking-list">{sortedPriority.slice(0, 6).map((row, index) => <button className={`rank-row ${selectedId === row.region_id ? 'rank-selected' : ''}`} key={row.region_id} onClick={() => setSelectedId(row.region_id)}><span className={`rank-number ${index < 3 ? 'top-rank' : ''}`}>{String(index + 1).padStart(2, '0')}</span><span className="rank-name"><strong>{row.name}</strong><small>{provinceName(row.province)}</small></span><div className="rank-track"><i style={{ width: `${Math.max(5, (row.priority ?? 0) * 100)}%` }}/></div><b className="rank-score">{number((row.priority ?? 0) * 100, 0)}</b></button>)}</div><div className="ranking-footer">Skor indeks 0–100 <span>Dinormalisasi per tahun</span></div></article>
            <article className="panel scatter-panel"><div className="panel-heading"><div><h2>Potret kerentanan</h2><p>Posisi tiap daerah pada dua indikator.</p></div><button className="more-button" onClick={() => setPage('explore')} aria-label="Lihat eksplorasi">↗</button></div><div className="scatter-options"><label><input type="radio" checked={split === 'median'} onChange={() => setSplit('median')}/> Median</label><label><input type="radio" checked={split === 'mean'} onChange={() => setSplit('mean')}/> Rata-rata</label></div><div className="scatter-chart"><ResponsiveContainer width="100%" height="100%"><ScatterChart margin={{ top: 8, right: 13, bottom: 4, left: -14 }}><CartesianGrid stroke="#eef1ef" strokeDasharray="3 4"/><XAxis type="number" dataKey="p0" name="Kemiskinan" domain={['dataMin - 2', 'dataMax + 2']} tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: '#a0a8a2' }} label={{ value: 'Kemiskinan (P0) →', position: 'insideBottom', offset: -2, fontSize: 9, fill: '#7e8881' }}/><YAxis type="number" dataKey="pou" name="PoU" domain={['dataMin - 2', 'dataMax + 2']} tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: '#a0a8a2' }} label={{ value: 'PoU (%)', angle: -90, position: 'insideLeft', fontSize: 9, fill: '#7e8881' }}/><ReferenceLine x={p0Cut} stroke="#bbc5be" strokeDasharray="4 4"/><ReferenceLine y={pouCut} stroke="#bbc5be" strokeDasharray="4 4"/><Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(value, name) => [format(Number(value)), name === 'p0' ? 'Kemiskinan' : 'PoU']} labelFormatter={(_, payload) => payload?.[0]?.payload?.name ?? ''}/><Scatter data={scored} onClick={(item) => item?.payload?.region_id && setSelectedId(item.payload.region_id)} cursor="pointer">{scored.map((row) => <Cell key={row.region_id} fill={row.quadrant === 'Kritis' ? '#dc8060' : row.quadrant === 'Rawan tersembunyi' ? '#d5a24d' : row.quadrant === 'Relatif aman' ? '#5b9c88' : '#718b9b'} fillOpacity={0.74}/>)}</Scatter></ScatterChart></ResponsiveContainer></div><div className="quadrant-legend"><span><i className="q-dot q-critical"/>Kritis <b>{critical}</b></span><span><i className="q-dot q-hidden"/>Rawan tersembunyi <b>{hidden}</b></span></div></article>
          </section>

          {page === 'explore' && <>
            <section className="panel explore-panel"><div className="panel-heading"><div><h2>{rankOrder === 'top' ? '10 daerah tertinggi' : '10 daerah terendah'}</h2><p>Pilih indikator dan bobot indeks untuk mengurutkan hasil.</p></div><div className="explore-controls"><label className="ranking-select">Indikator<select value={rankMetric} onChange={(event) => setRankMetric(event.target.value as Metric)}><option value="priority">Indeks prioritas</option><option value="p0">Kemiskinan (P0)</option><option value="pou">Kerentanan pangan (PoU)</option></select></label><div className="rank-switch"><button className={rankOrder === 'top' ? 'selected' : ''} onClick={() => setRankOrder('top')}>Top 10</button><button className={rankOrder === 'bottom' ? 'selected' : ''} onClick={() => setRankOrder('bottom')}>Bottom 10</button></div><div className="weight-control"><label htmlFor="weight">Bobot PoU <b>{pouWeight}%</b> <span>·</span> P0 <b>{100 - pouWeight}%</b></label><input id="weight" type="range" min="0" max="100" step="5" value={pouWeight} onChange={(event) => setPouWeight(Number(event.target.value))}/></div><button className="export-button" onClick={downloadCsv}><span aria-hidden="true">↓</span> Unduh CSV</button></div></div><div className="table-scroll"><table><thead><tr><th>PERINGKAT</th><th>KABUPATEN / KOTA</th><th>PROVINSI</th><th>P0</th><th>PoU</th><th>INDEKS</th><th>KUADRAN</th></tr></thead><tbody>{exploreRanking.slice(0, 10).map((row, index) => <tr key={row.region_id} onClick={() => setSelectedId(row.region_id)}><td>{String(index + 1).padStart(2, '0')}</td><td><strong>{row.name}</strong></td><td>{provinceName(row.province)}</td><td>{format(row.p0)}</td><td>{format(row.pou)}</td><td><b>{row.priority == null ? '—' : number(row.priority * 100, 0)}</b></td><td><span className={`quadrant-tag ${row.quadrant === 'Kritis' ? 'tag-critical' : row.quadrant === 'Rawan tersembunyi' ? 'tag-hidden' : ''}`}>{row.quadrant ?? 'Data tidak lengkap'}</span></td></tr>)}</tbody></table></div></section>
            <section className="analysis-grid">
              <article className="panel analysis-panel"><div className="panel-heading"><div><h2>Temuan dari data</h2><p>Dihitung ulang berdasarkan filter wilayah dan tahun terpilih.</p></div><span className="badge">{year}</span></div><div className="finding-list">
                <div className="finding"><span className="finding-index">01</span><div><strong>Prioritas indeks tertinggi</strong><p>{sortedPriority[0] ? <>{sortedPriority[0].name} ({provinceName(sortedPriority[0].province)}) memiliki indeks <b>{number((sortedPriority[0].priority ?? 0) * 100, 0)}</b> dari 100.</> : 'Belum ada data lengkap untuk filter ini.'}</p></div></div>
                <div className="finding"><span className="finding-index">02</span><div><strong>Kerentanan yang tak terlihat dari P0</strong><p><b>{hidden}</b> daerah masuk kuadran rawan tersembunyi. {hiddenLeaders.length ? <>PoU tertinggi pada kelompok ini terdapat di {hiddenLeaders.map((row) => row.name).join(', ')}.</> : 'Belum ada daerah dalam kuadran ini pada cakupan terpilih.'}</p></div></div>
                <div className="finding"><span className="finding-index">03</span><div><strong>Kemiskinan dan PoU bergerak bersama?</strong><p>Korelasi Pearson tahun {year} sebesar <b>{currentCorrelation?.pearson == null ? '—' : number(currentCorrelation.pearson, 2)}</b>, dihitung dari {currentCorrelation?.count ?? 0} daerah dengan data lengkap.</p></div></div>
              </div></article>
              <article className="panel analysis-panel"><div className="panel-heading"><div><h2>Arah tindak lanjut</h2><p>Usulan berbasis kelompok hasil kuadran, bukan penilaian dampak program.</p></div><button className="brief-download" onClick={downloadDecisionBrief}>Unduh ringkasan keputusan <span aria-hidden="true">↓</span></button></div><div className="recommend-list">
                <div className="recommendation decision-recommendation"><span className="recommend-bullet">01</span><div><strong>Verifikasi lebih dulu · {critical} daerah kritis</strong><p>{criticalLeaders.length ? <>Mulai dari {criticalLeaders.map((row) => `${row.name} (${provinceName(row.province)})`).join(', ')}{critical > criticalLeaders.length ? `, lalu ${critical - criticalLeaders.length} daerah berikutnya berdasarkan indeks` : ''}. Cocokkan P0 dan PoU dengan data FSVA/IKP, harga dan ketersediaan pangan, serta laporan rumah tangga tahun yang sama atau terdekat.</> : 'Belum ada daerah dengan P0 dan PoU sama-sama di atas garis pembanding. Pertahankan pemantauan dan tinjau ulang bila indikator berubah.'}</p>{criticalLeaders.length > 0 && <small>Keputusan: jika temuan lokal mengonfirmasi hambatan pangan, susun asesmen lintas sektor; jika tidak, catat sebagai pemantauan. Indeks saja belum cukup untuk menetapkan penerima bantuan.</small>}</div></div>
                <div className="recommendation decision-recommendation"><span className="recommend-bullet amber">02</span><div><strong>Jangan lewatkan · {hidden} daerah rawan tersembunyi</strong><p>{hiddenLeaders.length ? <>Periksa keterjangkauan harga, akses pasar, dan hambatan distribusi mulai dari {hiddenLeaders.map((row) => `${row.name} (PoU ${format(row.pou)})`).join(', ')}. P0 yang relatif rendah tidak meniadakan sinyal PoU tinggi.</> : 'Belum ada daerah di kelompok ini. Tetap pantau PoU agar kerentanan yang tidak tercermin pada kemiskinan tidak terlewat.'}</p>{hiddenLeaders.length > 0 && <small>Keputusan: bila data harga, akses, atau kondisi rumah tangga menguatkan sinyal, lanjutkan asesmen terarah; bila tidak, lanjutkan pemantauan PoU.</small>}</div></div>
              </div><div className="correlation-block"><div className="correlation-title"><strong>Korelasi P0 ↔ PoU</strong><span>Pearson · Spearman</span></div><div className="correlation-years">{correlationByYear.map((row) => <div className="correlation-year" key={row.year}><b>{row.year}</b><span>{row.pearson == null ? '—' : number(row.pearson, 2)}</span><span>{row.spearman == null ? '—' : number(row.spearman, 2)}</span><small>n={row.count}</small></div>)}</div></div></article>
            </section>
          </>}
        </>}
        <footer className="page-footer"><span>© 2026 PanganLens <i/> Dashboard eksplorasi data wilayah</span><button onClick={() => setPage('method')}>Metodologi & sumber <span>↗</span></button></footer>
      </div>
    </main>
    {selected && selectedRegion && <RegionProfile selected={selected} region={selectedRegion} assessment={selectedAssessment} priority={selectedPriority} change={selectedChange} series={selectedTrend} year={year} baseline={selectedBaseline} p0Cut={p0Cut} pouCut={pouCut} split={split} onClose={() => setSelectedId(null)} />}
    {tourOpen && <IntroductionTour step={tourStep} onClose={() => finishTour()} onBack={() => setTourStep((step) => Math.max(0, step - 1))} onNext={() => setTourStep((step) => Math.min(tourSteps.length - 1, step + 1))} onExplore={() => finishTour('explore')} />}
  </div>
}

function Methodology() {
  return <div className="method-grid"><article className="panel method-card"><span className="method-number">01</span><h2>Indikator yang digunakan</h2><p><strong>Kemiskinan (P0)</strong> adalah persentase penduduk yang berada di bawah garis kemiskinan menurut BPS.</p><p><strong>PoU</strong> mengukur prevalensi ketidakcukupan konsumsi pangan. PoU merupakan estimasi berbasis survei, bukan hitungan langsung setiap individu.</p><div className="method-meta">Cakupan: kabupaten/kota · 2021–2025</div></article><article className="panel method-card"><span className="method-number">02</span><h2>Indeks prioritas</h2><p>Setiap indikator dinormalisasi dengan metode min–max di dalam tahun yang sama, agar nilai P0 dan PoU dapat digabungkan pada skala sebanding.</p><div className="formula">Indeks = w<sub>PoU</sub> × PoU<sub>norm</sub> + w<sub>P0</sub> × P0<sub>norm</sub></div><p>Bobot awal 50:50 memberi pengaruh yang setara pada kedua dimensi. Bobot dapat diubah saat eksplorasi.</p></article><article className="panel method-card"><span className="method-number">03</span><h2>Kuadran dan data kosong</h2><p>Garis pemisah memakai median nasional kabupaten/kota untuk tahun terpilih (dapat diubah menjadi rata-rata). Kuadran menunjukkan posisi relatif, bukan penilaian absolut.</p><ul><li><b>Kritis:</b> P0 dan PoU di atas garis pemisah.</li><li><b>Rawan tersembunyi:</b> PoU tinggi, P0 lebih rendah.</li><li><b>Relatif aman:</b> kedua indikator lebih rendah.</li><li><b>Miskin, cukup pangan:</b> P0 tinggi, PoU lebih rendah.</li></ul><div className="method-meta">Data kosong tidak diimputasi. Data agregat provinsi Papua baru yang belum tersedia pada 2021–2023 tetap ditampilkan kosong.</div></article><article className="panel method-card"><span className="method-number">04</span><h2>Sumber dan penggunaan AI</h2><p><a href="https://www.bps.go.id/id/statistics-table/2/NjIxIzI%3D/persentase-penduduk-miskin-p0-menurut-kabupaten-kota.html" target="_blank" rel="noreferrer">P0 kabupaten/kota · BPS</a></p><p><a href="https://www.bps.go.id/id/statistics-table/2/MjI2OSMy/prevalensi-ketidakcukupan-konsumsi-pangan-persen-per-kabupaten-kota.html" target="_blank" rel="noreferrer">PoU kabupaten/kota · BPS</a></p><p>Batas wilayah: <a href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer">geoBoundaries</a>, lisensi CC BY 4.0. Nilai ditampilkan mengikuti data sumber.</p><div className="method-meta">AI digunakan untuk membantu penulisan kode dan perancangan visualisasi. Angka analisis dihitung dari data yang ditampilkan.</div></article></div>
}

export default App

