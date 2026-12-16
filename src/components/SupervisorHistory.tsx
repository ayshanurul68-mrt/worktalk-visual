import { useState, useEffect, useCallback, useRef } from 'react';
import {
    History,
    Search,
    WifiOff,
    BellRing,
    Wifi,
    X,
    RefreshCw,
    Loader2,
    AlertCircle,
    ChevronRight,
    Zap,
    Building2,
    Wrench,
    User,
    Trash2
} from 'lucide-react';

import { useLanguage } from '../i18n/LanguageContext';
import { notifyChatChanged } from '../hooks/useChatNotifications';
import { supabase } from '../lib/supabase';

import {
    getSupervisorInstructions, deleteInstruction, deleteInstructionConfirmation
} from '../services/instructionService';

import type {
    Instruction
} from '../services/instructionService';

interface SupervisorHistoryProps {
    supervisorId: string;
    onSelect: (instruction: Instruction) => void;
}

const categories = {
    elektrik: {
        name: 'electrical' as const,
        icon: Zap
    },
    pembinaan: {
        name: 'construction' as const,
        icon: Building2
    },
    paip: {
        name: 'plumbing' as const,
        icon: Wrench
    }
};

const statuses = {
    pending: {
        label: 'pending' as const,
        style: 'bg-amber-100 text-amber-700'
    },
    understood: {
        label: 'understood' as const,
        style: 'bg-green-100 text-green-700'
    },
    need_explanation: {
        label: 'explanationRequired' as const,
        style: 'bg-red-100 text-red-700'
    }
};

type StatusFilter =
    | 'all'
    | 'pending'
    | 'understood'
    | 'need_explanation';

export default function SupervisorHistory({
                                              supervisorId,
                                              onSelect
                                          }: SupervisorHistoryProps) {

    const { language, t } = useLanguage();
    const ms = language === 'ms';
    const [query, setQuery] = useState('');
    const unknownWorker = ms ? 'Pekerja tidak diketahui' : 'Unknown worker';
    const [instructions, setInstructions] =
        useState<Instruction[]>([]);

    const [workerNames, setWorkerNames] =
        useState<Record<string, string>>({});

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [connection, setConnection] = useState<'connecting' | 'live' | 'offline'>('connecting');
    const [notice, setNotice] = useState('');
    const requestVersion = useRef(0);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState('');
    const [deleteNotice, setDeleteNotice] = useState('');

    const [filter, setFilter] =
        useState<StatusFilter>('all');

    const loadHistory = useCallback(async (background = false) => {
        const version = ++requestVersion.current;

        if (!background) setLoading(true);
        setError('');

        try {

            const data =
                await getSupervisorInstructions(supervisorId);

            const workerIds = [
                ...new Set(
                    data.map(item => item.worker_id)
                )
            ];

            const names: Record<string, string> = {};

            if (workerIds.length > 0) {

                const {
                    data: workers,
                    error: workerError
                } = await supabase
                    .from('profiles')
                    .select('id, full_name')
                    .in('id', workerIds);

                if (workerError) throw workerError;

                workers?.forEach(worker => {
                    names[worker.id] = worker.full_name;
                });

            }

            if (version !== requestVersion.current) return;
            setInstructions(data);
            setWorkerNames(names);

        } catch (err) {

            if (version !== requestVersion.current) return;
            setError(
                err && typeof err === 'object'
                && 'message' in err
                    ? String(err.message)
                    : 'Unable to load instruction history.'
            );

        } finally {

            if (version === requestVersion.current) setLoading(false);

        }

    }, [supervisorId]);

    useEffect(() => {
        let active = true;
        setConnection('connecting');
        setInstructions([]);
        setWorkerNames({});
        setQuery('');
        setFilter('all');
        setNotice('');
        void loadHistory();

        const channel = supabase
            .channel(`supervisor-history-${supervisorId}`)
            .on('postgres_changes', {
                event: 'UPDATE', schema: 'public', table: 'instructions',
                filter: `supervisor_id=eq.${supervisorId}`
            }, payload => {
                if (!active) return;
                const status = payload.new.status;
                if (status === 'understood' || status === 'need_explanation') {
                    setNotice(status);
                }
                void loadHistory(true);
            })
            .on('postgres_changes', {
                event: 'INSERT', schema: 'public', table: 'instructions',
                filter: `supervisor_id=eq.${supervisorId}`
            }, () => {
                if (active) void loadHistory(true);
            })
            .subscribe(status => {
                if (!active) return;
                if (status === 'SUBSCRIBED') {
                    setConnection('live');
                    void loadHistory(true);
                } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                    setConnection('offline');
                }
            });

        let polling = false;
        const refresh = async () => {
            if (!active || polling || document.visibilityState === 'hidden') return;
            polling = true;
            try { await loadHistory(true); } finally { polling = false; }
        };
        const timer = window.setInterval(() => void refresh(), 6000);
        const onVisible = () => void refresh();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            active = false;
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
            requestVersion.current++;
            void supabase.removeChannel(channel);
        };
    }, [loadHistory, supervisorId]);

    const handleDelete = async (instruction: Instruction) => {
        if (deletingId || instruction.supervisor_id !== supervisorId) return;
        if (!window.confirm(deleteInstructionConfirmation(ms))) return;
        setDeletingId(instruction.id);
        setDeleteError('');
        setDeleteNotice('');
        try {
            await deleteInstruction(instruction.id);
            ++requestVersion.current;
            setInstructions(previous => previous.filter(item => item.id !== instruction.id));
            setDeleteNotice('deleted');
            notifyChatChanged();
            void loadHistory(true);
        } catch (err) {
            console.error('Unable to delete instruction', err);
            setDeleteError('failed');
        } finally {
            setDeletingId(null);
        }
    };

    const pendingCount = instructions.filter(
        item => item.status === 'pending'
    ).length;

    const understoodCount = instructions.filter(
        item => item.status === 'understood'
    ).length;

    const explanationCount = instructions.filter(
        item => item.status === 'need_explanation'
    ).length;

    const filteredInstructions = instructions.filter(
        item => (filter === 'all' || item.status === filter) &&
            [workerNames[item.worker_id] || unknownWorker, item.original_text, item.standard_malay, item.translated_text]
                .some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
    );

    const statistics = [
        {
            label: 'totalSent' as const,
            count: instructions.length,
            color: 'text-blue-600',
            value: 'all'
        },
        {
            label: 'pending' as const,
            count: pendingCount,
            color: 'text-amber-600',
            value: 'pending'
        },
        {
            label: 'understood' as const,
            count: understoodCount,
            color: 'text-green-600',
            value: 'understood'
        },
        {
            label: 'explanationRequired' as const,
            count: explanationCount,
            color: 'text-red-600',
            value: 'need_explanation'
        }
    ] as const;

    return (
        <div className="space-y-4">

            {/* History Header */}

            <div className="flex items-center justify-between">

                <div>
                    <h2 className="text-xl font-extrabold text-[#142B45]">
                        {t('instructionHistory')}
                    </h2>

                    <p className="text-xs text-slate-500 mt-1">
                        {ms ? 'Pantau arahan dan maklum balas pekerja.' : 'Monitor instructions and worker feedback.'}
                    </p>
                    <p role="status" className={`flex items-center gap-1 text-xs mt-2 ${connection === 'live' ? 'text-green-600' : 'text-slate-500'}`}>
                        {connection === 'live' ? <Wifi size={14} /> : connection === 'connecting' ? <Loader2 size={14} className="animate-spin" /> : <WifiOff size={14} />}
                        {connection === 'live' ? t('liveConnection') : connection === 'connecting' ? t('connecting') : (ms ? 'Sambungan terputus — muat semula secara manual' : 'Disconnected — refresh manually')}
                    </p>
                </div>

                <button
                    type="button"
                    disabled={loading}
                    onClick={() => void loadHistory()}
                    aria-label={t('refresh')}
                    className="p-3 rounded-xl bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                >
                    <RefreshCw
                        size={18}
                        className={loading ? 'animate-spin' : ''}
                    />
                </button>

            </div>

            {deleteNotice && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{ms ? 'Arahan dipadam untuk anda dan pekerja.' : 'Instruction deleted for you and the worker.'}</div>}
            {deleteError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{ms ? 'Gagal memadam arahan. Cuba lagi atau muat semula.' : 'Unable to delete instruction. Try again or refresh.'}</div>}

            {notice && (
                <div role="status" className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl p-3 text-blue-700">
                    <BellRing size={20} className="shrink-0" />
                    <div className="flex-1">
                        <p className="font-bold text-sm">{t('newWorkerFeedback')}</p>
                        <p className="text-xs mt-1">{notice === 'understood' ? (ms ? 'Pekerja telah mengesahkan pemahaman arahan.' : 'A worker confirmed understanding of an instruction.') : (ms ? 'Pekerja meminta penjelasan lanjut.' : 'A worker requested further explanation.')}</p>
                    </div>
                    <button type="button" aria-label={t('close')} onClick={() => setNotice('')}><X size={18} /></button>
                </div>
            )}

            {/* Interactive Statistics */}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">

                {statistics.map(stat => (

                    <button
                        key={stat.value}
                        type="button"
                        onClick={() => setFilter(stat.value)}
                        aria-pressed={filter === stat.value}
                        className={`bg-white rounded-xl p-3 text-center border transition-all ${
                            filter === stat.value
                                ? 'border-blue-500 ring-2 ring-blue-100'
                                : 'border-slate-200 hover:border-blue-300'
                        }`}
                    >

                        <p className={`text-2xl font-bold ${stat.color}`}>
                            {stat.count}
                        </p>

                        <p className="text-xs text-slate-500">
                            {t(stat.label)}
                        </p>

                    </button>

                ))}

            </div>

            <div className="relative">
                <Search size={19} className="absolute left-4 top-3.5 text-slate-400" />
                <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                       aria-label={t('search')}
                       placeholder={ms ? 'Cari pekerja atau arahan...' : 'Search workers or instructions...'}
                       className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-12 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
            </div>
            {/* Active Filter */}

            <div className="flex items-center justify-between">

                <p className="text-xs font-semibold text-slate-500">
                    {ms ? `${filteredInstructions.length} arahan dipaparkan` : `${filteredInstructions.length} instruction(s) shown`}
                </p>

                {(filter !== 'all' || query) && (

                    <button
                        type="button"
                        onClick={() => { setFilter('all'); setQuery(''); }}
                        className="text-xs font-bold text-blue-600"
                    >
                        {ms ? 'Kosongkan penapis' : 'Clear filters'}
                    </button>

                )}

            </div>

            {/* Loading State */}

            {loading && (

                <div className="flex items-center justify-center gap-2 py-10 text-slate-500">

                    <Loader2
                        size={20}
                        className="animate-spin"
                    />

                    {t('loading')}

                </div>

            )}

            {/* Error State */}

            {error && (

                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2 text-sm text-red-600">

                    <AlertCircle size={20} />

                    {t('loadError')}

                </div>

            )}

            {/* Empty State */}

            {!loading && !error
                && filteredInstructions.length === 0 && (

                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">

                        <History
                            size={44}
                            className="mx-auto mb-3 text-slate-400"
                        />

                        <h3 className="font-bold text-[#142B45]">
                            {t('noResults')}
                        </h3>

                        <p className="text-sm text-slate-500 mt-2">

                            {instructions.length === 0 ? t('noInstructions') : (ms ? 'Tiada arahan sepadan dengan carian atau penapis.' : 'No instructions match your search or filter.')}

                        </p>

                    </div>

                )}

            {/* Instruction History List */}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {!loading && !error
                    && filteredInstructions.map(instruction => {

                        const category =
                            categories[instruction.category];

                        const status =
                            statuses[instruction.status];

                        const CategoryIcon = category.icon;

                        return (

                            <article key={instruction.id} className="min-w-0 bg-white border border-slate-200 rounded-2xl hover:border-blue-400 hover:shadow-md transition-all flex flex-col">
                            <button
                                type="button"
                                disabled={deletingId !== null}
                                onClick={() => onSelect(instruction)}
                                className="w-full flex-1 p-4 text-left space-y-3 disabled:opacity-60"
                            >

                                {/* Category & Status */}

                                <div className="flex items-center justify-between gap-2">

                                    <div className="flex items-center gap-2">

                                        <CategoryIcon
                                            size={18}
                                            className="text-blue-600"
                                        />

                                        <span className="font-bold text-sm text-[#142B45]">
                                    {t(category.name)}
                                </span>

                                    </div>

                                    <span className={`px-2 py-1 rounded-lg text-[10px] font-semibold ${status.style}`}>
                                {t(status.label)}
                            </span>

                                </div>

                                {/* Worker Name */}

                                <div className="flex items-center gap-2 text-xs text-slate-500">

                                    <User size={14} />

                                    <span>
                                {t('recipient')}: {
                                        workerNames[instruction.worker_id]
                                        || unknownWorker
                                    }
                            </span>

                                </div>

                                {/* Original Instruction */}

                                <p className="text-sm text-[#263445] leading-relaxed">
                                    {instruction.original_text}
                                </p>

                                {/* Date & Time */}

                                <p className="text-xs text-slate-400">

                                    {t('sentAt')}: {
                                    new Date(
                                        instruction.created_at
                                    ).toLocaleString(ms ? 'ms-MY' : 'en-MY')
                                }

                                </p>

                                {instruction.status !== 'pending' && (

                                    <p className="text-xs text-slate-400">

                                        {t('feedbackUpdated')}: {
                                        new Date(
                                            instruction.updated_at
                                        ).toLocaleString(ms ? 'ms-MY' : 'en-MY')
                                    }

                                    </p>

                                )}

                                {/* {t('viewDetails')} */}

                                <div className="border-t border-slate-100 pt-3 flex items-center justify-between">

                            <span className="text-xs font-bold text-blue-600">
                                {t('viewDetails')}
                            </span>

                                    <ChevronRight
                                        size={18}
                                        className="text-blue-600"
                                    />

                                </div>

                            </button>
                            {instruction.supervisor_id === supervisorId && <div className="px-4 pb-4">
                                <button type="button" disabled={deletingId !== null}
                                    onClick={() => void handleDelete(instruction)}
                                    className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50">
                                    {deletingId === instruction.id ? <Loader2 size={16} className="animate-spin"/> : <Trash2 size={16}/>}
                                    {deletingId === instruction.id ? (ms ? 'Memadam…' : 'Deleting…') : (ms ? 'Padam arahan' : 'Delete instruction')}
                                </button>
                            </div>}
                            </article>

                        );

                    })}
            </div>

        </div>
    );
}
