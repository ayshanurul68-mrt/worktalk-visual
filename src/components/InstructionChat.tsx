import { useEffect, useState, useRef } from 'react';
import { MessageCircle, Send, RefreshCw, Phone, Loader2, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { notifyChatChanged } from '../hooks/useChatNotifications';
import { useLanguage } from '../i18n/LanguageContext';
import type { Instruction } from '../services/instructionService';

interface ContactResult {
    context: string;
    phone: string | null;
    supervisorName: string | null;
    error: boolean;
}

interface ChatMessage {
    id: string;
    sender_id: string;
    body: string;
    kind: 'text' | 'callback_request';
    created_at: string;
}

export default function InstructionChat({ instruction, userId }: { instruction: Instruction; userId: string }) {
    const { language } = useLanguage();
    const ms = language === 'ms';
    const worker = userId === instruction.worker_id;
    const closed = instruction.status === 'understood';
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [draft, setDraft] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [sendError, setSendError] = useState(false);
    const [refresh, setRefresh] = useState(0);
    // Never render a contact fetched for a different instruction/account.
    const contactContext = [instruction.id, instruction.supervisor_id, instruction.worker_id, userId, closed].join(':');
    const [contact, setContact] = useState<ContactResult | null>(null);
    const currentContact = contact?.context === contactContext ? contact : null;
    const phone = currentContact?.phone ?? null;
    const supervisorName = currentContact?.supervisorName ?? null;
    const phoneError = currentContact?.error ?? false;
    const [callbackReady, setCallbackReady] = useState(false);
    const [contactLoading, setContactLoading] = useState(true);
    const listRef = useRef<HTMLDivElement>(null);
    const lastId = useRef('');
    const markedRead = useRef('');
    const readBusy = useRef(false);
    const [inView, setInView] = useState(false);
    const [tabVisible, setTabVisible] = useState(document.visibilityState === 'visible');

    // Polling keeps messages live without needing a paid service or a Realtime publication.
    useEffect(() => {
        let active = true;
        let busy = false;
        const load = async () => {
            if (busy) return;
            busy = true;
            try {
                const { data, error } = await supabase.from('worktalk_instruction_messages')
                    .select('id,sender_id,body,kind,created_at').eq('instruction_id', instruction.id)
                    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(200);
                if (error) throw error;
                if (active) { setMessages(((data ?? []) as ChatMessage[]).reverse()); setLoadError(false); }
            } catch {
                if (active) setLoadError(true);
            } finally {
                busy = false;
                if (active) setLoading(false);
            }
        };
        void load();
        const timer = window.setInterval(()=>void load(), 4000);
        return () => { active = false; window.clearInterval(timer); };
    }, [instruction.id, refresh]);

    useEffect(() => {
        const next = messages.at(-1)?.id ?? '';
        if (next !== lastId.current) {
            lastId.current = next;
            const list = listRef.current;
            if (list) list.scrollTop = list.scrollHeight;
        }
    }, [messages]);

    useEffect(() => {
        const element = listRef.current;
        if (!element) return;
        const observer = new IntersectionObserver(entries => {
            setInView(entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.25));
        }, { threshold: 0.25 });
        observer.observe(element);
        const onVisibility = () => setTabVisible(document.visibilityState === 'visible');
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            observer.disconnect();
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    useEffect(() => {
        const latest = messages.at(-1)?.id;
        if (!inView || !tabVisible || !latest || markedRead.current === latest || readBusy.current) return;
        readBusy.current = true;
        void (async () => {
            try {
                const { error } = await supabase.rpc('worktalk_mark_chat_read', {
                    p_instruction_id: instruction.id,
                    p_through_message_id: latest
                });
                if (!error) {
                    markedRead.current = latest;
                    notifyChatChanged();
                }
            } catch {
                // Retry on the next successful message refresh.
            } finally { readBusy.current = false; }
        })();
    }, [messages, instruction.id, inView, tabVisible]);

    useEffect(() => {
        if (closed) return;
        let active = true;
        let busy = false;
        setContact(null);
        setContactLoading(true);
        setCallbackReady(false);

        const validPhone = (value: unknown): string | null =>
            typeof value === 'string' && /^\+[1-9]\d{7,14}$/.test(value) ? value : null;

        const loadPhones = async () => {
            if (busy) return;
            busy = true;
            try {
                if (worker) {
                    // Authoritative sender lookup; a missing contact is not
                    // replaced with a number from another supervisor.
                    const result = await supabase.rpc('worktalk_instruction_supervisor_contact', {
                        p_instruction_id: instruction.id,
                        p_supervisor_id: instruction.supervisor_id
                    });
                    if (!active) return;
                    const data = result.data;
                    const matchingSender = !!data && typeof data === 'object' &&
                        data.instruction_id === instruction.id &&
                        data.supervisor_id === instruction.supervisor_id;
                    setContact({
                        context: contactContext,
                        phone: !result.error && matchingSender ? validPhone(data.phone) : null,
                        supervisorName: !result.error && matchingSender && typeof data.supervisor_name === 'string'
                            ? data.supervisor_name : null,
                        error: Boolean(result.error) || (!!data && !matchingSender)
                    });

                    const own = await supabase.from('worktalk_worker_contacts')
                        .select('phone').eq('worker_id', userId).maybeSingle();
                    if (active) setCallbackReady(!own.error && typeof own.data?.phone === 'string');
                } else {
                    // Existing worker callback authorization remains unchanged.
                    const result = await supabase.rpc('worktalk_instruction_worker_phone', {
                        p_instruction_id: instruction.id
                    });
                    if (active) setContact({
                        context: contactContext,
                        phone: !result.error ? validPhone(result.data) : null,
                        supervisorName: null,
                        error: Boolean(result.error)
                    });
                }
            } catch {
                if (active) {
                    setContact({ context: contactContext, phone: null, supervisorName: null, error: true });
                    setCallbackReady(false);
                }
            } finally {
                busy = false;
                if (active) setContactLoading(false);
            }
        };
        void loadPhones();
        const timer = window.setInterval(() => void loadPhones(), 5000);
        const onFocus = () => void loadPhones();
        window.addEventListener('focus', onFocus);
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener('focus', onFocus);
        };
    }, [instruction.id, instruction.supervisor_id, worker, userId, closed, refresh, contactContext]);

    const hasCallback = messages.some(message => message.kind === 'callback_request' && message.sender_id === instruction.worker_id);

    const send = async (callback = false) => {
        if (callback && (!worker || !callbackReady)) return;
        const body = callback ? 'callback_request' : draft.trim();
        if (!body || body.length > 1000 || sending || closed) return;
        setSending(true); setSendError(false);
        try {
            const { error } = await supabase.from('worktalk_instruction_messages').insert({
                instruction_id: instruction.id, sender_id: userId, body, kind: callback ? 'callback_request' : 'text'
            });
            if (error) throw error;
            if (!callback) setDraft('');
            notifyChatChanged();
            setRefresh(value=>value+1);
        } catch {
            setSendError(true);
        } finally { setSending(false); }
    };

    return <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-extrabold text-[#142B45]"><MessageCircle className="text-blue-600" size={22}/>{worker ? (ms ? 'Chat dengan penyelia' : 'Chat with supervisor') : (ms ? 'Chat dengan pekerja' : 'Chat with worker')}</h2>
            <button type="button" onClick={()=>setRefresh(v=>v+1)} aria-label={ms ? 'Muat semula mesej' : 'Refresh messages'} className="border border-slate-200 rounded-xl p-2.5 text-blue-700 hover:bg-blue-50"><RefreshCw size={18}/></button>
        </div>
        {worker && !closed && <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="mb-2 text-sm font-semibold text-[#142B45]">
                {supervisorName
                    ? (ms ? 'Penyelia: ' : 'Supervisor: ') + supervisorName
                    : (ms ? 'Penyelia bagi arahan ini' : 'Supervisor for this instruction')}
            </p>
            {!currentContact ? (
                <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 size={18} className="animate-spin"/>{ms ? 'Menyemak nombor penyelia…' : 'Checking supervisor’s number…'}</p>
            ) : phone ? (
                <a href={`tel:${phone}`} className="flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white py-3 px-4 font-bold"><Phone size={18} className="shrink-0"/><span className="min-w-0 text-center">{ms ? 'Telefon penyelia' : 'Call supervisor'} · <span className="break-all">{phone}</span></span></a>
            ) : (
                <p className="flex items-center gap-2 text-sm text-slate-600"><Phone size={18} className="shrink-0"/>{phoneError ? (ms ? 'Nombor telefon gagal dimuatkan.' : 'Unable to load phone number.') : (ms ? 'Penyelia bagi arahan ini tidak mempunyai nombor telefon yang tersedia. Gunakan chat.' : 'No phone number available for this instruction’s supervisor. Use chat instead.')}</p>
            )}
            <button type="button" disabled={sending || contactLoading || !callbackReady} onClick={()=>void send(true)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#142B45] hover:bg-slate-100 disabled:opacity-50">
                {ms ? 'Minta penyelia hubungi semula' : 'Request a callback'}
            </button>
            <p className="mt-2 text-xs text-slate-500">{contactLoading ? (ms ? 'Menyemak nombor anda…' : 'Checking your phone number…') : !callbackReady ? (ms ? 'Simpan nombor telefon anda dalam Tetapan sebelum meminta panggilan semula.' : 'Save your phone number in Settings before requesting a callback.') : (ms ? 'Permintaan ini akan berkongsi nombor telefon anda dengan penyelia bagi arahan ini.' : 'This request shares your saved number with the supervisor of this instruction.')}</p>
        </div>}
        {!worker && !closed && (hasCallback || phone) && <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 space-y-2">
            <p className="text-sm font-bold text-blue-900">{ms ? 'Pekerja meminta panggilan semula' : 'Worker requested a callback'}</p>
            {phone ? <a href={`tel:${phone}`} className="flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 px-4 text-white font-bold">
                <Phone size={18} className="shrink-0"/><span className="min-w-0 text-center">{ms ? 'Telefon pekerja' : 'Call worker'} · <span className="break-all">{phone}</span></span>
            </a> : <p className="text-sm text-slate-600">{phoneError ? (ms ? 'Nombor gagal dimuatkan. Cuba muat semula.' : 'Unable to load the number. Try refreshing.') : (ms ? 'Nombor belum dikongsi atau telah ditukar. Minta pekerja menyimpan nombor dan menghantar permintaan baharu.' : 'No number shared, or the number has changed. Ask the worker to save a number and request a callback again.')}</p>}
        </div>}
        <div ref={listRef} className="max-h-[380px] min-h-40 overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3" role="log" aria-label={ms ? 'Perbualan' : 'Conversation'}>
            {loading && <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={18} className="animate-spin"/>{ms ? 'Memuatkan mesej…' : 'Loading messages…'}</div>}
            {loadError && <p role="alert" className="text-red-700 text-sm">{ms ? 'Mesej gagal dimuatkan. Cuba muat semula.' : 'Could not load messages. Try refreshing.'}</p>}
            {!loading && !loadError && messages.length === 0 && <p className="text-center text-sm text-slate-500 py-8">{ms ? 'Belum ada mesej. Mulakan perbualan apabila perlu.' : 'No messages yet. Start a conversation when needed.'}</p>}
            {messages.length === 200 && <p className="text-center text-xs text-slate-500">{ms ? 'Memaparkan 200 mesej terkini.' : 'Showing the latest 200 messages.'}</p>}
            {messages.map(message => {
                const own = message.sender_id === userId;
                return <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${own ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-[#142B45]'}`}>
                        <p className="text-xs font-semibold opacity-80">{own ? (ms ? 'Anda' : 'You') : worker ? (ms ? 'Penyelia' : 'Supervisor') : (ms ? 'Pekerja' : 'Worker')}</p>
                        <p className="whitespace-pre-wrap break-words text-sm mt-1">{message.kind === 'callback_request' ? (ms ? 'Permintaan untuk dihubungi semula.' : 'Callback requested.') : message.body}</p>
                        <p className="text-[10px] opacity-80 text-right mt-1">{new Date(message.created_at).toLocaleString(ms ? 'ms-MY' : 'en-MY', { dateStyle: 'short', timeStyle: 'short' })}</p>
                    </div>
                </div>;
            })}
        </div>
        {closed ? <p className="text-sm text-green-700 font-semibold flex gap-2 items-center"><Lock size={17}/>{ms ? 'Arahan telah difahami. Perbualan ditutup.' : 'Instruction understood. Conversation closed.'}</p> :
            <form onSubmit={e=>{e.preventDefault();void send();}} className="space-y-2">
                <label htmlFor="chat-message" className="sr-only">{ms ? 'Mesej anda' : 'Your message'}</label>
                <div className="flex items-end gap-2">
                    <textarea id="chat-message" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={1000} rows={2} disabled={sending} placeholder={ms ? 'Tulis mesej…' : 'Write a message…'} className="flex-1 min-w-0 resize-y rounded-xl border border-slate-300 bg-white p-3 text-sm"/>
                    <button type="submit" disabled={sending || !draft.trim()} className="flex items-center justify-center rounded-xl bg-blue-600 text-white p-3 disabled:opacity-50" aria-label={ms ? 'Hantar mesej' : 'Send message'}>
                        {sending ? <Loader2 size={20} className="animate-spin"/> : <Send size={20}/>}
                    </button>
                </div>
                <div className="flex justify-between gap-2 text-xs text-slate-500"><span>{ms ? 'Mesej dihantar dalam bahasa yang ditaip (tiada terjemahan automatik).' : 'Messages are sent as typed (no automatic translation).'}</span><span className="shrink-0">{draft.length}/1000</span></div>
                {sendError && <p role="alert" className="text-red-700 text-sm">{ms ? 'Mesej gagal dihantar. Semak status arahan dan cuba lagi.' : 'Message failed to send. Check instruction status and try again.'}</p>}
            </form>}
    </section>;
}
