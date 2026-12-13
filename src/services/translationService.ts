
export type TargetLanguage = 'bn' | 'my' | 'ne' | 'id';

const API_URL = 'https://api.mymemory.translated.net/get';

export const languageNames: Record<TargetLanguage, string> = {
    bn: 'Bengali',
    my: 'Myanmar',
    ne: 'Nepali',
    id: 'Indonesian'
};

export async function translateText(
    text: string,
    targetLanguage: TargetLanguage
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
        langpair: `ms|${targetLanguage}`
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
