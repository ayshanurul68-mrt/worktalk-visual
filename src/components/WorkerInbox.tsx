import { useEffect, useState, useCallback, useRef } from 'react';
import { Inbox, RefreshCw, Loader2, AlertCircle, ChevronRight, Zap, Building2, Wrench, BellRing, Wifi, WifiOff, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getWorkerInstructions } from '../services/instructionService';
import type { Instruction } from '../services/instructionService';
import type { WorkCategory } from '../services/workCategories';
import { categoryName } from '../services/workCategories';
import { useLanguage } from '../i18n/LanguageContext';

interface WorkerInboxProps {
    workerId: string;
    category: WorkCategory | null;
    onSelect: (instruction: Instruction) => void;
}
const categories = {
    elektrik: { key: 'electrical', icon: Zap },
    pembinaan: { key: 'construction', icon: Building2 },
    paip: { key: 'plumbing', icon: Wrench }
} as const;
const statuses = {
    pending: { key: 'pending', style: 'bg-amber-100 text-amber-800' },
    understood: { key: 'understood', style: 'bg-green-100 text-green-800' },
    need_explanation: { key: 'explanationRequired', style: 'bg-red-100 text-red-800' }
} as const;
type Filter = 'all' | Instruction['status'];
const filters: Filter[] = ['all', 'pending', 'understood', 'need_explanation'];

export default function WorkerInbox({ workerId, category, onSelect }: WorkerInboxProps) {
    const { language, t } = useLanguage();
    const ms = language === 'ms';
    const [instructions, setInstructions] = useState<Instruction[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [connection, setConnection] = useState<'connecting' | 'live' | 'offline'>('connecting');
    const [newCount, setNewCount] = useState(0);
    const [filter, setFilter] = useState<Filter>('all');
    const requestId = useRef(0);

    const loadInstructions = useCallback(async (silent = false) => {
        const id = ++requestId.current;
        if (!silent) setLoading(true);
        setError(false);
        try {
            const data = await getWorkerInstructions(workerId);
            if (id === requestId.current) setInstructions(data.filter(instruction => instruction.category === category));
        } catch (err) {
            console.error('Worker inbox load failed', err);
            if (id === requestId.current) setError(true);
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, [workerId, category]);

    useEffect(() => {
        let active = true;
        setInstructions([]);
        setNewCount(0);
        setFilter('all');
        setConnection('connecting');
        void loadInstructions();
        const channel = supabase.channel(`worker-inbox-${workerId}`)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'instructions', filter: `worker_id=eq.${workerId}` }, payload => {
                if (!active || payload.new.category !== category) return;
                setNewCount(count => count + 1);
                void loadInstructions(true);
            })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'instructions', filter: `worker_id=eq.${workerId}` }, () => {
                if (active) void loadInstructions(true);
            })
            .subscribe(status => {
                if (!active) return;
                if (status === 'SUBSCRIBED') {
                    setConnection('live');
                    void loadInstructions(true);
                } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                    setConnection('offline');
                }
            });
        let polling = false;
        const refresh = async () => {
            if (!active || polling || document.visibilityState === 'hidden') return;
            polling = true;
            try { await loadInstructions(true); } finally { polling = false; }
        };
        const timer = window.setInterval(() => void refresh(), 6000);
        const onVisible = () => void refresh();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            active = false;
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
            ++requestId.current;
            void supabase.removeChannel(channel);
        };
    }, [workerId, category, loadInstructions]);

    const visible = instructions.filter(i => filter === 'all' || i.status === filter);
    const pendingCount = instructions.filter(i => i.status === 'pending').length;
    return (
        <section className="space-y-5 min-w-0">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#142B45]">{t('receivedInstructions')}</h2><p className="text-sm font-semibold text-blue-700 mt-1">{categoryName(category, language)}</p>
                    <div role="status" className={`flex items-center gap-1.5 mt-2 text-xs ${connection === 'live' ? 'text-teal-700' : 'text-slate-500'}`}>
                        {connection === 'live' ? <Wifi size={14} /> : connection === 'connecting' ? <Loader2 size={14} className="animate-spin" /> : <WifiOff size={14} />}
                        {connection === 'live' ? t('liveConnection') : connection === 'connecting' ? t('connecting') : (ms ? 'Sambungan terputus. Muat semula secara manual.' : 'Live connection unavailable. Refresh manually.')}
                    </div>
                </div>
                <button type="button" disabled={loading} onClick={() => void loadInstructions()} aria-label={t('refresh')} title={t('refresh')} className="shrink-0 p-3 rounded-xl bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 disabled:opacity-50">
                    <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
                </button>
            </div>
            {newCount > 0 && <div role="status" className="flex items-center gap-3 rounded-2xl bg-blue-50 border border-blue-200 p-4 text-blue-800">
                <BellRing size={23} className="shrink-0" />
                <div className="flex-1"><p className="font-bold">{t('newInstructionReceived')}</p><p className="text-sm">{ms ? `${newCount} arahan baharu diterima.` : `${newCount} new ${newCount === 1 ? 'instruction' : 'instructions'} received.`}</p></div>
                <button type="button" aria-label={t('close')} onClick={() => setNewCount(0)} className="p-2"><X size={20} /></button>
            </div>}
            <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white border border-slate-200 p-4"><p className="text-sm text-slate-500">{t('totalReceived')}</p><p className="mt-1 text-3xl font-bold text-[#142B45]">{instructions.length}</p></div>
                <div className="rounded-2xl bg-blue-50 border border-blue-100 p-4"><p className="text-sm text-blue-800">{t('pending')}</p><p className="mt-1 text-3xl font-bold text-blue-700">{pendingCount}</p></div>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={ms ? 'Tapis mengikut status' : 'Filter by status'}>
                {filters.map(option => <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)} className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${filter === option ? 'bg-[#142B45] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                    {option === 'all' ? t('all') : t(statuses[option].key)}
                </button>)}
            </div>
            {loading && <div role="status" className="flex items-center justify-center gap-2 py-10 text-slate-500"><Loader2 size={20} className="animate-spin" />{t('loading')}</div>}
            {error && <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-red-700 flex flex-wrap items-center gap-2"><AlertCircle size={20} /> <span className="flex-1">{t('loadError')}</span><button type="button" onClick={() => void loadInstructions()} className="font-semibold underline">{t('retry')}</button></div>}
            {!loading && !error && visible.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><Inbox size={40} className="mx-auto mb-3 text-slate-400" /><h3 className="font-bold text-[#142B45]">{instructions.length === 0 ? t('noInstructions') : t('noResults')}</h3><p className="mt-2 text-sm text-slate-500">{instructions.length === 0 ? (ms ? 'Arahan daripada penyelia akan dipaparkan di sini.' : 'Instructions from your supervisor will appear here.') : (ms ? 'Cuba pilih status lain.' : 'Try selecting another status.')}</p></div>}
            {!loading && !error && <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {visible.map(instruction => {
                    const category = categories[instruction.category];
                    const status = statuses[instruction.status];
                    const CategoryIcon = category.icon;
                    return <button key={instruction.id} type="button" onClick={() => onSelect(instruction)} className="min-w-0 w-full text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 hover:border-blue-400 hover:shadow-sm transition-all flex flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[#142B45] font-semibold text-sm"><span className="p-2 rounded-xl bg-blue-50 text-blue-600"><CategoryIcon size={20} /></span>{t(category.key)}</div>
                            <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${status.style}`}>{t(status.key)}</span>
                        </div>
                        <p lang={instruction.target_language} className="text-base sm:text-lg leading-relaxed text-slate-800 break-words">{instruction.translated_text || t('translationUnavailable')}</p>
                        <p className="text-xs text-slate-500">{t('receivedAt')}: {new Date(instruction.created_at).toLocaleString(ms ? 'ms-MY' : 'en-MY')}</p>
                        <div className="mt-auto border-t border-slate-100 pt-3 flex items-center justify-between text-blue-700 font-semibold text-sm"><span>{ms ? 'Lihat arahan' : 'View instruction'}</span><ChevronRight size={20} /></div>
                    </button>;
                })}
            </div>}
        </section>
    );
}
