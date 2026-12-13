import { useCallback, useEffect, useState } from 'react'
import * as XLSX from 'xlsx'
import { sb } from './supabase'

const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
const RL = { admin: 'Wali Kelas', bendahara: 'Bendahara', siswa: 'Siswa' }
const SL = { Lunas: 'Lunas', Sebagian: 'Bayar Sebagian', Belum: 'Belum Bayar', Libur: 'Tidak Dipungut' }
const rp = n => (n < 0 ? '-' : '') + 'Rp' + Math.abs(+n || 0).toLocaleString('id-ID')
const p2 = n => String(n).padStart(2, '0')
const fd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
const tgl = s => { const [y, m, d] = s.split('-'); return `${+d} ${BLN[m - 1]} ${y}` }
const sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0)

function makePeriods(freq, sy) {
  const now = new Date(), o = []
  let y = parseInt(sy) || now.getFullYear()
  if (new Date(y, 6, 1) > now) y--
  if (freq === 'Bulanan') {
    for (let s = new Date(y, 6, 1); s <= now; s = new Date(s.getFullYear(), s.getMonth() + 1, 1)) {
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 0)
      o.push({ k: fd(s), end: fd(e), l: `${BLN[s.getMonth()]} ${s.getFullYear()}` })
    }
  } else {
    const d = new Date(y, 6, 1); d.setDate(d.getDate() + (8 - d.getDay()) % 7)
    for (; d <= now; d.setDate(d.getDate() + 7)) {
      const e = new Date(d); e.setDate(e.getDate() + 6)
      o.push({ k: fd(d), end: fd(e), l: 'Minggu ' + tgl(fd(d)) })
    }
  }
  return o.reverse()
}


const IC = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.4 2.9-5.5 6.5-5.5s6.5 2.1 6.5 5.5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14.5c2.8 0 4.5 1.6 4.5 4" /></>,
  wallet: <><path d="M4 7a2 2 0 0 1 2-2h11v3" /><rect x="3" y="7" width="18" height="13" rx="2.5" /><circle cx="16.5" cy="13.5" r="1.4" /></>,
  book: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
  chart: <path d="M5 21V11M12 21V4M19 21v-7" />,
  gear: <><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="6.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 7.5 12 13l8.5-5.5" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeoff: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /><path d="M3 3l18 18" /></>,
  login: <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
  out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  coins: <><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></>,
  share: <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l5 4-5 4M20 12H9" />,
  cal: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  calcheck: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  doc: <><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 15h7" /></>,
}
const Ic = ({ n, size = 22, fill, sw = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill || 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{IC[n]}</svg>
)

const Footer = () => <p style={{ textAlign: 'center', color: 'var(--mu)', fontSize: 12, margin: '28px 0 0' }}>© {new Date().getFullYear()} Kasku – Kas Kelasku · Dikembangkan oleh Arifuddin Thalib, S.Pd.</p>
const T = ({ h, r }) => (
  <div className="tw"><table>
    <thead><tr>{h.map((x, i) => <th key={i}>{x}</th>)}</tr></thead>
    <tbody>{r.length ? r.map((c, i) => <tr key={i}>{c.map((x, j) => <td key={j}>{x}</td>)}</tr>)
      : <tr><td colSpan={h.length} className="empty">Belum ada data.</td></tr>}</tbody>
  </table></div>
)
const Tag = ({ s }) => <span className={'tag ' + s} style={s === 'Libur' ? { background: 'var(--bd)', color: 'var(--mu)' } : undefined}>{SL[s] || s}</span>

function Modal({ title, fields, onSave, onClose }) {
  const [v, setV] = useState(() => Object.fromEntries(fields.map(f => [f.k, f.def ?? ''])))
  const [e, setE] = useState(''), [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); const m = await onSave(v); setBusy(false); m ? setE(m) : onClose() }
  return (
    <div className="ov"><div className="dlg"><h2>{title}</h2>
      {fields.map(f => (
        <div key={f.k}><label>{f.label}</label>
          {f.options
            ? <select value={v[f.k]} onChange={x => setV({ ...v, [f.k]: x.target.value })}>{f.options.map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
            : <input type={f.type || 'text'} value={v[f.k]} onChange={x => setV({ ...v, [f.k]: x.target.value })} />}
        </div>))}
      <p className="out">{e}</p>
      <div className="row"><button className="b" disabled={busy} onClick={go}>Simpan</button><button className="b g" onClick={onClose}>Batal</button></div>
    </div></div>
  )
}

function Login() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [reg, setReg] = useState(false), [msg, setMsg] = useState('')
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false)
  const go = async () => {
    setMsg(''); setBusy(true)
    const { error, data } = reg ? await sb.auth.signUp({ email, password: pw }) : await sb.auth.signInWithPassword({ email, password: pw })
    setBusy(false)
    if (error) setMsg(error.message === 'Invalid login credentials' ? 'Email atau kata sandi salah.' : error.message)
    else if (reg && !data.session) setMsg('Akun dibuat. Cek email Anda untuk konfirmasi, lalu masuk.')
  }
  return (
    <div className="lg">
      <div className="lg-art" role="img" aria-label="Kasku - Kas Kelasku" />
      <div className="lg-form"><div className="lg-card">
        <svg className="spk" viewBox="0 0 50 40" aria-hidden="true"><g stroke="#ffc21a" strokeWidth="6" strokeLinecap="round"><path d="M6 8l5 10" /><path d="M24 4l-1 12" /><path d="M42 12l-10 8" /></g></svg>
        <h1>{reg ? 'Daftar' : 'Masuk'}</h1>
        <p className="lg-sub">{reg ? 'Buat akun untuk melanjutkan' : 'Silakan login untuk melanjutkan'}</p>
        <div className="uline" />
        <label className="fld"><span className="fi"><Ic n="mail" size={28} /></span><span className="fb"><small>Email</small>
          <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></span></label>
        <label className="fld"><span className="fi"><Ic n="lock" size={28} /></span><span className="fb"><small>Kata sandi (min. 6 karakter)</small>
          <input type={show ? 'text' : 'password'} autoComplete={reg ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /></span>
          <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Tampilkan kata sandi"><Ic n={show ? 'eye' : 'eyeoff'} size={26} /></button></label>
        <p className="out" style={{ margin: '0 0 8px', minHeight: 4 }}>{msg}</p>
        <button className="btn-main" disabled={busy} onClick={go}><Ic n="login" size={28} />{busy ? 'Memproses…' : reg ? 'Daftar' : 'Masuk'}</button>
        <div className="or"><span>atau</span></div>
        <button className="btn-alt" onClick={() => { setReg(!reg); setMsg('') }}>{reg ? 'Sudah punya akun? Masuk' : 'Daftar akun baru'}</button>
        {!reg && <div className="demo"><b>Coba akun demo</b> <small>(kata sandi demo1234, data direset tiap 00.00 WITA)</small>
          <div className="row">{[['walikelas', 'Wali Kelas'], ['bendahara', 'Bendahara'], ['siswa', 'Siswa']].map(([k, l]) =>
            <button key={k} type="button" className="b g s" onClick={() => { setEmail(k + '.demo@kasku.local'); setPw('demo1234'); setMsg('') }}>{l}</button>)}</div></div>}
        {reg && <p className="hint">Wali Kelas baru: daftar lalu buat kelas Anda. Bendahara dan siswa: gunakan email yang diundang.</p>}
        <div className="copy"><Ic n="info" size={22} /><span>© {new Date().getFullYear()} Kasku – Kas Kelasku<br />Dikembangkan oleh Arifuddin Thalib, S.Pd.</span></div>
      </div></div>
    </div>
  )
}

function NewClass({ ses, onDone }) {
  const t = new Date(), y = t.getMonth() >= 6 ? t.getFullYear() : t.getFullYear() - 1
  const [v, setV] = useState({ code: '', full_name: '', class_name: '', school_year: `${y}/${y + 1}`, amount: 5000, frequency: 'Mingguan' })
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const set = k => e => setV({ ...v, [k]: e.target.value })
  const go = async () => {
    setBusy(true); setMsg('')
    const { error } = await sb.rpc('create_class', { p_code: v.code, p_full_name: v.full_name, p_class_name: v.class_name, p_school_year: v.school_year, p_amount: +v.amount || 0, p_frequency: v.frequency })
    setBusy(false); error ? setMsg(error.message) : onDone()
  }
  return (
    <div className="login"><div className="card">
      <img src="/logo.png" alt="Kasku - Kas Kelasku" />
      <h2>Buat kelas baru</h2>
      <p className="sub" style={{ fontSize: 13 }}>Email <b>{ses.user.email}</b> belum terhubung ke kelas. Wali Kelas dapat membuat kelas di sini. Bendahara atau siswa: minta Wali Kelas mengundang email ini, lalu muat ulang halaman.</p>
      <label>Kode pendaftaran Wali Kelas (dari admin sekolah)</label><input value={v.code} onChange={set('code')} />
      <label>Nama Anda</label><input value={v.full_name} onChange={set('full_name')} />
      <label>Nama kelas (mis. XI-2)</label><input value={v.class_name} onChange={set('class_name')} />
      <label>Tahun ajaran</label><input value={v.school_year} onChange={set('school_year')} />
      <label>Nominal kas (Rp)</label><input type="number" value={v.amount} onChange={set('amount')} />
      <label>Frekuensi</label><select value={v.frequency} onChange={set('frequency')}><option>Mingguan</option><option>Bulanan</option></select>
      <p className="out">{msg}</p>
      <div className="row"><button className="b" disabled={busy} onClick={go}>Buat kelas</button><button className="b g" onClick={() => sb.auth.signOut()}>Keluar</button></div>
    </div><Footer /></div>
  )
}

export default function App() {
  const [ses, setSes] = useState(undefined), [me, setMe] = useState(null)
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSes(data.session))
    const { data: l } = sb.auth.onAuthStateChange((_, s) => setSes(s))
    return () => l.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!ses) { setMe(null); return }
    sb.from('profiles').select('*').eq('id', ses.user.id).maybeSingle().then(({ data }) => setMe(data || false))
  }, [ses])
  if (ses === undefined || (ses && me === null)) return <div className="empty">Memuat…</div>
  if (!ses) return <Login />
  if (me === false) return <NewClass ses={ses} onDone={() => { setMe(null); sb.from('profiles').select('*').eq('id', ses.user.id).maybeSingle().then(({ data }) => setMe(data || false)) }} />
  return <Main me={me} />
}

function Main({ me }) {
  const [tab, setTab] = useState('dash'), [D, setD] = useState(null), [per, setPer] = useState(''), [err, setErr] = useState('')
  const staff = me.role !== 'siswa', admin = me.role === 'admin'
  const load = useCallback(async () => {
    const q = t => sb.from(t).select('*')
    const page = async fn => { let out = [], from = 0; for (;;) { const { data, error } = await fn(from, from + 999); if (error) return { error }; out = out.concat(data); if (data.length < 1000) return { data: out }; from += 1000 } }
    const r = await Promise.all([q('cash_settings').maybeSingle(), q('students').order('seq_no'), page((a, b) => sb.from('payments').select('*').order('paid_on', { ascending: false }).order('id').range(a, b)),
      page((a, b) => sb.from('transactions').select('*').order('tx_date', { ascending: false }).order('id').range(a, b)), q('periods'),
      page((a, b) => sb.rpc('class_ledger').order('entry_date', { ascending: false }).order('description').order('category').order('entry_type').order('amount').range(a, b)), q('classes').maybeSingle(), sb.rpc('is_platform_admin')])
    const bad = r.slice(0, 7).find(x => x.error); if (bad) return setErr(bad.error.message)
    setD({ at: new Date(), set: r[0].data, students: r[1].data, pay: r[2].data, tx: r[3].data, periods: r[4].data, ledger: r[5].data, cls: r[6].data, plat: r[7].data === true })
  }, [])
  useEffect(() => { load() }, [load])
  if (err) return <div className="empty">Gagal memuat data: {err}</div>
  if (!D) return <div className="empty">Memuat…</div>
  if (!D.cls) return <div className="empty">Akses kelas Anda sedang dinonaktifkan oleh pengelola aplikasi.<br /><button className="b g" style={{ marginTop: 12 }} onClick={() => sb.auth.signOut()}>Keluar</button></div>
  if (!D.set) return <div className="empty">Pengaturan kas kelas belum dibuat.</div>
  const pl = makePeriods(D.set.frequency, D.set.school_year), cur = per || pl[0].k
  const pstart = Object.fromEntries(D.periods.map(p => [p.id, p.starts_on]))
  const paid = (sid, k) => sum(D.pay.filter(p => p.student_id === sid && !p.voided_at && pstart[p.period_id] === k), p => p.amount)
  const nc = k => D.periods.some(p => p.starts_on === k && p.no_collection)
  const stat = (sid, k) => { if (nc(k)) return 'Libur'; const v = paid(sid, k); return v >= D.set.amount ? 'Lunas' : v > 0 ? 'Sebagian' : 'Belum' }
  const P = { me, D, load, pl, per: cur, setPer, paid, stat, nc, staff, admin, go: setTab }
  const tabs = [['dash', 'Dashboard', 1, 'home', 'Beranda'], ['siswa', 'Data Siswa', admin, 'users', 'Siswa'], ['bayar', 'Pembayaran Kas', staff, 'wallet', 'Kas'], ['buku', 'Buku Kas', 1, 'book', 'Buku'],
    ['lap', 'Laporan', staff, 'chart', 'Laporan'], ['saya', 'Status Saya', !staff, 'user', 'Saya'], ['set', 'Pengaturan', admin, 'gear', 'Atur'], ['akun', 'Kelola Akun', D.plat, 'share', 'Akun']].filter(t => t[2])
  const View = { dash: Dash, siswa: Siswa, bayar: Bayar, buku: Buku, lap: Lap, saya: Saya, set: Pengaturan, akun: KelolaAkun }[tab]
  const at = D.at, upd = `${at.getDate()} ${BLN[at.getMonth()]} ${at.getFullYear()}, ${p2(at.getHours())}:${p2(at.getMinutes())}`
  return (
    <div className="app">
      <aside className="side">
        <img className="head" src="/side-head.png" alt="Kasku - Kas Kelasku" />
        <nav>{tabs.map(t => <button key={t[0]} className={'nb' + (tab === t[0] ? ' on' : '')} onClick={() => setTab(t[0])}><Ic n={t[3]} size={24} />{t[1]}</button>)}</nav>
        <div className="school" />
      </aside>
      <main>
        {D.cls.is_demo && <div className="ribbon">Mode Demo · data direset setiap pukul 00.00 WITA</div>}
        <div className="topbar">
          <img className="mlogo" src="/logo.png" alt="Kasku" />
          <div className="upd hm"><Ic n="cal" size={30} /><div><small>Update Terakhir:</small><br /><b>{upd}</b></div></div>
          <Avatar me={me} />
        </div>
        <View {...P} />
        <Footer />
      </main>
      <nav className="bnav">{tabs.map(t => <button key={t[0]} className={tab === t[0] ? 'on' : ''} onClick={() => setTab(t[0])}><Ic n={t[3]} size={22} />{t[4]}</button>)}</nav>
    </div>
  )
}

function Avatar({ me }) {
  const [o, setO] = useState(false)
  const ini = (me.full_name || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')
  return (
    <div style={{ position: 'relative' }}>
      <button className="avatar" onClick={() => setO(!o)} aria-label="Akun">{ini}<i className="dot" /></button>
      {o && <><div className="shade" onClick={() => setO(false)} />
        <div className="pop"><b>{me.full_name}</b><span style={{ color: 'var(--mu)', fontSize: 13 }}>{RL[me.role]}</span>
          <button className="b d" style={{ marginTop: 10 }} onClick={() => sb.auth.signOut()}>Keluar</button></div></>}
    </div>
  )
}

function Chart({ m }) {
  const W = typeof window !== 'undefined' && window.innerWidth < 600 ? 440 : 760, H = 290, L = 62, R = 18, T = 18, B = 50
  const iw = W - L - R, ih = H - T - B, mx = Math.max(...m.flatMap(x => [x.i, x.o]), 1)
  const p = Math.pow(10, Math.floor(Math.log10(mx))), f = mx / p, top = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p
  const ticks = [0, 1, 2, 3, 4].map(i => top * i / 4), y = v => T + ih - v / top * ih
  const gw = iw / m.length, bw = Math.min(36, gw * 0.27), cx = j => L + gw * (j + 0.5)
  const fmt = v => v >= 1000 ? (v / 1000).toLocaleString('id-ID') + 'K' : String(v)
  const pts = m.map((x, j) => [cx(j), y(x.i)])
  const path = pts.map((q, j) => { if (!j) return `M${q[0]},${q[1]}`; const a = pts[j - 1], h = (a[0] + q[0]) / 2; return `C${h},${a[1]} ${h},${q[1]} ${q[0]},${q[1]}` }).join(' ')
  const bar = (x, v, g) => <rect x={x} y={y(v)} width={bw} height={Math.max(0, T + ih - y(v))} rx={Math.min(7, bw / 2)} fill={`url(#${g})`} />
  return (
    <div className="chart"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik pemasukan dan pengeluaran 6 bulan">
      <defs>
        <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b8bff" /><stop offset="1" stopColor="#1456d8" /></linearGradient>
        <linearGradient id="gO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffa43a" /><stop offset="1" stopColor="#f26a0a" /></linearGradient>
      </defs>
      {ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e3edfb" /><text x={L - 10} y={y(t) + 4} textAnchor="end" fontSize="13" fill="#33445f" fontWeight="700">{fmt(t)}</text></g>)}
      {m.map((x, j) => <g key={j}>{bar(cx(j) - bw - 2, x.i, 'gB')}{bar(cx(j) + 2, x.o, 'gO')}
        <rect x={cx(j) - 27} y={H - B + 12} width="54" height="26" rx="13" fill="#eef3fb" /><text x={cx(j)} y={H - B + 30} textAnchor="middle" fontSize="13" fontWeight="700" fill="#33445f">{x.l}</text></g>)}
      <path d={path} fill="none" stroke="#2f7bff" strokeWidth="2.5" />
      {pts.map((q, j) => <circle key={j} cx={q[0]} cy={q[1]} r="5" fill="#fff" stroke="#2f7bff" strokeWidth="2.5" />)}
    </svg></div>
  )
}

const Clip = () => (
  <svg className="clip" viewBox="0 0 130 170" aria-hidden="true">
    <g stroke="#ffc21a" strokeWidth="5" strokeLinecap="round"><path d="M22 12l6 12" /><path d="M42 6l-1 14" /><path d="M58 14l-9 8" /></g>
    <g transform="rotate(-8 50 90)"><rect x="10" y="34" width="80" height="112" rx="10" fill="#1e5fd6" /><rect x="18" y="44" width="64" height="96" rx="6" fill="#fff" /><rect x="36" y="24" width="28" height="16" rx="6" fill="#0a2a6e" />
      <path d="M26 66l5 5 9-10M26 90l5 5 9-10M26 114l5 5 9-10" stroke="#16a34a" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M46 64h28M46 88h28M46 112h28" stroke="#9db8e6" strokeWidth="5" strokeLinecap="round" /></g>
    {[154, 142, 130].map(cy => <g key={cy}><ellipse cx="94" cy={cy + 6} rx="30" ry="10" fill="#d98a00" /><rect x="64" y={cy} width="60" height="6" fill="#f5b400" /><ellipse cx="94" cy={cy} rx="30" ry="10" fill="#ffd23f" /></g>)}
  </svg>
)

function Dash({ D, staff, stat, per, go }) {
  const L = D.ledger, i = sum(L.filter(x => x.entry_type === 'masuk'), x => x.amount), o = sum(L.filter(x => x.entry_type === 'keluar'), x => x.amount)
  const act = D.students.filter(s => s.active), lunas = act.filter(s => stat(s.id, per) === 'Lunas').length
  const belum = act.filter(s => !['Lunas', 'Libur'].includes(stat(s.id, per))).length
  const m = [...Array(6)].map((_, j) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - j)); const k = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`
    const x = L.filter(e => e.entry_date.startsWith(k)); return { l: BLN[d.getMonth()], i: sum(x.filter(e => e.entry_type === 'masuk'), e => e.amount), o: sum(x.filter(e => e.entry_type === 'keluar'), e => e.amount) }
  })
  const cards = [['blue', 'coins', 'Saldo Kas', rp(i - o), ''], ['green', 'wallet', 'Total Pemasukan', rp(i), 'ok'], ['red', 'share', 'Total Pengeluaran', rp(o), 'no'],
    ...(staff ? [['purple', 'users', 'Jumlah Siswa', act.length, ''], ['orange', 'calcheck', 'Sudah Membayar', lunas, '', `Belum: ${belum}`]] : [])]
  return (<>
    <div className="dh"><span className="dhi"><Ic n="chart" size={40} sw={3} /></span>
      <div><h1>Dashboard</h1><p className="sub"><Ic n="cal" size={18} /><span>Kelas {D.cls?.name} • TA {D.set.school_year} • Kas {D.set.frequency.toLowerCase()} {rp(D.set.amount)}</span></p></div></div>
    <div className="stats">{cards.map(c => <div key={c[2]} className={'sc ' + c[0]}><span className="bub"><Ic n={c[1]} size={28} /></span><div><small>{c[2]}</small><b className={c[4]}>{c[3]}</b>{c[5] && <small>{c[5]}</small>}</div></div>)}</div>
    <div className="card cc"><div className="sec"><span className="tab"><Ic n="chart" size={24} sw={3} />Pemasukan &amp; Pengeluaran 6 Bulan</span>
      <div className="legend"><span><i style={{ background: '#2f7bff' }} />Pemasukan</span><span><i style={{ background: '#ff8a1f' }} />Pengeluaran</span></div></div>
      <Chart m={m} /></div>
    <div className="card tx"><Clip /><div className="txb"><div className="sec"><span className="tab"><Ic n="doc" size={24} sw={2.4} />Transaksi Terbaru</span>
      <button className="more" onClick={() => go('buku')}>Lihat Semua <Ic n="arrow" size={18} sw={3} /></button></div>
      <Ledger rows={L.slice(0, 6)} /></div></div>
  </>)
}

const Cat = ({ c }) => <span className={'cat' + (c === 'Uang Kas' ? ' k' : '')}>{c === 'Uang Kas' ? <Ic n="wallet" size={15} /> : <Ic n="star" size={15} fill="currentColor" />}{c}</span>
const Ledger = ({ rows }) => (<>
  <div className="tw only-d"><table><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th>Jenis</th><th className="r">Nominal</th></tr></thead>
    <tbody>{rows.length ? rows.map((x, i) => <tr key={i}>
      <td><span className="dt"><Ic n="cal" size={17} />{tgl(x.entry_date)}</span></td><td>{x.description}</td><td><Cat c={x.category} /></td>
      <td><span className={'jp ' + x.entry_type}><Ic n="up" size={14} sw={3} />{x.entry_type}</span></td>
      <td className="r"><b className={x.entry_type === 'masuk' ? 'in' : 'out'}>{x.entry_type === 'masuk' ? '+' : '-'}{rp(x.amount)}</b></td></tr>)
      : <tr><td colSpan={5} className="empty">Belum ada transaksi.</td></tr>}</tbody></table></div>
  <div className="only-m">{rows.length ? rows.map((x, i) => <div className="mi" key={i}>
    <span className={'mic ' + x.entry_type}><Ic n={x.category === 'Uang Kas' ? 'wallet' : 'up'} size={20} /></span>
    <div className="mt"><b>{x.description}</b><small>{tgl(x.entry_date)} · {x.category}</small></div>
    <b className={x.entry_type === 'masuk' ? 'in' : 'out'}>{x.entry_type === 'masuk' ? '+' : '-'}{rp(x.amount)}</b></div>) : <div className="empty">Belum ada transaksi.</div>}</div>
</>)

function Siswa({ me, D, load }) {
  const [q, setQ] = useState(''), [m, setM] = useState(null)
  const L = D.students.filter(s => (s.full_name + (s.nis || '')).toLowerCase().includes(q.toLowerCase()))
  const form = st => setM({
    title: st ? 'Edit Siswa' : 'Tambah Siswa',
    fields: [{ k: 'seq_no', label: 'No', type: 'number', def: st?.seq_no ?? D.students.length + 1 }, { k: 'nis', label: 'NIS', def: st?.nis ?? '' },
      { k: 'full_name', label: 'Nama lengkap', def: st?.full_name ?? '' }, { k: 'gender', label: 'Jenis kelamin', def: st?.gender ?? 'L', options: [['L', 'Laki-laki'], ['P', 'Perempuan']] },
      { k: 'active', label: 'Status', def: String(st?.active ?? true), options: [['true', 'Aktif'], ['false', 'Nonaktif']] }],
    save: async v => {
      if (!v.full_name.trim()) return 'Nama wajib diisi.'
      const o = { seq_no: +v.seq_no || null, nis: v.nis || null, full_name: v.full_name.trim(), gender: v.gender, active: v.active === 'true' }
      const r = st ? await sb.from('students').update(o).eq('id', st.id) : await sb.from('students').insert({ ...o, class_id: me.class_id })
      if (r.error) return r.error.code === '23505' ? 'NIS sudah dipakai.' : r.error.message
      await load()
    }
  })
  const del = async s => {
    if (!confirm('Hapus siswa ' + s.full_name + '?')) return
    let { error } = await sb.from('students').delete().eq('id', s.id)
    if (error && error.code === '23503') {
      if (!confirm(s.full_name + ' punya riwayat pembayaran. Hapus siswa BESERTA seluruh riwayat pembayarannya? Saldo kas akan berubah dan tindakan ini tidak dapat dibatalkan.')) return
      ;({ error } = await sb.rpc('delete_students', { p_ids: [s.id] }))
    }
    error ? alert(error.message) : load()
  }
  const delAll = async () => {
    if (!D.students.length) return alert('Belum ada siswa.')
    if (prompt(`Ini akan menghapus SEMUA ${D.students.length} siswa beserta seluruh riwayat pembayaran kas mereka, dan tidak dapat dibatalkan. Pemasukan dan pengeluaran lain di Buku Kas tidak ikut terhapus. Ketik HAPUS untuk melanjutkan.`) !== 'HAPUS') return
    const { error } = await sb.rpc('delete_students')
    error ? alert(error.message) : load()
  }
  const imp = async e => {
    const f = e.target.files[0]; if (!f) return
    const wb = XLSX.read(await f.arrayBuffer()), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
    const g = (o, ks) => { for (const k in o) if (ks.includes(k.toLowerCase().trim())) return String(o[k]).trim(); return '' }
    const list = rows.map((o, i) => ({ class_id: me.class_id, seq_no: +g(o, ['no', 'nomor']) || D.students.length + i + 1, nis: g(o, ['nis', 'nomor induk']) || null,
      full_name: g(o, ['nama', 'nama lengkap']), gender: /^(p|perempuan)/i.test(g(o, ['jk', 'jenis kelamin'])) ? 'P' : 'L', active: !/^(non|tidak)/i.test(g(o, ['status'])) })).filter(x => x.full_name)
    e.target.value = ''
    if (!list.length) return alert('Tidak ada data. Pastikan ada kolom "Nama" pada baris judul.')
    const { error } = await sb.from('students').upsert(list, { onConflict: 'class_id,nis', ignoreDuplicates: true })
    if (error) return alert(error.message)
    await load(); alert('Import selesai. Siswa dengan NIS yang sudah ada dilewati.')
  }
  return (<>
    <h1>Data Siswa</h1><p className="sub">Import Excel (.xlsx/.csv) dengan kolom: No, NIS, Nama, Jenis Kelamin (L/P), Status (Aktif/Nonaktif).</p>
    <div className="row"><input placeholder="Cari nama atau NIS…" value={q} onChange={e => setQ(e.target.value)} /><span className="sp" />
      <label className="b g" style={{ margin: 0, cursor: 'pointer' }}>Import Excel<input type="file" accept=".xlsx,.xls,.csv" hidden onChange={imp} /></label>
      <button className="b d" onClick={delAll}>Hapus Semua</button><button className="b" onClick={() => form()}>+ Tambah Siswa</button></div>
    <div className="card"><T h={['No', 'NIS', 'Nama lengkap', 'JK', 'Status', '']} r={L.map(s => [s.seq_no, s.nis, s.full_name, s.gender, s.active ? 'Aktif' : 'Nonaktif',
      <><button className="b g s" onClick={() => form(s)}>Edit</button> <button className="b d s" onClick={() => del(s)}>Hapus</button></>])} /></div>
    {m && <Modal title={m.title} fields={m.fields} onSave={m.save} onClose={() => setM(null)} />}
  </>)
}

const CB = { width: 20, height: 20, padding: 0, margin: 0, cursor: 'pointer', accentColor: 'var(--pr)' }
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum']

function Grid({ D, me, load, per, pl, paid, days, daily, cp, periodId }) {
  const act = D.students.filter(s => s.active)
  const existing = {}
  D.pay.forEach(x => { if (!x.voided_at && cp && x.period_id === cp.id && x.amount === daily && days.includes(x.paid_on)) existing[x.student_id + '|' + x.paid_on] = x })
  const [sel, setSel] = useState(null), [busy, setBusy] = useState(false)
  useEffect(() => { setSel(null) }, [per, D.pay])
  const cur = sel || new Set(Object.keys(existing))
  const adds = [...cur].filter(k => !existing[k]), rem = Object.keys(existing).filter(k => !cur.has(k))
  const dirty = adds.length + rem.length > 0
  const key = (s, d) => s.id + '|' + d
  const flip = keys => { const on = keys.every(k => cur.has(k)), n = new Set(cur); keys.forEach(k => on ? n.delete(k) : n.add(k)); setSel(n) }
  const rows = act.map(s => {
    const n = days.filter(d => cur.has(key(s, d))).length, saved = days.filter(d => existing[key(s, d)]).length
    const other = Math.max(0, paid(s.id, per) - saved * daily), total = other + n * daily
    return { s, n, other, st: total >= D.set.amount ? 'Lunas' : total > 0 ? 'Sebagian' : 'Belum' }
  })
  const save = async () => {
    setBusy(true)
    const { data: p, error } = await periodId(pl.find(x => x.k === per))
    if (error) { setBusy(false); return alert(error.message) }
    const ins = adds.map(k => { const [sid, d] = k.split('|'); return { class_id: me.class_id, student_id: sid, period_id: p.id, paid_on: d, amount: daily } })
    let err
    if (ins.length) ({ error: err } = await sb.from('payments').insert(ins))
    if (!err && rem.length) ({ error: err } = await sb.from('payments').update({ voided_at: new Date().toISOString(), void_reason: 'Diubah lewat tabel harian' }).in('id', rem.map(k => existing[k].id)))
    setBusy(false)
    err ? alert(err.message) : load()
  }
  return (
    <div className="card">
      <div className="row"><h2 className="sp" style={{ margin: 0 }}>Pembayaran harian · {tgl(days[0])} – {tgl(days[4])}</h2>
        {dirty && <><button className="b" disabled={busy} onClick={save}>Simpan {adds.length + rem.length} perubahan</button><button className="b g" disabled={busy} onClick={() => setSel(null)}>Batal</button></>}</div>
      <p className="sub" style={{ fontSize: 13 }}>Centang hari siswa membayar ({rp(daily)} per hari). Kotak di judul kolom menandai semua siswa pada hari itu, kotak "Semua" di baris menandai satu minggu penuh untuk siswa tersebut, dan kotak "Semua" di judul kolom menandai seluruh siswa untuk seluruh minggu. Jangan lupa klik Simpan.</p>
      <div className="tw"><table className="gp">
        <thead><tr><th className="hm">No</th><th className="nm">Nama</th>
          {days.map((d, i) => <th key={d} style={{ textAlign: 'center' }}>{HARI[i]}<br />{+d.slice(8)}<br /><input type="checkbox" style={CB} checked={act.length > 0 && act.every(s => cur.has(key(s, d)))} onChange={() => flip(act.map(s => key(s, d)))} /></th>)}
          <th style={{ textAlign: 'center' }}>Semua<br />Minggu<br /><input type="checkbox" style={CB} checked={act.length > 0 && act.every(s => days.every(d => cur.has(key(s, d))))} onChange={() => flip(act.flatMap(s => days.map(d => key(s, d))))} /></th><th className="hm">Lainnya</th><th>Keterangan</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={r.s.id}><td className="hm">{i + 1}</td><td className="nm">{r.s.full_name}</td>
          {days.map(d => <td key={d} style={{ textAlign: 'center' }}><input type="checkbox" style={CB} checked={cur.has(key(r.s, d))} onChange={() => flip([key(r.s, d)])} /></td>)}
          <td style={{ textAlign: 'center' }}><input type="checkbox" style={CB} checked={r.n === days.length} onChange={() => flip(days.map(d => key(r.s, d)))} /></td>
          <td className="hm">{r.other > 0 ? rp(r.other) : ''}</td><td><Tag s={r.st} /></td></tr>)}</tbody></table></div>
      <p className="sub" style={{ fontSize: 13, marginTop: 10 }}>Lunas {rows.filter(r => r.st === 'Lunas').length} · Sebagian {rows.filter(r => r.st === 'Sebagian').length} · Belum {rows.filter(r => r.st === 'Belum').length}. Kolom "Lainnya" menampilkan pembayaran dengan nominal selain {rp(daily)} per hari.</p>
    </div>
  )
}

function usePaged(list, init = 20) {
  const [pg, setPg] = useState(0), [size, setSize] = useState(init)
  const pages = Math.max(1, Math.ceil(list.length / size)), cur = Math.min(pg, pages - 1)
  const bar = list.length > 10 && (
    <div className="row" style={{ marginTop: 12 }}>
      <span className="sub" style={{ margin: 0 }}>{list.length} data · Halaman {cur + 1} dari {pages}</span><span className="sp" />
      <select value={size} onChange={e => { setSize(+e.target.value); setPg(0) }}>{[10, 20, 50, 100].map(n => <option key={n} value={n}>{n} per halaman</option>)}</select>
      <button className="b g s" disabled={cur === 0} onClick={() => setPg(cur - 1)}>‹ Sebelumnya</button>
      <button className="b g s" disabled={cur >= pages - 1} onClick={() => setPg(cur + 1)}>Berikutnya ›</button>
    </div>)
  return [list.slice(cur * size, cur * size + size), bar]
}

function Bayar({ me, D, load, pl, per, setPer, paid, stat, nc }) {
  const [m, setM] = useState(false)
  const name = id => D.students.find(s => s.id === id)?.full_name || '(dihapus)'
  const pdate = id => D.periods.find(p => p.id === id)?.starts_on
  const libur = nc(per)
  const [pay, payBar] = usePaged(D.pay)
  const cp = D.periods.find(p => p.starts_on === per)
  const daily = D.set.amount / 5, gridOk = D.set.frequency === 'Mingguan' && D.set.amount > 0 && D.set.amount % 5 === 0
  const days = [...Array(5)].map((_, i) => { const d = new Date(per + 'T00:00:00'); d.setDate(d.getDate() + i); return fd(d) })
  const periodId = async (pr, flag) => {
    const row = { class_id: me.class_id, label: pr.l, starts_on: pr.k, ends_on: pr.end }
    if (flag !== undefined) row.no_collection = flag
    const { error } = await sb.from('periods').upsert(row, { onConflict: 'class_id,starts_on', ignoreDuplicates: flag === undefined })
    if (error) return { error }
    return sb.from('periods').select('id').eq('class_id', me.class_id).eq('starts_on', pr.k).single()
  }
  const save = async v => {
    const pr = pl.find(p => p.k === v.period)
    if (nc(v.period)) return 'Periode ini ditandai tidak dipungut iuran. Batalkan tandanya jika ingin mencatat pembayaran.'
    if (!v.student_id || !(+v.amount > 0)) return 'Lengkapi siswa dan nominal.'
    const { data: p, error: e1 } = await periodId(pr)
    if (e1) return e1.message
    const { error } = await sb.from('payments').insert({ class_id: me.class_id, student_id: v.student_id, period_id: p.id, paid_on: v.paid_on, amount: +v.amount })
    if (error) return error.code === '23505' ? 'Pembayaran identik sudah tercatat.' : error.message
    setPer(pr.k); await load()
  }
  const vp = async p => {
    const why = prompt('Alasan pembatalan pembayaran ' + name(p.student_id) + ' ' + rp(p.amount) + '?'); if (why === null) return
    const { error } = await sb.from('payments').update({ voided_at: new Date().toISOString(), void_reason: why || 'Dibatalkan' }).eq('id', p.id)
    error ? alert(error.message) : load()
  }
  const markAll = async () => {
    const pr = pl.find(p => p.k === per)
    const todo = D.students.filter(s => s.active && D.set.amount - paid(s.id, per) > 0)
    if (!todo.length) return alert('Semua siswa aktif sudah lunas pada periode ini.')
    if (!confirm(`Tandai ${todo.length} siswa LUNAS untuk ${pr.l}?\nNominal sesuai kekurangan masing-masing, dicatat pada tanggal-tanggal dalam periode ini.`)) return
    const { data: p, error } = await periodId(pr)
    if (error) return alert(error.message)
    const rows = []
    todo.forEach(s => {
      const r = D.set.amount - paid(s.id, per), base = { class_id: me.class_id, student_id: s.id, period_id: p.id }
      const free = gridOk ? days.filter(d => !D.pay.some(x => !x.voided_at && cp && x.period_id === cp.id && x.student_id === s.id && x.paid_on === d && x.amount === daily)) : []
      if (gridOk && r % daily === 0 && free.length >= r / daily) free.slice(0, r / daily).forEach(d => rows.push({ ...base, paid_on: d, amount: daily }))
      else rows.push({ ...base, paid_on: pr.k, amount: r })
    })
    const r = await sb.from('payments').insert(rows)
    r.error ? alert(r.error.code === '23505' ? 'Sebagian pembayaran identik sudah tercatat.' : r.error.message) : load()
  }
  const toggleLibur = async () => {
    const pr = pl.find(p => p.k === per), cp = D.periods.find(p => p.starts_on === per)
    if (!libur) {
      if (cp && D.pay.some(x => x.period_id === cp.id && !x.voided_at)) return alert('Periode ini sudah memiliki pembayaran. Batalkan pembayaran tersebut terlebih dahulu.')
      if (!confirm(`Tandai ${pr.l} sebagai periode TIDAK DIPUNGUT iuran kas? Periode ini tidak dihitung dalam sisa tunggakan.`)) return
    }
    const { error } = await periodId(pr, !libur)
    error ? alert(error.message) : load()
  }
  return (<>
    <h1>Pembayaran Kas</h1><p className="sub">Nominal kas: {rp(D.set.amount)} per {D.set.frequency === 'Bulanan' ? 'bulan' : 'minggu'}.</p>
    <div className="row"><select value={per} onChange={e => setPer(e.target.value)}>{pl.map(p => <option key={p.k} value={p.k}>{p.l}{nc(p.k) ? ' (tidak dipungut)' : ''}</option>)}</select><span className="sp" />
      <button className="b g" onClick={toggleLibur}>{libur ? 'Batalkan Tanda Tidak Dipungut' : 'Tandai Tidak Dipungut'}</button>
      <button className="b g" disabled={libur} onClick={markAll}>Tandai Semua Lunas</button>
      <button className="b" disabled={libur} onClick={() => setM(true)}>+ Catat Pembayaran</button></div>
    {libur && <div className="card" style={{ background: 'var(--wab)' }}>Periode ini ditandai <b>tidak dipungut iuran kas</b> dan tidak dihitung dalam sisa tunggakan.</div>}
    {gridOk && !libur ? <Grid D={D} me={me} load={load} per={per} pl={pl} paid={paid} days={days} daily={daily} cp={cp} periodId={periodId} /> : (
    <div className="card"><h2>Status per siswa</h2><T h={['Siswa', 'Dibayar', 'Kurang', 'Status']}
      r={D.students.filter(s => s.active).map(s => [s.full_name, rp(paid(s.id, per)), libur ? '-' : rp(Math.max(0, D.set.amount - paid(s.id, per))), <Tag s={stat(s.id, per)} />])} /></div>
    )}
    <div className="card"><h2>Riwayat pembayaran</h2><T h={['Tanggal', 'Siswa', 'Periode', 'Nominal', '']}
      r={pay.map(p => [<span className={p.voided_at ? 'void' : ''}>{tgl(p.paid_on)}</span>, name(p.student_id), pdate(p.period_id) ? tgl(pdate(p.period_id)) : '-', rp(p.amount),
        p.voided_at ? 'Dibatalkan' : <button className="b d s" onClick={() => vp(p)}>Batalkan</button>])} />{payBar}</div>
    {m && <Modal title="Catat Pembayaran" onClose={() => setM(false)} onSave={save} fields={[
      { k: 'student_id', label: 'Siswa', def: D.students.find(s => s.active)?.id ?? '', options: D.students.filter(s => s.active).map(s => [s.id, s.full_name]) },
      { k: 'paid_on', label: 'Tanggal', type: 'date', def: fd(new Date()) }, { k: 'period', label: 'Periode', def: per, options: pl.map(p => [p.k, p.l]) },
      { k: 'amount', label: 'Nominal (Rp)', type: 'number', def: D.set.amount }]} />}
  </>)
}

function Buku({ me, D, load, staff }) {
  const [f, setF] = useState('semua'), [m, setM] = useState(null)
  const [led, ledBar] = usePaged(D.ledger.filter(x => f === 'semua' || x.entry_type === f))
  const add = t => setM({
    t, save: async v => {
      if (!v.description.trim() || !(+v.amount > 0)) return 'Lengkapi keterangan dan nominal.'
      const { error } = await sb.from('transactions').insert({ class_id: me.class_id, tx_date: v.tx_date, description: v.description.trim(), category: v.category, tx_type: t, amount: +v.amount })
      if (error) return error.message; await load()
    }
  })
  const cats = m?.t === 'masuk' ? ['Sumbangan', 'Dana kegiatan', 'Lainnya'] : ['Alat kebersihan', 'Fotokopi', 'Konsumsi', 'Perlengkapan kelas', 'Lainnya']
  const vt = async x => {
    const why = prompt('Alasan membatalkan "' + x.description + '"?'); if (why === null) return
    const { error } = await sb.from('transactions').update({ voided_at: new Date().toISOString(), void_reason: why || 'Dibatalkan' }).eq('id', x.id)
    error ? alert(error.message) : load()
  }
  const saldo = sum(D.ledger.filter(x => x.entry_type === 'masuk'), x => x.amount) - sum(D.ledger.filter(x => x.entry_type === 'keluar'), x => x.amount)
  return (<>
    <h1>Buku Kas</h1><p className="sub">Saldo: <b>{rp(saldo)}</b></p>
    <div className="row"><select value={f} onChange={e => setF(e.target.value)}><option>semua</option><option>masuk</option><option>keluar</option></select><span className="sp" />
      {staff && <><button className="b" onClick={() => add('masuk')}>+ Pemasukan</button><button className="b d" onClick={() => add('keluar')}>+ Pengeluaran</button></>}</div>
    <div className="card"><Ledger rows={led} />{ledBar}</div>
    {staff && <div className="card"><h2>Transaksi non-kas</h2><T h={['Tanggal', 'Keterangan', 'Nominal', '']}
      r={D.tx.map(x => [<span className={x.voided_at ? 'void' : ''}>{tgl(x.tx_date)}</span>, x.description, rp(x.amount), x.voided_at ? 'Dibatalkan' : <button className="b d s" onClick={() => vt(x)}>Batalkan</button>])} /></div>}
    {m && <Modal title={m.t === 'masuk' ? 'Tambah Pemasukan' : 'Tambah Pengeluaran'} onSave={m.save} onClose={() => setM(null)} fields={[
      { k: 'tx_date', label: 'Tanggal', type: 'date', def: fd(new Date()) }, { k: 'description', label: 'Keterangan' },
      { k: 'category', label: 'Kategori', def: cats[0], options: cats.map(c => [c, c]) }, { k: 'amount', label: 'Nominal (Rp)', type: 'number' }]} />}
  </>)
}

function Lap({ D, pl, paid, stat, nc }) {
  const [t, setT] = useState('1'), [from, setFrom] = useState(''), [to, setTo] = useState(''), [k, setK] = useState(pl[0].k), [sid, setSid] = useState('')
  const sidE = sid || D.students[0]?.id
  const L = D.ledger.filter(x => (!from || x.entry_date >= from) && (!to || x.entry_date <= to))
  const inn = a => sum(a.filter(x => x.entry_type === 'masuk'), x => x.amount), out = a => sum(a.filter(x => x.entry_type === 'keluar'), x => x.amount)
  const titles = { 1: 'Pembayaran kas per siswa', 2: 'Siswa belum membayar', 3: 'Laporan pemasukan', 4: 'Laporan pengeluaran', 5: 'Saldo akhir', 6: 'Rekapitulasi bulanan', 7: 'Rekap per nama' }
  const due = pl.filter(p => !nc(p.k)), dueKeys = new Set(due.map(p => p.k)), skipped = pl.length - due.length
  const pstart = Object.fromEntries(D.periods.map(p => [p.id, p.starts_on]))
  const arrears = s => Math.max(0, due.length * D.set.amount - sum(D.pay.filter(x => x.student_id === s.id && !x.voided_at && dueKeys.has(pstart[x.period_id])), x => x.amount))
  let d
  if (t === '1') {
    const rows = D.students.map(s => { const p = D.pay.filter(x => x.student_id === s.id && !x.voided_at && (!from || x.paid_on >= from) && (!to || x.paid_on <= to)); return { s, n: p.length, v: sum(p, x => x.amount), a: s.active ? arrears(s) : null } })
    d = { h: ['Siswa', 'Jumlah bayar', 'Total dibayar', 'Sisa tunggakan'], r: [...rows.map(x => [x.s.full_name, x.n, rp(x.v), x.a === null ? '-' : rp(x.a)]), ['TOTAL', '', rp(sum(rows, x => x.v)), rp(sum(rows, x => x.a || 0))]] }
  }
  else if (t === '2') d = { h: ['Siswa', 'Dibayar', 'Kekurangan', 'Status'], r: D.students.filter(s => s.active && !['Lunas', 'Libur'].includes(stat(s.id, k))).map(s => [s.full_name, rp(paid(s.id, k)), rp(D.set.amount - paid(s.id, k)), SL[stat(s.id, k)]]) }
  else if (t === '3' || t === '4') { const y = t === '3' ? 'masuk' : 'keluar', x = L.filter(e => e.entry_type === y); d = { h: ['Tanggal', 'Keterangan', 'Kategori', 'Nominal'], r: [...x.map(e => [tgl(e.entry_date), e.description, e.category, rp(e.amount)]), ['', '', 'TOTAL', rp(sum(x, e => e.amount))]] } }
  else if (t === '5') { const a = D.ledger.filter(x => !to || x.entry_date <= to); d = { h: ['Keterangan', 'Nominal'], r: [['Total pemasukan', rp(inn(a))], ['Total pengeluaran', rp(out(a))], ['Saldo akhir', rp(inn(a) - out(a))]] } }
  else if (t === '7') {
    const st = D.students.find(x => x.id === sidE), mk = {}
    pl.slice().reverse().forEach(p => { const m = p.k.slice(0, 7); (mk[m] = mk[m] || []).push(p) })
    const mine = D.pay.filter(x => st && x.student_id === st.id && !x.voided_at)
    let tDue = 0, tPaid = 0
    const r = Object.entries(mk).map(([m, ps]) => {
      const ok = ps.filter(p => !nc(p.k)), keys = new Set(ok.map(p => p.k))
      const due = ok.length * D.set.amount, pd = sum(mine.filter(x => keys.has(pstart[x.period_id])), x => x.amount)
      tDue += due; tPaid += pd
      const stt = due === 0 ? 'Libur' : pd >= due ? 'Lunas' : pd > 0 ? 'Sebagian' : 'Belum'
      return [BLN[+m.slice(5) - 1] + ' ' + m.slice(0, 4), ok.length + (ps.length > ok.length ? ` (+${ps.length - ok.length} tidak dipungut)` : ''), rp(due), rp(pd), rp(Math.max(0, due - pd)), SL[stt]]
    })
    d = { h: ['Bulan', 'Periode dipungut', 'Kewajiban', 'Dibayar', 'Kurang', 'Keterangan'], r: [...r, ['TOTAL', '', rp(tDue), rp(tPaid), rp(Math.max(0, tDue - tPaid)), '']] }
  }
  else { const ms = [...new Set(L.map(e => e.entry_date.slice(0, 7)))].sort(); d = { h: ['Bulan', 'Pemasukan', 'Pengeluaran', 'Selisih'], r: ms.map(m => { const x = L.filter(e => e.entry_date.startsWith(m)); return [BLN[+m.slice(5) - 1] + ' ' + m.slice(0, 4), rp(inn(x)), rp(out(x)), rp(inn(x) - out(x))] }) } }
  const exp = fmt => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([d.h, ...d.r]), 'Laporan'); XLSX.writeFile(wb, `laporan-kasku.${fmt}`, { bookType: fmt }) }
  return (<>
    <h1>Laporan</h1><p className="sub">Filter berdasarkan periode, lalu cetak atau ekspor.</p>
    <div className="row"><select value={t} onChange={e => setT(e.target.value)}>{Object.entries(titles).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
      {t === '2' ? <select value={k} onChange={e => setK(e.target.value)}>{pl.map(p => <option key={p.k} value={p.k}>{p.l}</option>)}</select>
        : t === '7' ? <select value={sidE} onChange={e => setSid(e.target.value)}>{D.students.map(s => <option key={s.id} value={s.id}>{s.seq_no ? s.seq_no + '. ' : ''}{s.full_name}</option>)}</select>
        : <><input type="date" value={from} onChange={e => setFrom(e.target.value)} /><input type="date" value={to} onChange={e => setTo(e.target.value)} /></>}
      <span className="sp" /><button className="b g" onClick={() => window.print()}>Cetak / PDF</button><button className="b g" onClick={() => exp('csv')}>CSV</button><button className="b" onClick={() => exp('xlsx')}>Excel</button></div>
    <div className="card"><h2>{titles[t]}{t === '7' ? ' ' + (D.students.find(x => x.id === sidE)?.full_name || '') : ''} — Kelas {D.cls?.name}, TA {D.set.school_year}</h2><T h={d.h} r={d.r} />{t === '7' && <p className="sub" style={{ fontSize: 13, marginTop: 10 }}>Periode dikelompokkan menurut bulan tanggal awalnya (minggu yang melewati pergantian bulan masuk ke bulan awal). Periode yang ditandai tidak dipungut tidak dihitung. Total tunggakan = total kewajiban dikurangi total dibayar sampai periode berjalan.</p>}{t === '1' && <p className="sub" style={{ fontSize: 13, marginTop: 10 }}>Sisa tunggakan dihitung dari {due.length} periode berjalan ({rp(D.set.amount)} per periode){skipped ? `, tidak termasuk ${skipped} periode yang ditandai tidak dipungut` : ''}. Siswa nonaktif tidak dihitung.</p>}</div>
  </>)
}

function Saya({ D, pl, paid, stat }) {
  const s = D.students[0]
  if (!s) return <><h1>Status Saya</h1><p className="sub">Akun ini belum terhubung ke data siswa.</p></>
  return (<>
    <h1>Status Saya</h1><p className="sub">{s.full_name} · NIS {s.nis} · Kelas {D.cls?.name}</p>
    <div className="card"><h2>Status per periode</h2><T h={['Periode', 'Dibayar', 'Status']} r={pl.map(p => [p.l, rp(paid(s.id, p.k)), <Tag s={stat(s.id, p.k)} />])} /></div>
    <div className="card"><h2>Riwayat pembayaran saya</h2><T h={['Tanggal', 'Nominal']} r={D.pay.filter(x => !x.voided_at).map(x => [tgl(x.paid_on), rp(x.amount)])} /></div>
  </>)
}

function Pengaturan({ me, D, load }) {
  const [inv, setInv] = useState([]), [pf, setPf] = useState([]), [au, setAu] = useState([]), [m, setM] = useState(null)
  const ref = useCallback(async () => {
    const [a, b, c] = await Promise.all([sb.from('invitations').select('*'), sb.from('profiles').select('*'), sb.from('audit_logs').select('*').order('id', { ascending: false }).limit(15)])
    setInv(a.data || []); setPf(b.data || []); setAu(c.data || [])
  }, [])
  useEffect(() => { ref() }, [ref])
  const s = D.set
  const editSet = () => setM({
    title: 'Pengaturan Kas', fields: [{ k: 'name', label: 'Nama kelas', def: D.cls.name }, { k: 'school_year', label: 'Tahun ajaran', def: s.school_year },
      { k: 'amount', label: 'Nominal kas (Rp)', type: 'number', def: s.amount }, { k: 'frequency', label: 'Frekuensi', def: s.frequency, options: [['Mingguan', 'Mingguan'], ['Bulanan', 'Bulanan']] },
      { k: 'pay_day', label: 'Hari pembayaran', def: s.pay_day }],
    save: async v => {
      const a = await sb.from('cash_settings').update({ amount: +v.amount || 0, frequency: v.frequency, pay_day: v.pay_day, school_year: v.school_year, updated_at: new Date().toISOString() }).eq('class_id', me.class_id)
      const b = await sb.from('classes').update({ name: v.name, school_year: v.school_year }).eq('id', me.class_id)
      if (a.error || b.error) return (a.error || b.error).message; await load()
    }
  })
  const invite = () => setM({
    title: 'Undang Pengguna', fields: [{ k: 'email', label: 'Email', type: 'email' }, { k: 'full_name', label: 'Nama' },
      { k: 'role', label: 'Peran', def: 'bendahara', options: [['bendahara', 'Bendahara'], ['admin', 'Wali Kelas'], ['siswa', 'Siswa']] },
      { k: 'student_id', label: 'Siswa (khusus peran Siswa)', def: '', options: [['', '—'], ...D.students.map(x => [x.id, x.full_name])] }],
    save: async v => {
      if (!v.email.trim() || !v.full_name.trim()) return 'Email dan nama wajib diisi.'
      if (v.role === 'siswa' && !v.student_id) return 'Pilih siswa untuk peran Siswa.'
      const { error } = await sb.from('invitations').insert({ email: v.email.trim().toLowerCase(), full_name: v.full_name.trim(), role: v.role, class_id: me.class_id, student_id: v.role === 'siswa' ? v.student_id : null })
      if (error) return error.code === '23505' ? 'Email ini sudah diundang.' : error.message; await ref()
    }
  })
  const rm = async (tbl, id, msg) => { if (confirm(msg)) { const { error } = await sb.from(tbl).delete().eq('id', id); error ? alert(error.message) : ref() } }
  return (<>
    <h1>Pengaturan</h1><p className="sub">Aturan kas, akun pengguna, dan riwayat perubahan.</p>
    <div className="card"><div className="row"><h2 className="sp">Kas kelas {D.cls.name}</h2><button className="b" onClick={editSet}>Ubah</button></div>
      <p>Tahun ajaran {s.school_year} · {rp(s.amount)} {s.frequency.toLowerCase()} · hari {s.pay_day}</p></div>
    <div className="card"><div className="row"><h2 className="sp">Pengguna</h2><button className="b" onClick={invite}>+ Undang</button></div>
      <T h={['Nama', 'Peran', 'Status', '']} r={[...pf.map(p => [p.full_name, RL[p.role], 'Aktif', p.id === me.id ? '' : <button className="b d s" onClick={() => rm('profiles', p.id, 'Cabut akses ' + p.full_name + '?')}>Cabut</button>]),
        ...inv.map(i => [i.full_name + ' (' + i.email + ')', RL[i.role], 'Diundang', <button className="b d s" onClick={() => rm('invitations', i.id, 'Batalkan undangan?')}>Batalkan</button>])]} />
      <p className="sub" style={{ fontSize: 13, marginTop: 10 }}>Pengguna yang diundang mendaftar sendiri di halaman Masuk memakai email yang sama.</p></div>
    <div className="card"><h2>Riwayat perubahan</h2><T h={['Waktu', 'Aksi', 'Tabel']} r={au.map(a => [new Date(a.created_at).toLocaleString('id-ID'), a.action, a.table_name])} /></div>
    {m && <Modal title={m.title} fields={m.fields} onSave={m.save} onClose={() => setM(null)} />}
  </>)
}

function KelolaAkun({ me }) {
  const [rows, setRows] = useState(null), [code, setCode] = useState(''), [m, setM] = useState(false), [msg, setMsg] = useState('')
  const ref = useCallback(async () => {
    const [a, b] = await Promise.all([sb.rpc('platform_classes'), sb.rpc('platform_code')])
    if (a.error || b.error) return setMsg((a.error || b.error).message)
    setRows(a.data); setCode(b.data || '')
  }, [])
  useEffect(() => { ref() }, [ref])
  const ajakan = `Ayo pakai Kasku – Kas Kelasku untuk mencatat kas kelas.\n1. Buka ${location.origin}\n2. Pilih "Daftar akun baru", isi email dan kata sandi\n3. Setelah masuk, isi Kode pendaftaran Wali Kelas: ${code}\n4. Isi nama kelas dan nominal kas, lalu Buat kelas.`
  const salin = async () => { try { await navigator.clipboard.writeText(ajakan); setMsg('Teks ajakan disalin. Tempel di WhatsApp.') } catch { prompt('Salin teks ini:', ajakan) } }
  const toggle = async c => {
    if (!confirm(`${c.active ? 'Nonaktifkan' : 'Aktifkan kembali'} kelas ${c.name} (${c.wali || '-'})?${c.active ? '\nSemua pengguna kelas ini tidak bisa membuka datanya sampai diaktifkan lagi. Data tidak dihapus.' : ''}`)) return
    const { error } = await sb.rpc('platform_set_class_active', { p_class: c.id, p_active: !c.active })
    error ? alert(error.message) : ref()
  }
  if (!rows) return <div className="empty">{msg || 'Memuat…'}</div>
  return (<>
    <h1>Kelola Akun</h1><p className="sub">Bagikan Kasku ke wali kelas lain. Setiap kelas punya data sendiri yang terpisah.</p>
    <div className="card"><div className="row"><h2 className="sp" style={{ margin: 0 }}>Kode pendaftaran Wali Kelas: <b style={{ color: 'var(--pr)' }}>{code || '(tanpa kode)'}</b></h2>
      <button className="b g" onClick={() => setM(true)}>Ganti Kode</button><button className="b" onClick={salin}>Salin Teks Ajakan</button></div>
      <p className="sub" style={{ fontSize: 13, marginTop: 10 }}>Kirim teks ajakan ke wali kelas yang ingin memakai aplikasi. Ganti kode jika kode tersebar ke orang yang tidak diinginkan; kelas yang sudah terdaftar tetap bisa masuk.</p>
      <p className="out">{msg}</p></div>
    <div className="card"><h2>Kelas terdaftar ({rows.length})</h2>
      <T h={['Kelas', 'TA', 'Wali Kelas', 'Pengguna', 'Siswa', 'Terdaftar', 'Status', '']} r={rows.map(c => [c.name, c.school_year,
        <>{c.wali || '-'}<br /><small style={{ color: 'var(--mu)' }}>{c.wali_email}</small></>, c.users, c.students, tgl(c.created_at.slice(0, 10)),
        <span className={'tag ' + (c.active ? 'Lunas' : 'Belum')}>{c.active ? 'Aktif' : 'Nonaktif'}</span>,
        c.id === me.class_id ? '' : <button className={'b s ' + (c.active ? 'd' : 'g')} onClick={() => toggle(c)}>{c.active ? 'Nonaktifkan' : 'Aktifkan'}</button>])} /></div>
    {m && <Modal title="Ganti Kode Pendaftaran" onClose={() => setM(false)} fields={[{ k: 'code', label: 'Kode baru (min. 4 karakter)', def: code }]}
      onSave={async v => { const { error } = await sb.rpc('platform_set_code', { p_code: v.code }); if (error) return error.message; setMsg(''); await ref() }} />}
  </>)
}
