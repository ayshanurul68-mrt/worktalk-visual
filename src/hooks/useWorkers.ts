
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface Worker {
    id: string;
    full_name: string;
    role: 'worker';
    preferred_language: 'bn' | 'my' | 'ne' | 'id';
}

export function useWorkers() {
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
                        'id, full_name, role, preferred_language'
                    )
                    .eq('role', 'worker')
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
    }, []);

    return {
        workers,
        loading,
        error
    };
}
