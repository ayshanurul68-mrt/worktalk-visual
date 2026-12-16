
export type TargetLanguage = 'bn' | 'my' | 'ne' | 'id';

const API_URL = 'https://api.mymemory.translated.net/get';

export const languageNames: Record<TargetLanguage, string> = {
    bn: 'Bengali',
    my: 'Myanmar',
    ne: 'Nepali',
    id: 'Indonesian'
};

async function translateBetween(
    text: string,
    sourceLanguage: TargetLanguage | 'ms' | 'en',
    targetLanguage: TargetLanguage | 'ms' | 'en'
): Promise<string> {

    const cleanText = text.trim();

    if (!cleanText) {
        throw new Error('EMPTY_TEXT');
    }

    if (new TextEncoder().encode(cleanText).length > 500) {
        throw new Error('TEXT_TOO_LONG');
    }

    const params = new URLSearchParams({
        q: cleanText,
        langpair: `${sourceLanguage}|${targetLanguage}`
    });

    const response = await fetch(
        `${API_URL}?${params.toString()}`,
        {
            signal: AbortSignal.timeout(15000)
        }
    );

    if (!response.ok) {
        throw new Error('TRANSLATION_REQUEST_FAILED');
    }

    const data = await response.json();

    if (Number(data.responseStatus) !== 200) {
        throw new Error('TRANSLATION_FAILED');
    }

    const translatedText =
        data.responseData?.translatedText;

    if (
        typeof translatedText !== 'string' ||
        !translatedText.trim()
    ) {
        throw new Error('TRANSLATION_UNAVAILABLE');
    }

    return translatedText.trim();
}

export async function translateText(text: string, targetLanguage: TargetLanguage): Promise<string> {
    return translateBetween(text, 'ms', targetLanguage);
}

// MyMemory accepts 500 UTF-8 bytes per request. Split only at whitespace;
// fail rather than silently chop a word or show a fabricated translation.
export async function backTranslateText(text: string, source: TargetLanguage, target: 'ms' | 'en'): Promise<string> {
    const words = text.trim().split(/\s+/);
    const encoder = new TextEncoder();
    const chunks: string[] = [];
    let current = '';
    for (const word of words) {
        const combined = current ? current + ' ' + word : word;
        if (encoder.encode(word).length > 500) throw new Error('TEXT_TOO_LONG');
        if (encoder.encode(combined).length > 500) {
            chunks.push(current);
            current = word;
        } else current = combined;
    }
    if (current) chunks.push(current);
    if (!chunks.length) throw new Error('EMPTY_TEXT');
    const translated: string[] = [];
    for (const chunk of chunks) translated.push(await translateBetween(chunk, source, target));
    return translated.join(' ');
}
