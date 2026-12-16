
import { supabase } from '../lib/supabase';

export type InstructionStatus =
    | 'pending'
    | 'understood'
    | 'need_explanation';

export interface NewInstruction {
    supervisor_id: string;
    worker_id: string;
    category: 'elektrik' | 'pembinaan' | 'paip';
    original_text: string;
    standard_malay: string;
    translated_text: string;
    target_language: 'bn' | 'my' | 'ne' | 'id';

    detected_dialect: {
        word: string;
        standard: string;
    }[];

    nlp_analysis: {
        action: string;
        object: string;
        location: string;
        condition: string;
        sequence: string;
    };

    visual_steps: {
        step: number;
        title: string;
        desc: string;
        iconType: string;
    }[];

    ambiguity_alert: string | null;
}

export interface Instruction extends NewInstruction {
    id: string;
    status: InstructionStatus;
    explanation_requested: boolean;
    understood_at: string | null;
    created_at: string;
    updated_at: string;
}

// Send instruction to worker
export async function sendInstruction(
    instruction: NewInstruction
): Promise<Instruction> {

    const { data, error } = await supabase
        .from('instructions')
        .insert(instruction)
        .select()
        .single();

    if (error) throw error;

    return data as Instruction;
}

// Get instructions sent by supervisor
export async function getSupervisorInstructions(
    supervisorId: string
): Promise<Instruction[]> {

    const { data, error } = await supabase
        .from('instructions')
        .select('*')
        .eq('supervisor_id', supervisorId)
        .order('created_at', { ascending: false });

    if (error) throw error;

    return (data ?? []) as Instruction[];
}

// Get instructions received by worker
export async function getWorkerInstructions(
    workerId: string
): Promise<Instruction[]> {

    const { data, error } = await supabase
        .from('instructions')
        .select('*')
        .eq('worker_id', workerId)
        .order('created_at', { ascending: false });

    if (error) throw error;

    return (data ?? []) as Instruction[];
}

// Update worker understanding status
export async function updateInstructionStatus(
    instructionId: string,
    status: InstructionStatus
): Promise<Instruction> {

    const { data, error } = await supabase
        .from('instructions')
        .update({ status })
        .eq('id', instructionId)
        .neq('status', 'understood')
        .select()
        .single();

    if (error) throw error;

    return data as Instruction;
}

// Read current status while the detail screen is open.
export async function getInstructionById(id: string): Promise<Instruction | null> {
    const { data, error } = await supabase.from('instructions').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data ?? null) as Instruction | null;
}

// Permanently delete an instruction, authorized by ownership on the server.
export async function deleteInstruction(id: string): Promise<void> {
    const { data, error } = await supabase.rpc('worktalk_delete_instruction', { p_instruction_id: id });
    if (error) throw error;
    if (data !== true) throw new Error('Instruction was not deleted.');
}

export const deleteInstructionConfirmation = (ms: boolean) => ms
    ? 'Padam arahan ini secara kekal? Arahan dan semua mesej berkaitan akan dipadam untuk anda dan pekerja. Tindakan ini tidak boleh dibatalkan.'
    : 'Permanently delete this instruction? It and all related messages will be removed for both you and the worker. This cannot be undone.';
