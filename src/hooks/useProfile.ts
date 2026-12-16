
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { WorkCategory } from '../services/workCategories';

export interface Profile {
    id: string;
    full_name: string;
    role: 'supervisor' | 'worker' | null;
    work_category: WorkCategory | null;
    worker_active: boolean;
    preferred_language: 'bn' | 'my' | 'ne' | 'id';
    created_at: string;
    updated_at: string;
}

export function useProfile() {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;

        const fetchProfile = async () => {
            setLoading(true);
            setError('');

            try {
                const {
                    data: { user },
                    error: userError
                } = await supabase.auth.getUser();

                if (userError) throw userError;

                if (!user) {
                    throw new Error('No authenticated user found.');
                }

                const { data, error: profileError } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();

                if (profileError) throw profileError;

                if (isMounted) {
                    setProfile(data as Profile);
                }

            } catch (err) {
                if (isMounted) {
                    setProfile(null);
                    setError(
                        err instanceof Error
                            ? err.message
                            : 'Unable to load user profile.'
                    );
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        void fetchProfile();

        return () => {
            isMounted = false;
        };
    }, []);

    return {
        profile,
        setProfile,
        loading,
        error,
        isSupervisor: profile?.role === 'supervisor',
        isWorker: profile?.role === 'worker'
    };
}
