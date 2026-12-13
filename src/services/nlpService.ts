
export interface DetectedDialect {
    word: string;
    standard: string;
}

export interface NLPResult {
    originalText: string;
    tokens: string[];
    detectedDialect: DetectedDialect[];
    standardMalay: string;
    hasNegation: boolean;
    ambiguityAlerts: string[];
    requiresReview: boolean;
}

const DIALECT_DICTIONARY: Record<string, string> = {
    'hang': 'awak',
    'hampa': 'kamu semua',
    'depa': 'mereka',
    'pi': 'pergi',
    'mai': 'datang',
    'sat': 'sebentar',
    'satgi': 'sebentar lagi',
    'awat': 'kenapa',
    'pasai': 'sebab',
    'habaq': 'beritahu',
    'tukaq': 'tukar',
    'ayaq': 'air',
    'ketaq': 'ketar',
    'pikiaq': 'fikir',
    'ambik': 'ambil',
    'bukak': 'buka',
    'tengok': 'lihat',
    'bubuh': 'letak',
    'ketatkan': 'ketatkan',
    'tu': 'itu',
    'ni': 'ini',
    'tak': 'tidak',
    'tok sah': 'tidak perlu',
    'tak payah': 'tidak perlu',
    'la ni': 'sekarang',
    'lagu ni': 'begini',
    'lagu tu': 'begitu'
};

// 1. Tokenization
export function tokenize(text: string): string[] {
    return text
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu) ?? [];
}

// 2. Dialect Detection and Normalization
export function normalizeDialect(text: string): {
    standardMalay: string;
    detectedDialect: DetectedDialect[];
} {
    const detectedDialect: DetectedDialect[] = [];

    const dialectWords = Object.keys(DIALECT_DICTIONARY)
        .sort((a, b) => b.length - a.length);

    const pattern = new RegExp(
        `\\b(${dialectWords.join('|')})\\b`,
        'gi'
    );

    const standardMalay = text.replace(
        pattern,
        (matchedWord) => {
            const word = matchedWord.toLowerCase();
            const standard = DIALECT_DICTIONARY[word];

            if (word !== standard) {
                detectedDialect.push({
                    word: matchedWord,
                    standard
                });
            }

            return standard;
        }
    );

    return {
        standardMalay,
        detectedDialect
    };
}

// 3. Negation Detection
export function detectNegation(text: string): boolean {
    const pattern =
        /\b(jangan|tidak|tak|usah|bukan|dilarang|tok sah|tak payah|belum)\b/i;

    return pattern.test(text);
}

// 4. Ambiguity Detection
export function detectAmbiguity(text: string): string[] {
    const alerts: string[] = [];

    if (/\b(benda itu|benda ni|benda tu|barang tu)\b/i.test(text)) {
        alerts.push(
            'The referenced object may be unclear.'
        );
    }

    if (/\b(sana|situ|sini|sebelah sana)\b/i.test(text)) {
        alerts.push(
            'The exact location may need clarification.'
        );
    }

    if (/\b(sikit|sedikit|banyak|agak-agak)\b/i.test(text)) {
        alerts.push(
            'The quantity or measurement may be unclear.'
        );
    }

    if (/\b(dok|duk|kena|boleh)\b/i.test(text)) {
        alerts.push(
            'A context-dependent expression requires review.'
        );
    }

    if (tokenize(text).length < 3) {
        alerts.push(
            'The instruction may be too short or incomplete.'
        );
    }

    return alerts;
}

// 5. Main NLP Engine
export function analyzeInstruction(text: string): NLPResult {
    const originalText = text.trim();

    const tokens = tokenize(originalText);

    const {
        standardMalay,
        detectedDialect
    } = normalizeDialect(originalText);

    const hasNegation = detectNegation(originalText)
        || detectNegation(standardMalay);

    const ambiguityAlerts = detectAmbiguity(standardMalay);

    return {
        originalText,
        tokens,
        detectedDialect,
        standardMalay,
        hasNegation,
        ambiguityAlerts,
        requiresReview: true
    };
}
