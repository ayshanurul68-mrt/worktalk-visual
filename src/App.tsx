import { useEffect, useState } from 'react';
import { useLanguage } from './i18n/LanguageContext';
import LanguageSwitcher from './components/LanguageSwitcher';
import { detectVisualItems } from './services/visualService';
import { translateText } from './services/translationService';
import { analyzeInstruction } from './services/nlpService';
import type { NLPResult } from './services/nlpService';
import { useProfile } from './hooks/useProfile';
import type { Profile } from './hooks/useProfile';
import { supabase } from './lib/supabase';
import WorkerInbox from './components/WorkerInbox';
import SupervisorHistory from './components/SupervisorHistory';
import type { Instruction } from './services/instructionService';
import { sendInstruction, updateInstructionStatus } from './services/instructionService';
import {
  Languages,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Zap,
  Building2,
  Wrench,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  MessageSquareCode,
  ListOrdered,
  Home,
} from 'lucide-react';
import UserProfile from './components/UserProfile';
import WorkerSelection from './components/WorkerSelection';
import type { Worker } from './hooks/useWorkers';

// --- COLOR SYSTEM CONSTANTS ---
// Deep Navy: #142B45 | Royal Blue: #2563EB | Teal: #0F9D94
// Off-White Canvas: #F7F9FC | Dark Charcoal Text: #263445 | Muted Grey: #8491A3

// LANGUAGES CONFIGURATION
type WorkerLanguage = "bn" | "my" | "ne" | "id";

interface BrowserRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  start(): void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition;
  webkitSpeechRecognition?: new () => BrowserRecognition;
};

const LANGUAGES: { id: WorkerLanguage; name: string; flag: string; native: string; speechCode: string }[] = [
  { id: 'bn', name: 'Bengali (বাংলা)', flag: '🇧🇩', native: 'বাংলা', speechCode: 'bn-BD' },
  { id: 'my', name: 'Myanmar (မြန်မာ)', flag: '🇲🇲', native: 'မြန်မာဘာသာ', speechCode: 'my-MM' },
  { id: 'ne', name: 'Nepali (नेपाली)', flag: '🇳🇵', native: 'नेपाली', speechCode: 'ne-NP' },
  { id: 'id', name: 'Bahasa Indonesia', flag: '🇮🇩', native: 'Bahasa Indonesia', speechCode: 'id-ID' }
];

// WORK CATEGORIES CONFIGURATION
const CATEGORIES = [
  {
    id: 'elektrik',
    name: { ms: 'Elektrik', bn: 'ইলেকট্রিক', my: 'လျှပ်စစ်', ne: 'इलेक्ट्रिक', id: 'Elektrik', en: 'Electrical' },
    icon: Zap,
    badgeBg: 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800',
    iconBg: 'bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-amber-500/20',
    desc: 'Pemasangan litar, DB Box, soket, suis & pendawaian.',
    terms: ['Wayar', 'Suis', 'Soket', 'Mentol', 'DB Box', 'Litar', 'Pendawaian', 'Sambungan']
  },
  {
    id: 'pembinaan',
    name: { ms: 'Pembinaan', bn: 'নির্মাণ', my: 'ဆောက်လုပ်ရေး', ne: 'निर्माण', id: 'Konstruksi', en: 'Construction' },
    icon: Building2,
    badgeBg: 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800',
    iconBg: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-blue-500/20',
    desc: 'Ikatan batu bata, simen, bancuhan konkrit & aras.',
    terms: ['Simen', 'Batu Bata', 'Pasir', 'Konkrit', 'Acuan', 'Aras', 'Penjajaran', 'Kemasan']
  },
  {
    id: 'paip',
    name: { ms: 'Paip', bn: 'প্লাম্বিং', my: 'ပိုက်ပြင်ခြင်း', ne: 'प्लम्बिंग', id: 'Perpipaan', en: 'Plumbing' },
    icon: Wrench,
    badgeBg: 'bg-teal-50 dark:bg-teal-950/30 text-teal-700 dark:text-teal-400 border-teal-200 dark:border-teal-800',
    iconBg: 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-teal-500/20',
    desc: 'Pemasangan paip air, injap, pili, ulir & kebocoran.',
    terms: ['Paip Air', 'Injap', 'Pili Air', 'Penyambung', 'Siku Paip', 'Ulir Paip', 'Kebocoran']
  }
];

// PRESET REALISTIC KEDAH DIALECT INSTRUCTIONS FOR CONTRACTORS
const PRESET_INSTRUCTIONS = [
  {
    id: 'inst-1',
    category: 'elektrik',
    original: "Wayar tu jangan sambung lagi, tunggu sat. Aku nak tengok dulu.",
    detectedDialect: [{ word: 'sat', standard: 'sebentar' }],
    standardMalay: "Jangan sambungkan wayar tersebut dahulu. Tunggu sebentar sehingga penyelia selesai membuat pemeriksaan.",
    translations: {
      bn: "এখন তারটি সংযুক্ত করবেন না, কিছুক্ষণ অপেক্ষা করুন। সুপারভাইজার প্রথমে পরীক্ষা করবেন।",
      my: "ဝါယာကြိုးကို မဆက်ပါနှင့်ဦး၊ ခဏစောင့်ပါ။ ကြီးကြပ်သူက ပထမဦးစွာ စစ်ဆေးပါမည်။",
      ne: "अहिले तार नजोड्नुहोस्, एकछिन पर्खनुहोस्। पर्यवेक्षकले पहिले जाँच गर्नेछन्।",
      id: "Jangan sambungkan kabel itu dulu, tunggu sebentar. Supervisor akan memeriksa dulu.",
      en: "Do not connect that wire yet, wait a moment. The supervisor needs to inspect it first."
    },
    nlp: {
      action: "Tangguhkan Pemasangan / Tunggu Pemeriksaan",
      object: "Wayar / Kabel Elektrik",
      location: "Litar Elektrik Utama",
      condition: "Menunggu Pengesahan & Pemeriksaan Penyelia",
      sequence: "1. Berhenti Menyambung → 2. Tunggu Pemeriksaan Penyelia"
    },
    ambiguityAlert: "Dialek 'sat' bermaksud sebentar. Pengesahan keselamatan voltan diperlukan.",
    steps: [
      { step: 1, title: "Hentikan Sambungan Wayar", desc: "Jangan pasang wayar pada litar elektrik lagi buat masa ini.", iconType: 'wire' },
      { step: 2, title: "Tunggu Semakan Penyelia", desc: "Tunggu penyelia membuat pemeriksaan multimeter sebelum meneruskan.", iconType: 'inspect' }
    ]
  },
  {
    id: 'inst-2',
    category: 'elektrik',
    original: "Hang check balik wayar yang depa tarik tadi, takut ada yang tertukar.",
    detectedDialect: [{ word: 'Hang', standard: 'Kamu' }, { word: 'depa', standard: 'mereka' }],
    standardMalay: "Sila periksa semula pendawaian wayar yang telah dipasang oleh kumpulan pekerja tadi untuk memastikan tiada kesilapan litar.",
    translations: {
      bn: "অন্য শ্রমিকদের দ্বারা টানা তারের ওয়ারিং আবার পরীক্ষা করুন, যাতে কোনও ভুল না হয়।",
      my: "အခြားအလုပ်သမားများ တပ်ဆင်ခဲ့သော ဝါယာကြိုးများကို အမှားမရှိစေရန် ပြန်လည်စစ်ဆေးပါ။",
      ne: "अन्य कामदारहरूले खिचेका तारहरूको वायरिङ पुन: जाँच गर्नुहोस् ताकि कुनै गल्ती नहोस्।",
      id: "Tolong periksa kembali kabel yang ditarik pekerja tadi, pastikan tidak ada yang tertukar.",
      en: "Please double-check the wire installation pulled by the team earlier to prevent wrong connections."
    },
    nlp: {
      action: "Semak Semula Pendawaian Litar",
      object: "Kabel Litar & DB Box",
      location: "Laluan Cable Tray / Kotak Agihan",
      condition: "Pemeriksaan Kebimbangan Sambungan Tertukar (Phase/Neutral)",
      sequence: "1. Periksa Label Wayar → 2. Sahkan Positif/Negatif/Bumi"
    },
    ambiguityAlert: "Penggunaan 'depa' merujuk kepada krew syif pagi. Periksa kod warna kabel.",
    steps: [
      { step: 1, title: "Semak Laluan Kabel", desc: "Periksa sambungan wayar yang ditarik oleh pekerja lain.", iconType: 'wire' },
      { step: 2, title: "Sahkan Kod Warna Litar", desc: "Pastikan wayar fasa (merah) dan neutral (hitam) tidak tertukar.", iconType: 'dbbox' }
    ]
  },
  {
    id: 'inst-3',
    category: 'pembinaan',
    original: "Bata tu susun bagi rapat sikit, jangan bagi lari line.",
    detectedDialect: [{ word: 'bagi', standard: 'supaya' }, { word: 'lari line', standard: 'terkeluar penjajaran' }],
    standardMalay: "Laraskan kedudukan batu bata supaya lebih rapat dan kekalkan penjajarannya mengikut benang panduan.",
    translations: {
      bn: "ইটগুলি আরও কাছাকাছি সাজান এবং গাইডলাইনের সাথে সোজা রাখুন।",
      my: "အုတ်များကို ပိုမိုနီးကပ်စွာ စီပြီး လမ်းညွှန်ကြိုးအတိုင်း တန်းစီပါ။",
      ne: "ईंटहरू अझ नजिक मिलाउनुहोस् र गाइडलाइन अनुसार सीधा राख्नुहोस्।",
      id: "Susun batu bata lebih rapat dan pastikan sejajar dengan garis panduan.",
      en: "Arrange the bricks closer together and maintain proper alignment with the guideline."
    },
    nlp: {
      action: "Pelarasan Susunan Batu Bata",
      object: "Batu Bata & Simen Mortar",
      location: "Dinding Pembinaan Utama",
      condition: "Kekalkan Penjajaran Lurus Mengikut Benang Panduan",
      sequence: "1. Rapatkan Bata → 2. Periksa Benang Aras Spirit"
    },
    ambiguityAlert: "Istilah 'lari line' merujuk penjajaran garisan mortar. Gunakan pembaris aras.",
    steps: [
      { step: 1, title: "Susun Rapat Batu Bata", desc: "Rapatkan batu bata dengan bancuhan simen mortar yang cukup.", iconType: 'brick' },
      { step: 2, title: "Jaga Penjajaran (Line)", desc: "Pastikan susunan lurus mengikut tali benang panduan aras.", iconType: 'cement' }
    ]
  },
  {
    id: 'inst-4',
    category: 'paip',
    original: "Paip tu jangan ketat sangat, nanti benang dia rosak. Longgarkan sikit.",
    detectedDialect: [{ word: 'benang dia', standard: 'ulir paip (thread)' }],
    standardMalay: "Jangan ketatkan sambungan paip secara berlebihan kerana ulir paip boleh rosak. Longgarkan sedikit sambungan tersebut.",
    translations: {
      bn: "পাইপের সংযোগ খুব বেশি শক্ত করবেন না, থ্রেড নষ্ট হতে পারে। কিছুটা আলগা করুন।",
      my: "ပိုက်ဆက်ကြောင်းကို လွန်လွန်ကဲကဲ မတင်းပါနှင့်၊ ပိုက်ရစ် ပျက်စီးနိုင်သည်။ နည်းနည်း လျှော့ပါ။",
      ne: "पाइपको जोड धेरै कडा नगर्नुहोस्, थ्रेड बिग्रन सक्छ। अलिकति खुकुलो बनाउनुहोस्।",
      id: "Jangan terlalu kencang memutar sambungan pipa agar ulirnya tidak rusak. Longgarkan sedikit.",
      en: "Do not overtighten the pipe fitting as it may damage the threads. Loosen it slightly."
    },
    nlp: {
      action: "Pelarasan Ketatan Sambungan Paip",
      object: "Paip Air & Penyambung Siku/Ulir",
      location: "Sambungan Saluran utama",
      condition: "Mengelakkan Kerosakan Ulir Benang (Over-tightening)",
      sequence: "1. Hentikan Putaran Paksa → 2. Longgarkan 1/4 Putaran"
    },
    ambiguityAlert: "'Benang dia' merujuk ulir skru PVC/Besi. Gunakan pita PTFE (seal tape).",
    steps: [
      { step: 1, title: "Kurangkan Ketatan Putaran", desc: "Longgarkan pusingan paip supaya ulir tidak pecah atau haus.", iconType: 'elbow' },
      { step: 2, title: "Gunakan PTFE Seal Tape", desc: "Pastikan penyambungan paip kalis air tanpa ketatan berlebihan.", iconType: 'pipe' }
    ]
  },
  {
    id: 'inst-5',
    category: 'paip',
    original: "Hang tengok balik sambungan tu, macam ada air dok meleleh lagi.",
    detectedDialect: [{ word: 'Hang', standard: 'Kamu' }, { word: 'dok meleleh', standard: 'sedang bocor/menetes' }],
    standardMalay: "Periksa semula sambungan paip tersebut kerana terdapat tanda-tanda kebocoran air yang masih mengalir.",
    translations: {
      bn: "পাইপের সংযোগটি আবার দেখুন, মনে হচ্ছে এখনও পানি লিক করছে।",
      my: "ပိုက်ဆက်ကြောင်းကို ပြန်ကြည့်ပါ၊ ရေယိုစိမ့်နေဆဲဟု ထင်ရသည်။",
      ne: "पाइपको जोड पुन: हेर्नुहोस्, पानी अझै चुहिरहेको जस्तो देखिन्छ।",
      id: "Periksa kembali sambungan pipa itu, sepertinya masih ada air yang bocor.",
      en: "Re-inspect the pipe joint, as there appears to be water still leaking."
    },
    nlp: {
      action: "Pemeriksaan Kebocoran Cecair",
      object: "Injap Utama & Penyambung Paip",
      location: "Point Saluran Bekalan Air",
      condition: "Mengesan Titisan Air Mengalir",
      sequence: "1. Matikan Injap → 2. Balut Seal Tape & Ketatkan"
    },
    ambiguityAlert: "'Dok meleleh' merujuk kebocoran perlahan. Periksa tekanan air.",
    steps: [
      { step: 1, title: "Cari Punca Kebocoran", desc: "Periksa kawasan sambungan paip yang kelihatan basah.", iconType: 'valve' },
      { step: 2, title: "Tutup Injap & Penyelenggaraan", desc: "Ketik atau balut semula pita ulir pada paip.", iconType: 'tap' }
    ]
  }
];

// TECHNICAL DICTIONARY ITEMS WITH DYNAMIC CATEGORY FILTER
const DICTIONARY_ITEMS = [
  // Elektrik
  { id: 'd-el-1', category: 'elektrik', termMs: 'Wayar', dialect: 'Wayar / Kabel', termEng: 'Wire', descMs: 'Pengalir arus elektrik berpenebat keselamatan.', svgType: 'wire', translations: { bn: 'তার (Tar)', my: 'ဝါယာကြိုး', ne: 'तार', id: 'Kabel Listrik' } },
  { id: 'd-el-2', category: 'elektrik', termMs: 'Suis', dialect: 'Suis / Switch', termEng: 'Switch', descMs: 'Komponen mekanikal penyambung dan pemutus litar.', svgType: 'switch', translations: { bn: 'সুইচ (Switch)', my: 'ခလုတ်', ne: 'स्विच', id: 'Sakelar' } },
  { id: 'd-el-3', category: 'elektrik', termMs: 'Soket', dialect: 'Plug Point / Soket', termEng: 'Power Socket', descMs: 'Membekalkan kuasa elektrik 240V kepada palam.', svgType: 'socket', translations: { bn: 'সকেট (Socket)', my: 'ပလပ်ခုံ', ne: 'सकेट', id: 'Stopkontak' } },
  { id: 'd-el-4', category: 'elektrik', termMs: 'Mentol', dialect: 'Lampu / Mentol', termEng: 'Bulb', descMs: 'Komponen pencahayaan elektrik tapak.', svgType: 'bulb', translations: { bn: 'বাল্ব (Bulb)', my: 'မီးသီး', ne: 'बल्ब', id: 'Bohlam Lampu' } },
  { id: 'd-el-5', category: 'elektrik', termMs: 'DB Box (Kotak Agihan)', dialect: 'Box DB / Main Switch', termEng: 'Distribution Board', descMs: 'Pusat agihan litar & pemutus arus RCCB/MCB.', svgType: 'dbbox', translations: { bn: 'ডিবি বক্স', my: 'မီးမိန်းပုံး', ne: 'डीबी बक्स', id: 'Kotak DB Listrik' } },

  // Pembinaan
  { id: 'd-pm-1', category: 'pembinaan', termMs: 'Simen', dialect: 'Simen', termEng: 'Cement', descMs: 'Serbuk perekat pembinaan dinding dan struktur.', svgType: 'cement', translations: { bn: 'সিমেন্ট', my: 'ဘိလပ်မြေ', ne: 'सिमेन्ट', id: 'Semen' } },
  { id: 'd-pm-2', category: 'pembinaan', termMs: 'Batu Bata', dialect: 'Bata merah / Blok', termEng: 'Brick', descMs: 'Blok binaan asas dinding bangunan.', svgType: 'brick', translations: { bn: 'ইট (Brick)', my: 'အုတ်ခဲ', ne: 'ईंट', id: 'Bata Merah' } },
  { id: 'd-pm-3', category: 'pembinaan', termMs: 'Pasir', dialect: 'Pasir halus / kasar', termEng: 'Sand', descMs: 'Agregat halus campuran simen & mortar.', svgType: 'sand', translations: { bn: 'বালু (Sand)', my: 'သဲ', ne: 'बालुवा', id: 'Pasir Bangunan' } },
  { id: 'd-pm-4', category: 'pembinaan', termMs: 'Konkrit', dialect: 'Konkrit / Bancuhan batu', termEng: 'Concrete', descMs: 'Campuran struktur simen, batu batu & air.', svgType: 'concrete', translations: { bn: 'কনক্রিট', my: 'ကွန်ကရစ်', ne: 'कंक्रीट', id: 'Beton Konkrit' } },
  { id: 'd-pm-5', category: 'pembinaan', termMs: 'Acuan (Formwork)', dialect: 'Acuan kayu / Tangga', termEng: 'Formwork / Mold', descMs: 'Struktur penahan binaan konkrit basah.', svgType: 'ladder', translations: { bn: 'ফর্মওয়ার্ক', my: 'ပုံစံခွက်', ne: 'साँचो (Formwork)', id: 'Bekisting' } },

  // Paip
  { id: 'd-pp-1', category: 'paip', termMs: 'Paip Air', dialect: 'Paip air / Salur air', termEng: 'Water Pipe', descMs: 'Saluran pengaliran cecair atau bekalan air.', svgType: 'pipe', translations: { bn: 'পানির পাইপ', my: 'ရေပိုက်', ne: 'पानीको पाइप', id: 'Pipa Air' } },
  { id: 'd-pp-2', category: 'paip', termMs: 'Injap', dialect: 'Valve / Stopcock', termEng: 'Valve', descMs: 'Komponen pengawal aliran dan tekanan cecair.', svgType: 'valve', translations: { bn: 'ভালভ (Valve)', my: 'ဗားလ်ဗ်', ne: 'भल्भ', id: 'Kran Injap' } },
  { id: 'd-pp-3', category: 'paip', termMs: 'Pili Air', dialect: 'Pili / Faucet', termEng: 'Faucet / Tap', descMs: 'Alat pengeluaran air di stesen paip.', svgType: 'tap', translations: { bn: 'পানির কল', my: 'ရေခေါင်း', ne: 'धारा', id: 'Kran Air' } },
  { id: 'd-pp-4', category: 'paip', termMs: 'Ulir Paip (Thread)', dialect: 'Benang paip', termEng: 'Pipe Thread', descMs: 'Alur pusingan berskru pada penyambung paip.', svgType: 'coupler', translations: { bn: 'পাইপের থ্রেড', my: 'ပိုက်ရစ်', ne: 'पाइप थ्रेड', id: 'Ulir / Drat Pipa' } },
  { id: 'd-pp-5', category: 'paip', termMs: 'Siku Paip', dialect: 'Elbow / Siku 90°', termEng: 'Pipe Elbow', descMs: 'Penyambung paip bersudut untuk mengubah arah.', svgType: 'elbow', translations: { bn: 'পাইপ এলবো', my: 'ပိုက်ကွေး', ne: 'पाइप एल्बो', id: 'Siku Pipa' } }
];

// HIGH QUALITY SVG VECTOR ILLUSTRATION COMPONENT
const TechIllustration = ({ type, className = "w-14 h-14" }: { type: string; className?: string }) => {
  switch (type) {
    case 'wire':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <circle cx="50" cy="50" r="45" fill="#142B45" opacity="0.05" />
            <path d="M15 50 Q 38 20, 50 50 T 85 50" stroke="#0F9D94" strokeWidth="8" strokeLinecap="round" />
            <path d="M15 50 Q 38 20, 50 50 T 85 50" stroke="#2563EB" strokeWidth="4" strokeDasharray="6 4" strokeLinecap="round" />
            <circle cx="15" cy="50" r="7" fill="#142B45" />
            <circle cx="85" cy="50" r="7" fill="#142B45" />
          </svg>
      );
    case 'switch':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="20" y="15" width="60" height="70" rx="12" fill="#FFFFFF" stroke="#8491A3" strokeWidth="4" />
            <rect x="35" y="30" width="30" height="40" rx="6" fill="#F7F9FC" stroke="#263445" strokeWidth="2" />
            <path d="M35 30 L65 30 L60 50 L40 50 Z" fill="#2563EB" />
            <circle cx="50" cy="65" r="4" fill="#0F9D94" />
          </svg>
      );
    case 'socket':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="15" y="15" width="70" height="70" rx="14" fill="#FFFFFF" stroke="#263445" strokeWidth="4" />
            <circle cx="50" cy="34" r="7" fill="#142B45" />
            <rect x="32" y="52" width="9" height="15" rx="3" fill="#142B45" />
            <rect x="59" y="52" width="9" height="15" rx="3" fill="#142B45" />
          </svg>
      );
    case 'bulb':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <path d="M35 65 C25 55, 20 40, 30 25 C40 10, 60 10, 70 25 C80 40, 75 55, 65 65 Z" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="4" />
            <path d="M40 65 L60 65 L58 80 L42 80 Z" fill="#8491A3" stroke="#263445" strokeWidth="2" />
          </svg>
      );
    case 'dbbox':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="12" y="12" width="76" height="76" rx="10" fill="#142B45" stroke="#2563EB" strokeWidth="3" />
            <rect x="22" y="26" width="56" height="48" rx="6" fill="#263445" />
            <rect x="28" y="36" width="10" height="22" rx="2" fill="#EF4444" />
            <rect x="45" y="36" width="10" height="22" rx="2" fill="#0F9D94" />
            <rect x="62" y="36" width="10" height="22" rx="2" fill="#2563EB" />
          </svg>
      );
    case 'cement':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <path d="M20 32 L80 32 L86 86 L14 86 Z" fill="#8491A3" stroke="#263445" strokeWidth="4" />
            <path d="M20 32 L50 16 L80 32" stroke="#263445" strokeWidth="4" fill="#F7F9FC" />
            <text x="32" y="62" fill="#FFFFFF" fontSize="12" fontWeight="bold">SIMEN</text>
          </svg>
      );
    case 'brick':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="15" y="25" width="70" height="50" rx="6" fill="#DC2626" stroke="#991B1B" strokeWidth="4" />
            <line x1="15" y1="50" x2="85" y2="50" stroke="#991B1B" strokeWidth="3" />
            <line x1="50" y1="25" x2="50" y2="50" stroke="#991B1B" strokeWidth="3" />
          </svg>
      );
    case 'sand':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <path d="M15 75 Q 50 20, 85 75 Z" fill="#FBBF24" stroke="#D97706" strokeWidth="3" />
            <circle cx="35" cy="60" r="2.5" fill="#78350F" />
            <circle cx="50" cy="45" r="2.5" fill="#78350F" />
            <circle cx="65" cy="65" r="2.5" fill="#78350F" />
          </svg>
      );
    case 'concrete':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="20" y="20" width="60" height="60" rx="8" fill="#8491A3" stroke="#263445" strokeWidth="4" />
            <polygon points="30,30 42,25 46,36 34,42" fill="#263445" />
            <polygon points="58,50 70,44 68,60 56,58" fill="#263445" />
          </svg>
      );
    case 'ladder':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <line x1="32" y1="10" x2="32" y2="90" stroke="#D97706" strokeWidth="6" strokeLinecap="round" />
            <line x1="68" y1="10" x2="68" y2="90" stroke="#D97706" strokeWidth="6" strokeLinecap="round" />
            <line x1="32" y1="30" x2="68" y2="30" stroke="#92400E" strokeWidth="4" />
            <line x1="32" y1="50" x2="68" y2="50" stroke="#92400E" strokeWidth="4" />
            <line x1="32" y1="70" x2="68" y2="70" stroke="#92400E" strokeWidth="4" />
          </svg>
      );
    case 'pipe':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="10" y="38" width="80" height="24" rx="6" fill="#0284C7" stroke="#0369A1" strokeWidth="3" />
            <rect x="10" y="34" width="12" height="32" rx="3" fill="#0369A1" />
            <rect x="78" y="34" width="12" height="32" rx="3" fill="#0369A1" />
          </svg>
      );
    case 'valve':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="10" y="42" width="80" height="16" fill="#8491A3" stroke="#263445" strokeWidth="3" />
            <circle cx="50" cy="50" r="14" fill="#263445" stroke="#142B45" strokeWidth="3" />
            <rect x="46" y="22" width="8" height="22" fill="#EF4444" />
            <ellipse cx="50" cy="18" rx="20" ry="6" fill="#DC2626" />
          </svg>
      );
    case 'tap':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <path d="M20 50 L50 50 L50 75" stroke="#8491A3" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="35" y="20" width="30" height="8" rx="3" fill="#EF4444" />
            <path d="M47 75 L53 75 L51 90 L49 90 Z" fill="#0F9D94" opacity="0.8" />
          </svg>
      );
    case 'coupler':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <rect x="25" y="32" width="50" height="36" rx="6" fill="#0F9D94" stroke="#115E59" strokeWidth="4" />
            <line x1="50" y1="32" x2="50" y2="68" stroke="#115E59" strokeWidth="4" />
          </svg>
      );
    case 'elbow':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <path d="M25 80 L25 45 A 20 20 0 0 1 45 25 L80 25" stroke="#2563EB" strokeWidth="18" fill="none" />
            <rect x="16" y="68" width="18" height="12" rx="3" fill="#142B45" />
            <rect x="68" y="16" width="12" height="18" rx="3" fill="#142B45" />
          </svg>
      );
    case 'inspect':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <circle cx="45" cy="45" r="28" stroke="#0F9D94" strokeWidth="8" fill="none" />
            <line x1="65" y1="65" x2="88" y2="88" stroke="#0F9D94" strokeWidth="10" strokeLinecap="round" />
            <path d="M35 45 L42 52 L58 36" stroke="#2563EB" strokeWidth="5" strokeLinecap="round" />
          </svg>
      );
    default:
      return <Wrench className={className} />;
  }
};

export default function App() {
  const { profile, loading, error } = useProfile();
  const { language, t } = useLanguage();
  if (loading || error || !profile?.role) {
    return (
        <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center space-y-4">
            <h1 className="text-xl font-bold text-[#142B45]">WorkTalk Visual</h1>
            <p role="status">{loading ? t('loading') : error ? t('loadError') : language === 'ms' ? 'Akaun menunggu penetapan peranan.' : 'Your account is awaiting role assignment.'}</p>
            {!loading && <>
              <button className="block w-full bg-blue-600 text-white rounded-xl p-3" onClick={() => window.location.reload()}>{t('refresh')}</button>
              <UserProfile />
            </>}
          </div>
        </div>
    );
  }
  return <WorkTalkApp key={`${profile.id}:${profile.role}`} profile={profile} />;
}

function WorkTalkApp({ profile }: { profile: Profile }) {
  const { language: appLang, t } = useLanguage();
  // Navigation & User Role States
  const [activeScreen, setActiveScreen] = useState('screen2'); // Start at dashboard
  const userRole = profile.role;
  const [preferredLang, setSelectedLang] = useState<WorkerLanguage>(profile.preferred_language);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [receivedInstruction, setReceivedInstruction] = useState<Instruction | null>(null);
  const selectedLang = activeScreen === 'screen5' && receivedInstruction
      ? receivedInstruction.target_language : userRole === 'supervisor' && selectedWorker
          ? selectedWorker.preferred_language : preferredLang;
  const startInstruction = () => {
    setReceivedInstruction(null);
    setSelectedWorker(null);
    setInputText('');
    setTranslationError('');
    setActiveScreen('workerSelection');
  };
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('elektrik'); // 'elektrik', 'pembinaan', 'paip'
  const categoryPresets = PRESET_INSTRUCTIONS.filter(p => p.category === selectedCategory);


  // Custom Instruction Input State
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [translationError, setTranslationError] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [nlpResult, setNlpResult] = useState<NLPResult | null>(null);
  const [selectedInstruction, setSelectedInstruction] = useState(PRESET_INSTRUCTIONS[0]);
  const openReceivedInstruction = (instruction: Instruction) => {
    setNlpResult(null);
    setReceivedInstruction(instruction);
    setSelectedInstruction({
      id: instruction.id,
      category: instruction.category,
      original: instruction.original_text,
      standardMalay: instruction.standard_malay,
      detectedDialect: instruction.detected_dialect,
      translations: { bn: '', my: '', ne: '', id: '', en: '', [instruction.target_language]: instruction.translated_text },
      nlp: instruction.nlp_analysis,
      ambiguityAlert: instruction.ambiguity_alert ?? '',
      steps: instruction.visual_steps
    });
    setActiveScreen('screen5');
  };
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => setVoices(synth.getVoices());
    refreshVoices();
    synth.addEventListener('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener('voiceschanged', refreshVoices);
      synth.cancel();
    };
  }, []);
  useEffect(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, [activeScreen, preferredLang, selectedLang]);

  // Worker Feedback Dialog State
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  // Search Filter for Dictionary
  const [dictSearchQuery, setDictSearchQuery] = useState('');
  const [dictCategory, setDictCategory] = useState('semua');
  // Toast Notification State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const saveLanguage = async (language: WorkerLanguage) => {
    setSavingLanguage(true);
    try {
      const { error } = await supabase.from('profiles')
          .update({ preferred_language: language }).eq('id', profile.id).select('id').single();
      if (error) throw error;
      setSelectedLang(language);
    } catch {
      showToast(appLang === 'ms' ? 'Gagal menyimpan bahasa.' : 'Unable to save language.');
    } finally {
      setSavingLanguage(false);
    }
  };

  // Select only voices matching the requested language.
  const findVoice = (language: WorkerLanguage) => {
    const locale = LANGUAGES.find(l => l.id === language)?.speechCode.toLowerCase();
    const normalize = (code: string) => code.toLowerCase().replace(/_/g, '-');
    return voices.find(v => normalize(v.lang) === locale)
        ?? voices.find(v => normalize(v.lang).split('-')[0] === language);
  };
  const unavailableAudio = appLang === 'ms'
      ? 'Audio tidak tersedia pada peranti ini.' : 'Audio unavailable on this device.';
  const speakText = (text: string, language: WorkerLanguage) => {
    const voice = findVoice(language);
    if (!voice || !text.trim() || !('speechSynthesis' in window)) {
      showToast(unavailableAudio);
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.85;
    utterance.onerror = (event) => {
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        showToast(appLang === 'ms' ? 'Audio gagal dimainkan.' : 'Unable to play audio.');
      }
    };
    synth.speak(utterance);
  };
  const audioButton = (text: string, language: WorkerLanguage, className: string, label: string) => {
    const available = Boolean(findVoice(language));
    return <button type="button" disabled={!available || !text.trim()} title={available ? label : unavailableAudio}
                   className={className + ' flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed'}
                   onClick={() => speakText(text, language)}>
      {available ? <Volume2 size={20}/> : <VolumeX size={20}/>}
      <span>{available ? label : unavailableAudio}</span>
    </button>;
  };

  // Speech Recognition Handle (STT)
  const handleMicToggle = () => {
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast(appLang === 'ms' ? "Speech Recognition tidak disokong pada pelayar ini (Gunakan Chrome)." : "Speech Recognition not supported on this browser (Use Chrome).");
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'ms-MY';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInputText(transcript);
      showToast(appLang === 'ms' ? "Pertuturan berjaya dirakam!" : "Speech recorded successfully!");
    };

    recognition.start();
  };

  // Translate normalized text using MyMemory.
  const interpretCustomText = async (text: string) => {
    if (!text.trim() || !selectedWorker || isProcessing || isListening) return;
    setReceivedInstruction(null);
    setSendError('');
    setTranslationError('');
    setIsProcessing(true);
    try {
      const result = analyzeInstruction(text);
      const target = selectedWorker.preferred_language;
      const translated = await translateText(result.standardMalay, target);
      setNlpResult(result);
      setSelectedInstruction({
        id: `custom-${Date.now()}`,
        category: selectedCategory,
        original: result.originalText,
        detectedDialect: result.detectedDialect,
        standardMalay: result.standardMalay,
        translations: { bn: '', my: '', ne: '', id: '', en: '', [target]: translated },
        nlp: { action: '', object: '', location: '', condition: '', sequence: '' },
        ambiguityAlert: result.ambiguityAlerts.join(' '),
        steps: []
      });
      setReviewed(false);
      setActiveScreen('screen4');
    } catch (err) {
      setTranslationError(err instanceof Error && err.message === 'TEXT_TOO_LONG' ? 'length' : 'failed');
    } finally {
      setIsProcessing(false);
    }
  };

  // Confirm and Send Instruction to Worker
  const handleConfirmAndSend = async () => {
    if (userRole !== 'supervisor' || !selectedWorker || isSending) return;
    setSendError('');
    const instruction = selectedInstruction;
    const category = instruction.category;
    if (category !== 'elektrik' && category !== 'pembinaan' && category !== 'paip') return;
    const translated = instruction.translations[selectedWorker.preferred_language]?.trim();
    if (!translated || !reviewed) return;
    setIsSending(true);
    try {
      await sendInstruction({
        supervisor_id: profile.id,
        worker_id: selectedWorker.id,
        category,
        original_text: instruction.original,
        standard_malay: instruction.standardMalay,
        translated_text: translated,
        target_language: selectedWorker.preferred_language,
        detected_dialect: instruction.detectedDialect,
        nlp_analysis: instruction.nlp,
        visual_steps: [],
        ambiguity_alert: instruction.ambiguityAlert || null
      });
      showToast(appLang === 'ms' ? 'Arahan ujian berjaya disimpan dalam database.' : 'Test instruction saved to database.');
      setInputText('');
      setActiveScreen('screen2');
    } catch (err) {
      const message = err && typeof err === 'object' && 'message' in err ? String(err.message) : 'Unable to save instruction.';
      setSendError(message);
    } finally {
      setIsSending(false);
    }
  };

  // Confirm Worker Understanding
  const handleWorkerConfirmation = async (isUnderstood: boolean) => {
    if (userRole !== 'worker' || !receivedInstruction || feedbackSaving) return;
    setFeedbackSaving(true);
    setFeedbackError('');
    try {
      const updated = await updateInstructionStatus(receivedInstruction.id, isUnderstood ? 'understood' : 'need_explanation');
      setReceivedInstruction(updated);
      showToast(appLang === 'ms' ? 'Maklum balas berjaya disimpan.' : 'Feedback saved successfully.');
      setActiveScreen('screen2');
    } catch (err) {
      setFeedbackError(err && typeof err === 'object' && 'message' in err ? String(err.message) : 'Unable to save feedback. Please retry.');
    } finally {
      setFeedbackSaving(false);
    }
  };

  const currentLangObj = LANGUAGES.find(l => l.id === preferredLang) ?? LANGUAGES[0]!;

  const panel = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-7';
  const primary = 'rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50';
  const secondary = 'rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold hover:bg-slate-50';
  const goHome = () => setActiveScreen('screen2');
  const nav = [
    { id: 'screen2', label: t(userRole === 'worker' ? 'inbox' : 'home'), icon: Home },
    ...(userRole === 'supervisor' ? [{ id: 'history', label: t('instructionHistory'), icon: ListOrdered }] : []),
    { id: 'screen7', label: t('visualDictionary'), icon: BookOpen },
    { id: 'screen1', label: t('settings'), icon: Languages },
  ];
  const back = (screen: string) => <button className="flex items-center gap-2 text-slate-600 font-medium" disabled={isProcessing || isSending} onClick={() => setActiveScreen(screen)}><ArrowLeft size={18}/>{t('back')}</button>;
  const languageName = (id: WorkerLanguage) => ({bn: appLang === 'ms' ? 'Bengali' : 'Bengali', my: appLang === 'ms' ? 'Bahasa Myanmar' : 'Burmese', ne: appLang === 'ms' ? 'Bahasa Nepal' : 'Nepali', id: appLang === 'ms' ? 'Bahasa Indonesia' : 'Indonesian'})[id];
  // Object references only, not procedural or safety instructions.
  const renderVisualAssistance = (original: string, standard: string, language: WorkerLanguage) => {
    const ids = new Set([...detectVisualItems(original), ...detectVisualItems(standard)].map(match => match.dictionaryId));
    const items = DICTIONARY_ITEMS.filter(item => ids.has(item.id));
    if (!items.length) return null;
    return <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
      <h2 className="font-semibold">{appLang === 'ms' ? 'Objek berkaitan' : 'Related objects'}</h2>
      <p className="text-xs text-slate-600">{appLang === 'ms' ? 'Ilustrasi rujukan berdasarkan kata kunci, bukan langkah kerja.' : 'Keyword-based reference illustrations, not work procedures.'}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {items.map(item => <article key={item.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 flex flex-col items-center text-center gap-2">
          <TechIllustration type={item.svgType} className="w-20 h-20"/>
          <p className="font-semibold text-sm break-words" lang={language}>{item.translations[language]}</p>
          <p className="text-xs text-slate-500">{appLang === 'ms' ? item.termMs : item.termEng}</p>
        </article>)}
      </div>
    </section>;
  };
  const statusLabel = (status: Instruction['status']) => t(status === 'pending' ? 'pending' : status === 'understood' ? 'understood' : 'explanationRequired');
  return (
      <div className="min-h-screen bg-[#F7F9FC] text-[#142B45] font-sans">
        <header className="sticky top-0 z-30 bg-[#142B45] text-white shadow-sm">
          <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3 px-4 sm:px-8 py-4">
            <button disabled={isProcessing || isSending} onClick={goHome} className="flex items-center gap-3 font-bold text-lg"><span className="rounded-xl bg-teal-600 p-2"><MessageSquareCode size={22}/></span>WorkTalk Visual</button>
            <div className="flex items-center gap-3"><LanguageSwitcher/><UserProfile/></div>
          </div>
        </header>
        <div className="mx-auto max-w-7xl md:grid md:grid-cols-[220px_minmax(0,1fr)] md:gap-8 px-4 sm:px-8 py-6">
          <aside className="hidden md:block"><nav className="sticky top-24 space-y-2">{nav.map(({id,label,icon:Icon}) => <button key={id} disabled={isProcessing || isSending} onClick={() => setActiveScreen(id)} className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold ${activeScreen===id?'bg-blue-100 text-blue-700':'text-slate-600 hover:bg-white'}`}><Icon size={20}/>{label}</button>)}</nav></aside>
          <main className="min-w-0 space-y-5 pb-24 md:pb-8">
            {toastMessage && <div role="status" className="rounded-xl bg-[#142B45] text-white p-4">{toastMessage}</div>}
            {activeScreen === 'screen2' && <>
              <div><p className="text-sm text-slate-500">{t(userRole==='supervisor'?'supervisor':'worker')}</p><h1 className="text-3xl font-bold">{t('welcome')}, {profile.full_name || t(userRole==='supervisor'?'supervisor':'worker')}!</h1></div>
              {userRole==='supervisor' ? <>
                <button onClick={startInstruction} className="w-full rounded-2xl bg-blue-600 text-white p-7 text-left flex items-center justify-between gap-4"><div><Mic size={28}/><h2 className="text-2xl font-bold mt-3">{t('newInstruction')}</h2><p className="text-blue-100 mt-1">{t('newInstructionDesc')}</p></div><ArrowRight/></button>
                <div className="grid grid-cols-2 gap-3"><button className={panel+' text-left font-semibold'} onClick={()=>setActiveScreen('history')}><ListOrdered className="mb-3 text-blue-600"/>{t('instructionHistory')}</button><button className={panel+' text-left font-semibold'} onClick={()=>setActiveScreen('screen7')}><BookOpen className="mb-3 text-teal-600"/>{t('visualDictionary')}</button></div>
              </> : <WorkerInbox workerId={profile.id} onSelect={openReceivedInstruction}/>}
            </>}
            {activeScreen==='history' && userRole==='supervisor' && <SupervisorHistory supervisorId={profile.id} onSelect={openReceivedInstruction}/>}
            {activeScreen==='workerSelection' && userRole==='supervisor' && <WorkerSelection onBack={goHome} onSelect={(worker)=>{setSelectedWorker(worker);setActiveScreen('screen3');}}/>}
            {activeScreen==='screen3' && userRole==='supervisor' && selectedWorker && <>
              {back('screen2')}<h1 className="text-2xl font-bold">{t('newInstruction')}</h1>
              <section className={panel+' space-y-5'}>
                <div className="flex items-center justify-between gap-3"><div><p className="text-sm text-slate-500">{t('recipient')}</p><strong>{selectedWorker.full_name}</strong><p className="text-sm">{languageName(selectedWorker.preferred_language)}</p></div><button className={secondary} disabled={isProcessing} onClick={()=>setActiveScreen('workerSelection')}>{t('change')}</button></div>
                <div><h2 className="font-semibold mb-2">{t('category')}</h2><div className="grid grid-cols-3 gap-2">{CATEGORIES.map(cat=><button key={cat.id} disabled={isProcessing} aria-pressed={selectedCategory===cat.id} onClick={()=>{setSelectedCategory(cat.id);setInputText('');}} className={`rounded-xl border p-3 flex flex-col items-center gap-2 text-sm ${selectedCategory===cat.id?'border-blue-600 bg-blue-50 text-blue-700':'border-slate-200'}`}><cat.icon size={24}/>{cat.name[appLang]}</button>)}</div></div>
                <label className="block font-semibold" htmlFor="instruction">{t('enterInstruction')}</label><textarea id="instruction" disabled={isProcessing} value={inputText} onChange={e=>setInputText(e.target.value)} placeholder={t('instructionPlaceholder')} className="w-full min-h-32 rounded-xl border border-slate-300 p-4 text-base"/>
                <button className={secondary+' flex items-center gap-2'} disabled={isProcessing} onClick={handleMicToggle}>{isListening?<MicOff size={18}/>:<Mic size={18}/>} {t(isListening?'recording':'recordVoice')}</button>
                <details><summary className="cursor-pointer text-sm font-semibold">{t('exampleInstructions')}</summary><div className="mt-2 space-y-2">{categoryPresets.map(p=><button key={p.id} className="block w-full text-left rounded-lg bg-slate-50 p-3 text-sm" disabled={isProcessing} onClick={()=>setInputText(p.original)}>{p.original}</button>)}</div></details>
                <p className="text-xs text-slate-500">{appLang==='ms'?'Teks dihantar kepada MyMemory. Jangan masukkan maklumat sulit.':'Text is sent to MyMemory. Do not enter confidential information.'}</p>
                {translationError && <p role="alert" className="text-red-700 text-sm">{translationError==='length' ? (appLang==='ms'?'Arahan terlalu panjang. Had 500 bait.':'Instruction is too long. Limit: 500 bytes.') : (appLang==='ms'?'Terjemahan gagal. Semak sambungan atau kuota dan cuba lagi.':'Translation failed. Check your connection or quota and try again.')}</p>}
                <button disabled={!inputText.trim()||isProcessing||isListening} className={primary+' w-full'} onClick={()=>void interpretCustomText(inputText)}>{t(isProcessing?'translating':'translateInstruction')}</button>
              </section>
            </>}
            {activeScreen==='screen4' && userRole==='supervisor' && selectedWorker && <>
              {back('screen3')}<h1 className="text-2xl font-bold">{t('reviewInstruction')}</h1>
              <section className={panel+' space-y-5'}><div><p className="text-sm text-slate-500">{t('originalInstruction')}</p><p className="text-lg">{selectedInstruction.original}</p></div><div><p className="text-sm text-slate-500">{t('standardMalay')}</p><p className="text-lg">{selectedInstruction.standardMalay}</p></div><div className="rounded-xl bg-blue-50 p-4"><p className="text-sm font-semibold text-blue-700">{t('translation')} · {languageName(selectedLang)}</p><p className="text-xl mt-2">{selectedInstruction.translations[selectedLang] || t('translationUnavailable')}</p>{selectedInstruction.translations[selectedLang] && audioButton(selectedInstruction.translations[selectedLang], selectedLang, 'mt-3 text-blue-700 text-sm', t('playAudio'))}</div>
                {renderVisualAssistance(selectedInstruction.original, selectedInstruction.standardMalay, selectedLang)}
                {nlpResult?.hasNegation && <p className="text-amber-800 text-sm">{t('negationWarning')}</p>}{nlpResult?.ambiguityAlerts.length ? <p className="text-amber-800 text-sm">{t('ambiguityWarning')}</p>:null}
                <p className="text-sm text-slate-600">{t('reviewReminder')}</p><p className="text-sm text-amber-800">{t('testInstruction')}</p>{sendError && <p role="alert" className="text-red-700">{t('sendError')}</p>}
                <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={reviewed} disabled={isSending} onChange={e=>setReviewed(e.target.checked)}/><span>{appLang==='ms'?'Saya telah menyemak maksud dan terjemahan arahan ujian ini.':'I have reviewed the meaning and translation of this test instruction.'}</span></label>
                <button className={primary+' w-full'} disabled={isSending||!reviewed||!selectedInstruction.translations[selectedLang]} onClick={()=>void handleConfirmAndSend()}>{t(isSending?'sending':'confirmAndSend')}</button></section>
            </>}
            {activeScreen==='screen5' && receivedInstruction && <>
              {back(userRole==='supervisor'?'history':'screen2')}<h1 className="text-2xl font-bold">{t('instruction')}</h1><section className={panel+' space-y-4'}><p className="text-sm text-slate-500">{statusLabel(receivedInstruction.status)}</p><div className="rounded-xl bg-blue-50 p-6"><p className="text-sm text-blue-700">{languageName(selectedLang)}</p><p className="text-2xl font-semibold mt-2" lang={selectedLang}>{receivedInstruction.translated_text}</p>{audioButton(receivedInstruction.translated_text, receivedInstruction.target_language, primary+' mt-5', t('listenInstruction'))}</div>{userRole==='supervisor' && <><p>{receivedInstruction.original_text}</p><p>{receivedInstruction.standard_malay}</p></>}
              {renderVisualAssistance(receivedInstruction.original_text, receivedInstruction.standard_malay, receivedInstruction.target_language)}
              <p className="text-sm text-amber-800">{t('testInstruction')}</p>{userRole==='worker' && <><button className="w-full rounded-xl bg-teal-700 text-white font-bold p-4" disabled={feedbackSaving} onClick={()=>void handleWorkerConfirmation(true)}>{t('understand')}</button><button className={secondary+' w-full'} disabled={feedbackSaving} onClick={()=>void handleWorkerConfirmation(false)}>{t('needExplanation')}</button>{feedbackError&&<p role="alert" className="text-red-700">{t('feedbackError')}</p>}</>}</section>
            </>}
            {activeScreen==='screen1' && <><h1 className="text-2xl font-bold">{t('settings')}</h1><section className={panel+' space-y-4'}><h2 className="font-semibold">{t('language')}</h2><LanguageSwitcher/><h2 className="font-semibold">{t('preferredLanguage')}</h2><div className="grid sm:grid-cols-2 gap-2">{LANGUAGES.map(l=><button key={l.id} disabled={savingLanguage} aria-pressed={preferredLang===l.id} onClick={()=>void saveLanguage(l.id)} className={secondary+ (preferredLang===l.id?' ring-2 ring-blue-600':'')}>{l.flag} {languageName(l.id)} · {l.native}</button>)}</div></section></>}
            {activeScreen==='screen7' && <><h1 className="text-2xl font-bold">{t('visualDictionary')}</h1><p className="text-sm text-slate-600">{currentLangObj.flag} {languageName(preferredLang)}</p><input value={dictSearchQuery} onChange={e=>setDictSearchQuery(e.target.value)} placeholder={t('searchDictionary')} className="w-full rounded-xl border border-slate-300 bg-white p-3"/><div className="flex flex-wrap gap-2">{['semua',...CATEGORIES.map(c=>c.id)].map(id=><button key={id} onClick={()=>setDictCategory(id)} className={secondary+(dictCategory===id?' ring-2 ring-blue-600':'')}>{id==='semua'?t('all'):CATEGORIES.find(c=>c.id===id)?.name[appLang]}</button>)}</div><div className="grid sm:grid-cols-2 gap-3">{DICTIONARY_ITEMS.filter(item=>(dictCategory==='semua'||item.category===dictCategory)&&[item.termMs,item.termEng,item.dialect,item.translations[preferredLang]].some(v=>v.toLowerCase().includes(dictSearchQuery.toLowerCase()))).map(item=><article key={item.id} className={panel+' flex items-center gap-4'}><TechIllustration type={item.svgType} className="w-16 h-16 shrink-0"/><div className="min-w-0"><h2 className="font-bold">{appLang==='ms'?item.termMs:item.termEng}</h2><p className="text-teal-700">{currentLangObj.flag} {item.translations[preferredLang]}</p>{audioButton(item.translations[preferredLang], preferredLang, 'mt-2 text-blue-700 text-xs', t('playAudio'))}</div></article>)}</div></>}
          </main>
        </div>
        <nav className="fixed bottom-0 inset-x-0 md:hidden bg-white border-t border-slate-200 flex justify-around p-2 z-30">{nav.map(({id,label,icon:Icon})=><button key={id} disabled={isProcessing || isSending} onClick={()=>setActiveScreen(id)} className={`flex flex-col items-center gap-1 p-2 text-xs ${activeScreen===id?'text-blue-700 font-bold':'text-slate-600'}`}><Icon size={20}/>{label}</button>)}</nav>
      </div>
  );
}
