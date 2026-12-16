import { supabase } from '../lib/supabase';

export interface DirectContact {
    peer_id: string;
    peer_name: string | null;
    last_message: string | null;
    last_message_at: string | null;
    unread_count: number;
}

export interface DirectMessage {
    id: string;
    sender_id: string;
    body: string;
    created_at: string;
}

export async function getDirectContacts(): Promise<DirectContact[]> {
    const { data, error } = await supabase.rpc('worktalk_direct_contacts');
    if (error) throw error;
    return ((data ?? []) as DirectContact[]).map(contact => ({
        ...contact, unread_count: Number(contact.unread_count)
    }));
}

export async function getDirectMessages(peerId: string): Promise<DirectMessage[]> {
    const { data, error } = await supabase.rpc('worktalk_direct_messages_for', { p_peer_id: peerId });
    if (error) throw error;
    return ((data ?? []) as DirectMessage[]).reverse();
}

export async function sendDirectMessage(peerId: string, body: string): Promise<void> {
    const { error } = await supabase.rpc('worktalk_send_direct_message', {
        p_peer_id: peerId, p_body: body.trim()
    });
    if (error) throw error;
}

export async function markDirectRead(peerId: string, latestId: string): Promise<void> {
    const { error } = await supabase.rpc('worktalk_mark_direct_read', {
        p_peer_id: peerId, p_through_message_id: latestId
    });
    if (error) throw error;
}

export async function getDirectSupervisorPhone(peerId: string): Promise<string | null> {
    const { data, error } = await supabase.rpc('worktalk_direct_supervisor_phone', { p_supervisor_id: peerId });
    if (error) throw error;
    if (data === null) return null;
    if (typeof data !== 'string' || !/^\+[1-9]\d{7,14}$/.test(data)) throw new Error('Invalid phone');
    return data;
}
