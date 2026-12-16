export const WORK_CATEGORIES = [
    { id: 'elektrik', ms: 'Elektrik', en: 'Electrical' },
    { id: 'pembinaan', ms: 'Pembinaan', en: 'Construction' },
    { id: 'paip', ms: 'Paip', en: 'Plumbing' },
] as const;

export type WorkCategory = typeof WORK_CATEGORIES[number]['id'];

export function categoryName(category: WorkCategory | null | undefined, language: 'ms' | 'en'): string {
    return WORK_CATEGORIES.find(item => item.id === category)?.[language]
        ?? (language === 'ms' ? 'Belum dipilih' : 'Not selected');
}
