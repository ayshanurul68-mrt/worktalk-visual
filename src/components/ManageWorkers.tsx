import { useEffect, useState, useCallback } from 'react';
import { Users, Search, UserMinus, UserCheck, RefreshCw, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import { WORK_CATEGORIES, categoryName } from '../services/workCategories';
import type { WorkCategory } from '../services/workCategories';

interface ManagedWorker {
    id: string;
    full_name: string | null;
    work_category: WorkCategory | null;
    worker_active: boolean;
}

export default function ManageWorkers() {
    const { language } = useLanguage();
    const ms = language === 'ms';
    const [workers, setWorkers] = useState<ManagedWorker[]>([]);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('all');
    const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const load = useCallback(async () => {
        setLoading(true); setError('');
        try {
            const { data, error } = await supabase.from('profiles')
                .select('id,full_name,work_category,worker_active')
                .eq('role', 'worker').order('full_name');
            if (error) throw error;
            setWorkers((data ?? []) as ManagedWorker[]);
        } catch {
            setError('load');
        } finally { setLoading(false); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const name = (worker: ManagedWorker) => worker.full_name?.trim() || (ms ? 'Pekerja tanpa nama' : 'Unnamed worker');
    const filtered = workers.filter(worker =>
        (category === 'all' || worker.work_category === category) &&
        (status === 'all' || worker.worker_active === (status === 'active')) &&
        name(worker).toLowerCase().includes(query.trim().toLowerCase())
    );
    const active = workers.filter(w => w.worker_active).length;

    const change = async (worker: ManagedWorker) => {
        if (saving) return;
        const next = !worker.worker_active;
        const confirmation = next
            ? (ms ? `Aktifkan semula ${name(worker)} untuk menerima arahan baharu?` : `Reactivate ${name(worker)} to receive new instructions?`)
            : (ms ? `Keluarkan ${name(worker)} daripada senarai pekerja aktif semua penyelia? Akaun dan sejarah arahan dikekalkan.` : `Remove ${name(worker)} from the active worker list for all supervisors? Their account and instruction history will be kept.`);
        if (!window.confirm(confirmation)) return;
        setSaving(worker.id); setError(''); setNotice('');
        try {
            const { error } = await supabase.rpc('worktalk_set_worker_active', {
                p_worker_id: worker.id, p_active: next
            });
            if (error) throw error;
            setWorkers(previous => previous.map(item => item.id === worker.id ? { ...item, worker_active: next } : item));
            setNotice(next ? (ms ? 'Pekerja diaktifkan semula.' : 'Worker reactivated.') : (ms ? 'Pekerja dikeluarkan daripada senarai aktif.' : 'Worker removed from the active list.'));
        } catch {
            setError('save');
        } finally { setSaving(null); }
    };

    return <section className="space-y-5">
        <div className="flex items-center justify-between gap-3">
            <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#142B45]">{ms ? 'Urus pekerja' : 'Manage workers'}</h1>
                <p className="text-sm text-slate-600 mt-1">{ms ? 'Urus ketersediaan pekerja untuk menerima arahan baharu.' : 'Manage which workers are available to receive new instructions.'}</p>
            </div>
            <button type="button" disabled={loading || !!saving} onClick={()=>void load()} aria-label={ms ? 'Muat semula' : 'Refresh'} className="rounded-xl bg-white border border-slate-200 text-blue-700 p-3 shrink-0 disabled:opacity-50"><RefreshCw size={19} className={loading ? 'animate-spin' : ''}/></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-600">{ms ? 'Pekerja aktif' : 'Active workers'}</p><p className="text-3xl font-extrabold text-teal-700 mt-2">{loading || error === 'load' ? '—' : active}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-600">{ms ? 'Pekerja tidak aktif' : 'Inactive workers'}</p><p className="text-3xl font-extrabold text-slate-600 mt-2">{loading || error === 'load' ? '—' : workers.length - active}</p></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                {(['active','inactive','all'] as const).map(value => <button key={value} type="button" aria-pressed={value === status} onClick={()=>setStatus(value)} className={`rounded-xl px-4 py-2.5 border text-sm font-bold ${status === value ? 'bg-[#142B45] text-white border-[#142B45]' : 'bg-white border-slate-200 text-slate-600'}`}>
                    {value === 'active' ? (ms ? 'Aktif' : 'Active') : value === 'inactive' ? (ms ? 'Tidak aktif' : 'Inactive') : (ms ? 'Semua' : 'All')}
                </button>)}
            </div>
            <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,200px)] gap-2">
                <label className="flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5"><Search size={19} className="text-slate-400 shrink-0"/><input type="search" className="min-w-0 w-full outline-none text-sm" value={query} onChange={e=>setQuery(e.target.value)} placeholder={ms ? 'Cari nama pekerja' : 'Search worker name'} aria-label={ms ? 'Cari pekerja' : 'Search workers'}/></label>
                <select value={category} onChange={e=>setCategory(e.target.value)} aria-label={ms ? 'Bidang' : 'Work category'} className="rounded-xl border border-slate-300 bg-white p-3 text-sm">
                    <option value="all">{ms ? 'Semua bidang' : 'All categories'}</option>
                    {WORK_CATEGORIES.map(item => <option key={item.id} value={item.id}>{item[language]}</option>)}
                </select>
            </div>
            {notice && <p role="status" className="rounded-xl bg-green-50 p-3 text-green-800 text-sm">{notice}</p>}
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700 text-sm">{error === 'load' ? (ms ? 'Senarai gagal dimuatkan.' : 'Could not load workers.') : (ms ? 'Status gagal diubah. Semak kebenaran atau cuba lagi.' : 'Could not change status. Check permission or try again.')}</p>}
            {loading ? <div className="flex gap-2 items-center justify-center py-8 text-slate-500"><Loader2 size={20} className="animate-spin"/>{ms ? 'Memuatkan…' : 'Loading…'}</div> : !filtered.length ? <div className="py-8 text-center text-slate-500"><Users size={36} className="mx-auto mb-3"/>{ms ? 'Tiada pekerja dijumpai.' : 'No workers found.'}</div> : <div className="divide-y divide-slate-100">
                {filtered.map(worker => <div key={worker.id} className="flex flex-wrap items-center gap-3 py-4">
                    <div className="w-11 h-11 bg-blue-50 text-blue-700 rounded-full flex items-center justify-center shrink-0"><Users size={21}/></div>
                    <div className="flex-1 min-w-32"><p className="font-bold break-words text-[#142B45]">{name(worker)}</p><p className="text-sm text-slate-500">{categoryName(worker.work_category, language)}</p></div>
                    <span className={`text-xs font-semibold rounded-full px-2.5 py-1 ${worker.worker_active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'}`}>{worker.worker_active ? (ms ? 'Aktif' : 'Active') : (ms ? 'Tidak aktif' : 'Inactive')}</span>
                    <button type="button" disabled={!!saving} onClick={()=>void change(worker)} className={`rounded-xl px-3 py-2.5 text-sm font-bold border flex gap-2 items-center disabled:opacity-50 ${worker.worker_active ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100' : 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100'}`}>
                        {saving === worker.id ? <Loader2 size={17} className="animate-spin"/> : worker.worker_active ? <UserMinus size={17}/> : <UserCheck size={17}/>}
                        {worker.worker_active ? (ms ? 'Keluarkan' : 'Remove') : (ms ? 'Aktifkan semula' : 'Reactivate')}
                    </button>
                </div>)}
            </div>}
            <p className="text-xs text-slate-500">{ms ? 'Akaun dan rekod arahan kekal. Pekerja yang tidak aktif tidak boleh menerima arahan baharu daripada mana-mana penyelia.' : 'Accounts and instruction history are kept. Inactive workers cannot receive new instructions from any supervisor.'}</p>
        </div>
    </section>;
}
