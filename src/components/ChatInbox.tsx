import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, ClipboardList, Loader2, MessageCircle, RefreshCw, UserRound } from 'lucide-react';
import type { Profile } from '../hooks/useProfile';
import type { UnreadThread } from '../hooks/useChatNotifications';
import { notifyChatChanged } from '../hooks/useChatNotifications';
import { useLanguage } from '../i18n/LanguageContext';
import { getSupervisorInstructions, getWorkerInstructions } from '../services/instructionService';
import type { Instruction } from '../services/instructionService';
import type { DirectContact } from '../services/directChatService';
import { categoryName } from '../services/workCategories';
import InstructionChat from './InstructionChat';
import DirectConversation from './DirectConversation';

interface ChatInboxProps {
    profile: Profile;
    unread: Record<string, UnreadThread>;
    contacts: DirectContact[];
    contactsLoading: boolean;
    contactsError: boolean;
    onOpenInstruction: (instruction: Instruction) => void;
}

export default function ChatInbox({ profile, unread, contacts, contactsLoading, contactsError, onOpenInstruction }: ChatInboxProps) {
    const { language } = useLanguage();
    const ms = language === 'ms';
    const worker = profile.role === 'worker';
    const [threads, setThreads] = useState<Instruction[]>([]);
    const [selectedPeer, setSelectedPeer] = useState<string | null>(null);
    const [selectedThread, setSelectedThread] = useState<string | null>(null);
    const [tab, setTab] = useState<'direct' | 'instructions'>('direct');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        let active = true;
        let busy = false;
        const load = async () => {
            if (!active || busy || document.visibilityState === 'hidden') return;
            busy = true;
            try {
                const data = await (worker ? getWorkerInstructions(profile.id) : getSupervisorInstructions(profile.id));
                if (!active) return;
                setThreads(data.filter(item => (!worker || item.category === profile.work_category) )
                    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()));
                setError(false);
            } catch {
                if (active) setError(true);
            } finally {
                busy = false;
                if (active) setLoading(false);
            }
        };
        const run = () => void load();
        run();
        const timer = window.setInterval(run, 6000);
        document.addEventListener('visibilitychange', run);
        return () => {
            active = false;
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', run);
        };
    }, [profile.id, profile.work_category, worker, refresh]);

    const peerId = (item: Instruction) => worker ? item.supervisor_id : item.worker_id;
    const peersWithDirectChat = new Set(contacts.map(contact => contact.peer_id));
    const otherThreads = threads.filter(item => !peersWithDirectChat.has(peerId(item)));
    const selected = contacts.find(item => item.peer_id === selectedPeer);
    const peerThreads = threads.filter(item => peerId(item) === selectedPeer);
    const instructionThread = threads.find(item => item.id === selectedThread && (selected ? peerId(item) === selected.peer_id : !peersWithDirectChat.has(peerId(item))));
    const selectedConversation = Boolean(selected || instructionThread);
    const instructionUnread = peerThreads.reduce((sum, item) => sum + (unread[item.id]?.unread_count ?? 0), 0);
    const statusLabel = (item: Instruction) => item.status === 'understood'
        ? (ms ? 'Selesai' : 'Resolved')
        : item.status === 'pending' ? (ms ? 'Menunggu' : 'Pending') : (ms ? 'Perlu penjelasan' : 'Needs explanation');
    const instructionText = (item: Instruction) => worker ? item.translated_text : item.original_text;
    const badge = (count: number) => count > 0 ? <span className="rounded-full bg-red-600 text-white text-xs font-bold min-w-6 px-1.5 py-1 text-center shrink-0">{count > 99 ? '99+' : count}</span> : null;
    const selectContact = (id: string) => {
        setSelectedPeer(id);
        setSelectedThread(null);
        setTab('direct');
    };
    const back = () => { setSelectedPeer(null); setSelectedThread(null); setTab('direct'); };
    const instructionRow = (item: Instruction) => <button key={item.id} type="button"
        onClick={() => { setSelectedThread(item.id); setTab('instructions'); }}
        className={'w-full flex items-center gap-3 p-3 rounded-xl border text-left bg-white hover:border-blue-400 '+(selectedThread === item.id ? 'border-blue-400 bg-blue-50' : 'border-slate-200')}>
        <ClipboardList size={20} className="text-blue-600 shrink-0"/>
        <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500">{categoryName(item.category, language)} · {statusLabel(item)}</p>
            <p className="font-semibold text-sm line-clamp-2 break-words">{instructionText(item)}</p>
            {(unread[item.id]?.callback_count ?? 0) > 0 && <p className="text-xs font-bold text-blue-700 mt-1">{ms ? 'Permintaan panggilan semula' : 'Callback requested'}</p>}
        </div>
        {badge(unread[item.id]?.unread_count ?? 0) ?? <ChevronRight size={18} className="shrink-0 text-slate-400"/>}
    </button>;

    return <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
            <div><h1 className="text-2xl font-extrabold text-[#142B45]">{ms ? 'Perbualan' : 'Chats'}</h1>
                <p className="text-sm text-slate-600 mt-1">{worker ? (ms ? 'Hubungi penyelia yang pernah menghantar arahan kepada anda.' : 'Contact supervisors who have sent you instructions.') : (ms ? 'Berhubung dengan pekerja yang menerima arahan anda.' : 'Contact workers who have received your instructions.')}</p></div>
            <button type="button" onClick={() => { setRefresh(n => n + 1); notifyChatChanged(); }} aria-label={ms ? 'Muat semula' : 'Refresh'} className="shrink-0 rounded-xl border border-slate-200 bg-white p-3 text-blue-700 hover:bg-blue-50"><RefreshCw size={19}/></button>
        </div>
        {(contactsLoading || loading) && <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 size={19} className="animate-spin"/>{ms ? 'Memuatkan perbualan…' : 'Loading conversations…'}</p>}
        {(contactsError || error) && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{ms ? 'Sesetengah perbualan gagal dimuatkan. Cuba muat semula.' : 'Some conversations could not be loaded. Try refreshing.'}</p>}
        {!contactsLoading && !loading && !contactsError && !error && contacts.length === 0 && otherThreads.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <MessageCircle size={37} className="mx-auto text-slate-400 mb-3"/>
            <h2 className="font-bold">{ms ? 'Belum ada kenalan' : 'No contacts yet'}</h2>
            <p className="mt-2 text-sm text-slate-600">{worker ? (ms ? 'Penyelia akan muncul selepas menghantar arahan kepada anda.' : 'Supervisors appear here after sending you an instruction.') : (ms ? 'Pekerja akan muncul selepas anda menghantar arahan.' : 'Workers appear here after you send an instruction.')}</p>
        </div>}
        {(contacts.length > 0 || otherThreads.length > 0) && <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <div className={(selectedConversation ? 'hidden xl:block' : '')+' space-y-2 xl:max-h-[75vh] xl:overflow-y-auto'}>
                {contacts.map(contact => {
                    const related = threads.filter(item => peerId(item) === contact.peer_id);
                    const count = contact.unread_count + related.reduce((sum, item) => sum + (unread[item.id]?.unread_count ?? 0), 0);
                    const callbacks = related.reduce((sum, item) => sum + (unread[item.id]?.callback_count ?? 0), 0);
                    return <button key={contact.peer_id} type="button" onClick={() => selectContact(contact.peer_id)} aria-pressed={selectedPeer === contact.peer_id}
                        className={'w-full rounded-2xl border px-4 py-4 text-left flex items-start gap-3 transition-colors '+(selectedPeer === contact.peer_id ? 'bg-blue-50 border-blue-400' : 'bg-white border-slate-200 hover:border-blue-300')}>
                        <span className="rounded-full bg-blue-100 text-blue-700 flex items-center justify-center w-11 h-11 shrink-0"><UserRound size={22}/></span>
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between gap-2 items-start"><p className="font-bold text-[#142B45] truncate">{contact.peer_name || (worker ? (ms ? 'Penyelia' : 'Supervisor') : (ms ? 'Pekerja' : 'Worker'))}</p>{contact.last_message_at && <p className="text-[10px] text-slate-500 shrink-0">{new Date(contact.last_message_at).toLocaleDateString(ms ? 'ms-MY' : 'en-MY')}</p>}</div>
                            <p className="text-sm text-slate-500 line-clamp-1 break-words mt-1">{contact.last_message || (ms ? 'Mulakan perbualan' : 'Start a conversation')}</p>
                            {callbacks > 0 && <p className="text-xs text-blue-700 font-bold mt-1">{ms ? 'Permintaan panggilan semula' : 'Callback requested'}</p>}
                        </div>
                        {badge(count) ?? <ChevronRight size={18} className="shrink-0 text-slate-400"/>}
                    </button>;
                })}
                {otherThreads.length > 0 && <div className="space-y-2 pt-2"><h2 className="text-sm font-bold text-slate-600">{ms ? 'Perbualan arahan terdahulu' : 'Earlier instruction chats'}</h2>
                    {otherThreads.map(item => <button key={item.id} type="button" onClick={() => { setSelectedPeer(null); setSelectedThread(item.id); setTab('instructions'); }}
                        className="w-full rounded-xl p-3 bg-white border border-slate-200 text-sm text-left flex items-center gap-2"><ClipboardList size={18} className="shrink-0 text-blue-700"/><span className="flex-1 break-words">{instructionText(item)}</span>{badge(unread[item.id]?.unread_count ?? 0)}</button>)}
                </div>}
            </div>
            {selectedConversation ? <div className="min-w-0 space-y-3">
                <button type="button" onClick={back} className="xl:hidden flex items-center gap-2 text-sm font-semibold text-blue-700"><ArrowLeft size={18}/>{ms ? 'Semua perbualan' : 'All chats'}</button>
                {selected && <div className="flex gap-2 rounded-xl border border-slate-200 bg-white p-1">
                    <button type="button" onClick={() => setTab('direct')} aria-pressed={tab === 'direct'} className={'flex-1 py-2.5 px-2 rounded-lg flex items-center justify-center gap-1.5 text-sm font-bold '+(tab === 'direct' ? 'bg-[#142B45] text-white' : 'text-slate-600 hover:bg-slate-50')}>
                        <MessageCircle size={16}/>{ms ? 'Mesej' : 'Messages'}{badge(selected.unread_count)}
                    </button>
                    <button type="button" onClick={() => setTab('instructions')} aria-pressed={tab === 'instructions'} className={'flex-1 py-2.5 px-2 rounded-lg flex items-center justify-center gap-1.5 text-sm font-bold '+(tab === 'instructions' ? 'bg-[#142B45] text-white' : 'text-slate-600 hover:bg-slate-50')}>
                        <ClipboardList size={16}/>{ms ? 'Arahan' : 'Instructions'}{badge(instructionUnread)}
                    </button>
                </div>}
                {selected && tab === 'direct' && <DirectConversation key={selected.peer_id} contact={selected} userId={profile.id} worker={worker}/>}
                {tab === 'instructions' && <>
                    {selected && <div className="space-y-2">{peerThreads.length ? peerThreads.map(instructionRow) : <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">{ms ? 'Tiada chat penjelasan bagi arahan.' : 'No instruction clarification chats.'}</p>}</div>}
                    {instructionThread && <div className="space-y-3"><div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2"><p className="text-xs text-blue-700 font-semibold">{categoryName(instructionThread.category, language)} · {statusLabel(instructionThread)}</p><p className="font-bold text-sm break-words">{instructionText(instructionThread)}</p><button type="button" onClick={() => onOpenInstruction(instructionThread)} className="flex items-center gap-1.5 text-sm text-blue-700 font-bold">{ms ? 'Lihat arahan' : 'View instruction'}<ArrowRight size={16}/></button></div>
                        {(instructionThread.explanation_requested ||
                            instructionThread.status === 'need_explanation') && (
                            <InstructionChat
                                key={instructionThread.id}
                                instruction={instructionThread}
                                userId={profile.id}
                            />
                        )}
                    </div>}
                </>}
            </div> : <div className="hidden xl:flex min-h-64 items-center justify-center rounded-2xl bg-white border border-slate-200 p-8 text-slate-500 text-sm text-center">{ms ? 'Pilih kenalan untuk memulakan perbualan.' : 'Select a contact to start a conversation.'}</div>}
        </div>}
    </section>;
}
