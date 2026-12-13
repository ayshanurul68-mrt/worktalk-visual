
export interface VisualMatch {
    dictionaryId: string;
    matchedKeyword: string;
}

interface VisualKeyword {
    dictionaryId: string;
    keywords: string[];
}

const VISUAL_KEYWORDS: VisualKeyword[] = [
    // Electrical
    {
        dictionaryId: 'd-el-1',
        keywords: ['wayar', 'kabel', 'wire']
    },
    {
        dictionaryId: 'd-el-2',
        keywords: ['suis', 'switch', 'sakelar']
    },
    {
        dictionaryId: 'd-el-3',
        keywords: ['soket', 'socket', 'plug point', 'stopkontak']
    },
    {
        dictionaryId: 'd-el-4',
        keywords: ['mentol', 'lampu', 'bulb']
    },
    {
        dictionaryId: 'd-el-5',
        keywords: ['db box', 'box db', 'kotak agihan', 'distribution board']
    },

    // Construction
    {
        dictionaryId: 'd-pm-1',
        keywords: ['simen', 'cement', 'semen']
    },
    {
        dictionaryId: 'd-pm-2',
        keywords: ['batu bata', 'bata merah', 'bata', 'brick']
    },
    {
        dictionaryId: 'd-pm-3',
        keywords: ['pasir', 'sand']
    },
    {
        dictionaryId: 'd-pm-4',
        keywords: ['konkrit', 'concrete', 'beton']
    },
    {
        dictionaryId: 'd-pm-5',
        keywords: ['acuan', 'formwork', 'bekisting']
    },

    // Plumbing
    {
        dictionaryId: 'd-pp-1',
        keywords: ['paip air', 'salur air', 'paip', 'pipa', 'water pipe']
    },
    {
        dictionaryId: 'd-pp-2',
        keywords: ['injap', 'valve', 'stopcock']
    },
    {
        dictionaryId: 'd-pp-3',
        keywords: ['pili air', 'pili', 'faucet', 'tap', 'kran air']
    },
    {
        dictionaryId: 'd-pp-4',
        keywords: ['ulir paip', 'benang paip', 'pipe thread', 'drat pipa']
    },
    {
        dictionaryId: 'd-pp-5',
        keywords: ['siku paip', 'pipe elbow', 'elbow', 'siku pipa']
    }
];

function escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function detectVisualItems(text: string): VisualMatch[] {
    const normalizedText = text.toLowerCase().trim();
    const matches: VisualMatch[] = [];

    if (!normalizedText) {
        return matches;
    }

    for (const item of VISUAL_KEYWORDS) {
        const sortedKeywords = [...item.keywords].sort(
            (a, b) => b.length - a.length
        );

        for (const keyword of sortedKeywords) {
            const pattern = new RegExp(
                `\\b${escapeRegex(keyword)}\\b`,
                'i'
            );

            if (pattern.test(normalizedText)) {
                matches.push({
                    dictionaryId: item.dictionaryId,
                    matchedKeyword: keyword
                });

                break;
            }
        }
    }

    return matches;
}
