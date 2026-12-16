import { useEffect, useRef, useState } from 'react';
import { Loader2, MessageCircle, Phone, Send } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { notifyChatChanged } from '../hooks/useChatNotifications';
import { getDirectMessages, getDirectSupervisorPhone, markDirectRead, sendDirectMessage } from '../services/directChatService';
import type { DirectContact, DirectMessage } from '../services/directChatService';

export default function DirectConversation({ contact, userId, worker }: {
    contact: DirectContact;
    userId: string;
    worker: boolean;
}) {
    const { language } = useLanguage();
    const ms = language === 'ms';
    const [messages, setMessages] = useState<DirectMessage[]>([]);
    const [draft, setDraft] = useState('');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState(false);
    const [calling, setCalling] = useState(false);
    const [callMessage, setCallMessage] = useState<'missing' | 'failed' | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [visible, setVisible] = useState(false);
    const [tabVisible, setTabVisible] = useState(document.visibilityState === 'visible');
    const listRef = useRef<HTMLDivElement>(null);
    const latestSeen = useRef('');
    const readBusy = useRef(false);
    const markedRead = useRef('');
    const mounted = useRef(false);
    const peerId = contact.peer_id;

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        let active = true;
        let busy = false;
        const load = async () => {
            if (!active || busy || document.visibilityState === 'hidden') return;
            busy = true;
            try {
                const data = await getDirectMessages(peerId);
                if (active) {
                    setMessages(data);
                    setLoadError(false);
                }
            } catch {
                if (active) setLoadError(true);
            } finally {
                busy = false;
                if (active) setLoading(false);
            }
        };
        const run = () => void load();
        run();
        const timer = window.setInterval(run, 4000);
        document.addEventListener('visibilitychange', run);
        return () => {
            active = false;
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', run);
        };
    }, [peerId, refresh]);

    useEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)), { threshold: 0.25 });
        observer.observe(list);
        const onVisibility = () => setTabVisible(document.visibilityState === 'visible');
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            observer.disconnect();
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    useEffect(() => {
        const latest = messages.at(-1)?.id ?? '';
        if (latest !== latestSeen.current) {
            latestSeen.current = latest;
            if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
        }
        if (!latest || !visible || !tabVisible || markedRead.current === latest || readBusy.current) return;
        readBusy.current = true;
        void markDirectRead(peerId, latest).then(() => {
            markedRead.current = latest;
            notifyChatChanged();
        }).catch(() => {
            // A failed acknowledgement is retried on the next message refresh.
        }).finally(() => { readBusy.current = false; });
    }, [messages, peerId, visible, tabVisible]);

    const handleSend = async () => {
        const body = draft.trim();
        if (!body || sending) return;
        setSending(true);
        setSendError(false);
        try {
            await sendDirectMessage(peerId, body);
            if (mounted.current) {
                setDraft('');
                setRefresh(n => n + 1);
            }
            notifyChatChanged();
        } catch {
            if (mounted.current) setSendError(true);
        } finally {
            if (mounted.current) setSending(false);
        }
    };

    const handleCall = async () => {
        if (!worker || calling) return;
        setCalling(true);
        setCallMessage(null);
        try {
            // Always read the current phone of the selected person, never a cached phone.
            const phone = await getDirectSupervisorPhone(peerId);
            if (!mounted.current) return;
            if (!phone) {
                setCallMessage('missing');
                return;
            }
            window.location.href = 'tel:' + phone;
        } catch {
            if (mounted.current) setCallMessage('failed');
        } finally {
            if (mounted.current) setCalling(false);
        }
    };

    return <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <header className="flex items-center gap-3 bg-[#142B45] px-4 py-4 text-white">
            <div className="flex shrink-0 items-center justify-center w-10 h-10 rounded-full bg-white/15"><MessageCircle size={21}/></div>
            <div className="flex-1 min-w-0">
                <h2 className="font-bold truncate">{contact.peer_name || (worker ? (ms ? 'Penyelia' : 'Supervisor') : (ms ? 'Pekerja' : 'Worker'))}</h2>
                <p className="text-xs text-slate-300">{worker ? (ms ? 'Penyelia' : 'Supervisor') : (ms ? 'Pekerja' : 'Worker')}</p>
            </div>
            {worker && <button type="button" title={ms ? 'Telefon penyelia' : 'Call supervisor'} aria-label={ms ? 'Telefon penyelia' : 'Call supervisor'} disabled={calling} onClick={() => void handleCall()}
                className="shrink-0 flex items-center justify-center p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50">
                {calling ? <Loader2 size={21} className="animate-spin"/> : <Phone size={21}/>}
            </button>}
        </header>
        {callMessage && <div role="status" className="m-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
            {callMessage === 'missing'
                ? (ms ? 'Penyelia ini belum mendaftarkan nombor telefon.' : 'This supervisor has not registered a phone number.')
                : (ms ? 'Nombor telefon tidak dapat disemak. Cuba lagi.' : 'Unable to check the phone number. Try again.')}
            <button type="button" className="block text-xs mt-2 font-bold underline" onClick={() => setCallMessage(null)}>{ms ? 'Tutup' : 'Dismiss'}</button>
        </div>}
        <div ref={listRef} className="h-[min(50vh,25rem)] overflow-y-auto bg-[#F1F5F9] p-4 space-y-3">
            {loading && <p className="flex justify-center items-center gap-2 text-sm text-slate-500"><Loader2 size={18} className="animate-spin"/>{ms ? 'Memuatkan mesej…' : 'Loading messages…'}</p>}
            {loadError && <p role="alert" className="text-red-700 text-sm">{ms ? 'Gagal memuatkan mesej. Cuba lagi.' : 'Could not load messages. Try again.'} <button type="button" className="font-bold underline" onClick={() => setRefresh(n => n + 1)}>{ms ? 'Muat semula' : 'Refresh'}</button></p>}
            {!loading && !loadError && !messages.length && <div className="text-center pt-10 text-sm text-slate-500"><MessageCircle size={32} className="mx-auto mb-2"/>{ms ? 'Mulakan perbualan dengan menghantar mesej.' : 'Send a message to start the conversation.'}</div>}
            {messages.map(message => {
                const own = message.sender_id === userId;
                return <div key={message.id} className={'flex '+(own ? 'justify-end' : 'justify-start')}>
                    <div className={'max-w-[85%] px-4 py-2.5 rounded-2xl text-sm shadow-sm '+(own ? 'rounded-br-sm bg-[#142B45] text-white' : 'rounded-bl-sm bg-white text-[#142B45] border border-slate-200')}>
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        <p className={'text-[10px] text-right mt-1 '+(own ? 'text-slate-300' : 'text-slate-500')}>{new Date(message.created_at).toLocaleString(ms ? 'ms-MY' : 'en-MY', { dateStyle: 'short', timeStyle: 'short' })}</p>
                    </div>
                </div>;
            })}
        </div>
        <form onSubmit={event => { event.preventDefault(); void handleSend(); }} className="p-3 border-t border-slate-200 space-y-2">
            <div className="flex items-end gap-2">
                <textarea value={draft} onChange={event => setDraft(event.target.value)} disabled={sending} maxLength={1000} rows={2}
                    aria-label={ms ? 'Mesej' : 'Message'} placeholder={ms ? 'Tulis mesej…' : 'Write a message…'} className="min-w-0 flex-1 rounded-xl border border-slate-300 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"/>
                <button type="submit" disabled={sending || !draft.trim()} aria-label={ms ? 'Hantar mesej' : 'Send message'} className="rounded-xl bg-blue-600 p-3.5 text-white hover:bg-blue-700 disabled:opacity-50">
                    {sending ? <Loader2 size={21} className="animate-spin"/> : <Send size={21}/>}
                </button>
            </div>
            <p className="flex justify-between gap-2 text-xs text-slate-500"><span>{ms ? 'Mesej dihantar tanpa terjemahan automatik.' : 'Messages are sent without automatic translation.'}</span><span>{draft.length}/1000</span></p>
            {sendError && <p role="alert" className="text-sm text-red-700">{ms ? 'Mesej tidak dapat dihantar. Cuba lagi.' : 'Could not send message. Try again.'}</p>}
        </form>
    </section>;
}
