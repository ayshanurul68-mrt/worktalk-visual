// Lightweight script transliteration, not a phonetic dictionary.
// The inherent vowel is retained when written without a vowel sign; actual
// pronunciation (including schwa deletion and Myanmar tones) can differ.
import type { TargetLanguage } from './translationService';

type Table = Record<string, string>;
function table(chars: string, values: string): Table {
    const keys = [...chars];
    const parts = values.split(' ');
    if (keys.length !== parts.length) throw new Error('Invalid transliteration map');
    return Object.fromEntries(keys.map((char, index) => [char, parts[index]]));
}

const bn = {
    consonants: table('কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহড়ঢ়য়ৎ', 'k kh g gh ng ch chh j jh ny ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m j r l sh ṣ s h ṛ ṛh y t'),
    vowels: table('অআইঈউঊঋএঐওঔ', 'o a i ī u ū ri e oi o ou'),
    signs: table('ািীুূৃেৈোৌ', 'a i ī u ū ri e oi o ou'),
    marks: {'ং':'ng', 'ঃ':'h', 'ঁ':'̃', '।':'.', '॥':'.', '়':''} as Table,
    inherent: 'o', virama: '্', digitStart: 0x09E6, script: /\p{Script=Bengali}/u
};
const ne = {
    consonants: table('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहक़ख़ग़ज़ड़ढ़फ़य़', 'k kh g gh ng ch chh j jh ny ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r l w sh ṣ s h q kh gh z ṛ ṛh f y'),
    vowels: table('अआइईउऊऋॠऌएऐओऔ', 'a ā i ī u ū ri rī li e ai o au'),
    signs: table('ािीुूृॄॢेैोौ', 'ā i ī u ū ri rī li e ai o au'),
    marks: {'ं':'ṃ','ः':'h','ँ':'̃','।':'.','॥':'.','ऽ':"'",'़':''} as Table,
    inherent: 'a', virama: '्', digitStart: 0x0966, script: /\p{Script=Devanagari}/u
};

function indic(text: string, alphabet: typeof bn): string | null {
    const chars = [...text.normalize('NFC').replace(/\u200c|\u200d/g, '')];
    let result = '';
    for (let i = 0; i < chars.length; i++) {
        let c = chars[i];
        // NFC may decompose letters with nukta; handle common composed pairs.
        if (chars[i + 1] === '়' || chars[i + 1] === '़') {
            const composed: Table = {'ড়':'ড়','ঢ়':'ঢ়','য়':'য়','क़':'क़','ख़':'ख़','ग़':'ग़','ज़':'ज़','ड़':'ड़','ढ़':'ढ़','फ़':'फ़','य़':'य़'};
            const replacement = composed[c + chars[i + 1]];
            if (replacement) { c = replacement; i++; }
        }
        const consonant = alphabet.consonants[c];
        if (consonant !== undefined) {
            const next = chars[i + 1];
            result += consonant;
            if (c === 'ৎ') continue;
            if (next === alphabet.virama) i++;
            else if (next && alphabet.signs[next] !== undefined) result += alphabet.signs[chars[++i]];
            else result += alphabet.inherent;
        } else if (alphabet.vowels[c] !== undefined) result += alphabet.vowels[c];
        else if (alphabet.marks[c] !== undefined) result += alphabet.marks[c];
        else if (alphabet.signs[c] !== undefined) result += alphabet.signs[c];
        else if (c === alphabet.virama) continue;
        else if (c.codePointAt(0)! >= alphabet.digitStart && c.codePointAt(0)! <= alphabet.digitStart + 9) result += String(c.codePointAt(0)! - alphabet.digitStart);
        else if (alphabet.script.test(c)) return null; // Do not silently invent or omit unsupported letters.
        else result += c;
    }
    return result;
}

const myConsonants = table('ကခဂဃငစဆဇဈညဉဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠအ', 'k kh g gh ng s hs z zh ny ny ṭ ṭh ḍ ḍh ṇ t ht d dh n p hp b bh m y r l w th h ḷ a');
const myIndependent: Table = {'ဣ':'i','ဤ':'i','ဥ':'u','ဦ':'u','ဧ':'e','ဩ':'aw','ဪ':'aw','၍':'ywe','၏':'i','၌':'hnaik','၎':'la-gaung'};
const myVowels: Table = {'ါ':'a','ာ':'a','ိ':'i','ီ':'i','ု':'u','ူ':'u','ေ':'e','ဲ':'e','ံ':'an','ို':'o','ော':'aw','ေါ':'aw'};
const myMedials: Table = {'ျ':'y','ြ':'y','ွ':'w','ှ':'h'};
function myanmar(text: string): string | null {
    const chars = [...text.normalize('NFC').replace(/\u200c|\u200d/g, '')];
    let result = '';
    for (let i = 0; i < chars.length; i++) {
        const char = chars[i];
        if (myConsonants[char] !== undefined) {
            // Kinzi and explicit final consonants do not receive an inherent vowel.
            if (chars[i+1] === '်' && chars[i+2] === '္') {
                result += myConsonants[char]; i += 2; continue;
            }
            if (chars[i+1] === '်' || chars[i+1] === '္') {
                result += myConsonants[char]; i++; continue;
            }
            let medial = '', vowel = '', tone = '';
            let j = i + 1;
            while (j < chars.length) {
                const c = chars[j];
                const pair = c + (chars[j+1] ?? '');
                if (myMedials[c] !== undefined) medial += myMedials[c];
                else if (myVowels[pair] !== undefined) { vowel += myVowels[pair]; j++; }
                else if (myVowels[c] !== undefined) vowel += myVowels[c];
                else if (c === '့') tone = "'";
                else if (c === 'း') tone = ':';
                else break;
                j++;
            }
            const base = char === 'အ' && vowel ? '' : myConsonants[char];
            result += base + medial + (vowel || (char === 'အ' ? '' : 'a')) + tone;
            i = j - 1;
        } else if (myIndependent[char] !== undefined) result += myIndependent[char];
        else if (char === '၊') result += ',';
        else if (char === '။') result += '.';
        else if (char >= '၀' && char <= '၉') result += String(char.codePointAt(0)! - 0x1040);
        else if (/\p{Script=Myanmar}/u.test(char)) return null;
        else result += char;
    }
    return result;
}

export function romanizeText(text: string, language: TargetLanguage): string | null {
    if (!text.trim()) return null;
    if (language === 'id') return text; // Indonesian already uses Latin script.
    const expected = language === 'my' ? /\p{Script=Myanmar}/u : language === 'bn' ? bn.script : ne.script;
    if (!expected.test(text)) return null;
    const result = language === 'my' ? myanmar(text) : indic(text, language === 'bn' ? bn : ne);
    return result?.trim() || null;
}
