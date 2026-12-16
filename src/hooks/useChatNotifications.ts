import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getDirectContacts } from '../services/directChatService';
import type { DirectContact } from '../services/directChatService';

export interface UnreadThread {
    instruction_id: string;
    unread_count: number;
    callback_count: number;
}

export function notifyChatChanged() {
    window.dispatchEvent(new Event('worktalk-chat-changed'));
}

export function useChatNotifications(userId: string) {
    const [unread, setUnread] = useState<Record<string, UnreadThread>>({});
    const [error, setError] = useState(false);
    const [contacts, setContacts] = useState<DirectContact[]>([]);
    const [contactsLoading, setContactsLoading] = useState(true);
    const [contactsError, setContactsError] = useState(false);

    useEffect(() => {
        let active = true;
        let busy = false;
        const load = async () => {
            if (!active || busy || document.visibilityState === 'hidden') return;
            busy = true;
            try {
                const [instructionResult, directResult] = await Promise.allSettled([
                    supabase.rpc('worktalk_unread_messages'),
                    getDirectContacts()
                ]);
                if (active) {
                    if (directResult.status === 'fulfilled') {
                        setContacts(directResult.value);
                        setContactsError(false);
                    } else {
                        setContacts([]);
                        setContactsError(true);
                    }
                    setContactsLoading(false);
                }
                if (instructionResult.status === 'rejected') throw instructionResult.reason;
                const { data, error: dbError } = instructionResult.value;
                if (dbError) throw dbError;
                if (active) {
                    const entries = (data ?? []) as UnreadThread[];
                    setUnread(Object.fromEntries(entries.map(entry => [entry.instruction_id, {
                        ...entry,
                        unread_count: Number(entry.unread_count),
                        callback_count: Number(entry.callback_count)
                    }])));
                    setError(false);
                }
            } catch {
                if (active) setError(true);
            } finally { busy = false; }
        };
        const refresh = () => void load();
        refresh();
        const timer = window.setInterval(refresh, 5000);
        window.addEventListener('worktalk-chat-changed', refresh);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener('worktalk-chat-changed', refresh);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [userId]);

    const total = Object.values(unread).reduce((sum, thread) => sum + thread.unread_count, 0)
        + contacts.reduce((sum, contact) => sum + contact.unread_count, 0);
    const callbacks = Object.values(unread).reduce((sum, thread) => sum + thread.callback_count, 0);
    return { unread, total, callbacks, error: error || contactsError, contacts, contactsLoading, contactsError };
}
