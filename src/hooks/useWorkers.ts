
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { WorkCategory } from '../services/workCategories';

export interface Worker {
    id: string;
    full_name: string;
    role: 'worker';
    work_category: WorkCategory;
    preferred_language: 'bn' | 'my' | 'ne' | 'id';
}

export function useWorkers(category: WorkCategory) {
    const [workers, setWorkers] = useState<Worker[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;

        const fetchWorkers = async () => {
            setLoading(true);
            setError('');

            try {
                const { data, error } = await supabase
                    .from('profiles')
                    .select(
                        'id, full_name, role, preferred_language, work_category'
                    )
                    .eq('role', 'worker')
                    .eq('worker_active', true)
                    .eq('work_category', category)
                    .order('full_name', { ascending: true });

                if (error) throw error;

                if (isMounted) {
                    setWorkers((data ?? []) as Worker[]);
                }
            } catch (err) {
                if (isMounted) {
                    setWorkers([]);
                    setError(
                        err instanceof Error
                            ? err.message
                            : 'Unable to load workers.'
                    );
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        void fetchWorkers();

        return () => {
            isMounted = false;
        };
    }, [category]);

    return {
        workers,
        loading,
        error
    };
}
