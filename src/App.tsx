import { useEffect, useRef, useState } from 'react';
import { useLanguage } from './i18n/LanguageContext';
import LanguageSwitcher from './components/LanguageSwitcher';
import { detectVisualItems } from './services/visualService';
import { translateText } from './services/translationService';
import TranslationReview from './components/TranslationReview';
import { analyzeInstruction } from './services/nlpService';
import type { NLPResult } from './services/nlpService';
import { useProfile } from './hooks/useProfile';
import type { Profile } from './hooks/useProfile';
import { supabase } from './lib/supabase';
import WorkerInbox from './components/WorkerInbox';
import SupervisorHistory from './components/SupervisorHistory';
import type { Instruction, InstructionStatus } from './services/instructionService';
import { sendInstruction, updateInstructionStatus, getInstructionById, deleteInstruction, deleteInstructionConfirmation } from './services/instructionService';
import {
  Languages,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Square,
  Loader2,
  Lock,
  Zap,
  Building2,
  Wrench,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  MessageSquareCode,
  MessageCircle,
  Bell,
  Users,
  ListOrdered,
  Home,
  Search,
  ClipboardList,
  Clock3,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  RefreshCw,
  Send,
  Inbox,
  Trash2,
} from 'lucide-react';
import UserProfile from './components/UserProfile';
import WorkerSelection from './components/WorkerSelection';
import type { Worker } from './hooks/useWorkers';
import type { WorkCategory } from './services/workCategories';
import { categoryName } from './services/workCategories';
import WorkerSpecialisation from './components/WorkerSpecialisation';
import SupervisorContact from './components/SupervisorContact';
import WorkerContact from './components/WorkerContact';
import ManageWorkers from './components/ManageWorkers';
import InstructionChat from './components/InstructionChat';
import ChatInbox from './components/ChatInbox';
import { notifyChatChanged, useChatNotifications } from './hooks/useChatNotifications';

// --- COLOR SYSTEM CONSTANTS ---
// Deep Navy: #142B45 | Royal Blue: #2563EB | Amber: #F59E0B | Teal: #0F9D94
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
] as const;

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
  { id: 'd-pm-5', category: 'pembinaan', termMs: 'Acuan (Formwork)', dialect: 'Acuan kayu / Tangga', termEng: 'Formwork / Mold', descMs: 'Struktur penahan binaan konkrit basah.', svgType: 'formwork', translations: { bn: 'ফর্মওয়ার্ক', my: 'ပုံစံခွက်', ne: 'साँचो (Formwork)', id: 'Bekisting' } },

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
    case 'formwork':
      return (
          <svg className={className} viewBox="0 0 100 100" fill="none">
            <path d="M13 26 L53 13 L87 30 L47 44 Z" fill="#FDE68A" stroke="#92400E" strokeWidth="3" strokeLinejoin="round"/>
            <path d="M13 26 L47 44 L47 83 L13 65 Z" fill="#D97706" stroke="#92400E" strokeWidth="3" strokeLinejoin="round"/>
            <path d="M47 44 L87 30 L87 68 L47 83 Z" fill="#B45309" stroke="#78350F" strokeWidth="3" strokeLinejoin="round"/>
            <path d="M23 33 L23 69 M36 40 L36 76 M60 40 L60 78 M75 34 L75 72" stroke="#FCD34D" strokeWidth="4"/>
            <path d="M21 27 L53 19 L78 31 L47 40 Z" fill="#64748B"/>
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
  const { profile, setProfile, loading, error } = useProfile();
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
  if (profile.role === 'worker' && !profile.work_category) {
    return <WorkerSpecialisation profile={profile} onSaved={setProfile}/>;
  }
  return <WorkTalkApp key={`${profile.id}:${profile.role}`} profile={profile} />;
}

function WorkTalkApp({ profile }: { profile: Profile }) {
  const { language: appLang, t } = useLanguage();
  const { unread, total: unreadTotal, callbacks: unreadCallbacks, error: unreadError, contacts, contactsLoading, contactsError } = useChatNotifications(profile.id);
  const badgeText = unreadTotal > 99 ? '99+' : String(unreadTotal);
  // Navigation & User Role States
  // Keep the actual previous page, not just a fixed Home destination.
  const [screenTrail, setScreenTrail] = useState<string[]>(['screen2']);
  const activeScreen = screenTrail[screenTrail.length - 1] ?? 'screen2';
  const setActiveScreen = (screen: string) => {
    setScreenTrail(trail => {
      if (screen === 'screen2') return ['screen2'];
      if (trail[trail.length - 1] === screen) return trail;
      return [...trail, screen];
    });
  };
  const goBack = () => setScreenTrail(trail => trail.length > 1 ? trail.slice(0, -1) : ['screen2']);
  useEffect(() => { window.scrollTo(0, 0); }, [activeScreen]);
  const userRole = profile.role;
  const [canManageWorkers, setCanManageWorkers] = useState(false);
  const [workerActive, setWorkerActive] = useState(profile.worker_active !== false);
  useEffect(() => {
    let alive = true;
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        if (userRole === 'supervisor') {
          const { data, error } = await supabase.from('worktalk_worker_managers')
            .select('supervisor_id').eq('supervisor_id', profile.id).maybeSingle();
          if (alive) setCanManageWorkers(!error && Boolean(data));
        } else {
          const { data, error } = await supabase.from('profiles').select('worker_active').eq('id', profile.id).single();
          if (alive && !error && data) setWorkerActive(data.worker_active);
        }
      } catch {
        if (alive && userRole === 'supervisor') setCanManageWorkers(false);
      } finally { busy = false; }
    };
    const refresh = () => void check();
    refresh();
    const timer = window.setInterval(refresh, 10000);
    document.addEventListener('visibilitychange', refresh);
    return () => { alive = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [profile.id, userRole]);
  const workerCategory = userRole === 'worker' ? profile.work_category : null;
  const visibleCategories = CATEGORIES.filter(cat => userRole === 'supervisor' || cat.id === workerCategory);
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
    setActiveScreen('categorySelection');
  };
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<WorkCategory>('elektrik'); // 'elektrik', 'pembinaan', 'paip'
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
    setFeedbackError('');
    setDeleteInstructionError('');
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
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [audioState, setAudioState] = useState<{ id: string; state: 'starting' | 'playing' | 'paused' } | null>(null);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => setVoices(synth.getVoices());
    refreshVoices();
    synth.addEventListener('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener('voiceschanged', refreshVoices);
      utteranceRef.current = null;
      synth.cancel();
    };
  }, []);
  useEffect(() => {
    utteranceRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setAudioState(null);
  }, [activeScreen, preferredLang, selectedLang]);

  // Worker Feedback Dialog State
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [deletingInstruction, setDeletingInstruction] = useState(false);
  const [deleteInstructionError, setDeleteInstructionError] = useState('');
  const receivedId = receivedInstruction?.id;
  // The detail view refreshes status so both parties see updates without navigating away.
  useEffect(() => {
    if (activeScreen !== 'screen5' || !receivedId || feedbackSaving || deletingInstruction) return;
    let active = true;
    let busy = false;
    const refreshDetail = async () => {
      if (busy) return;
      busy = true;
      try {
        const latest = await getInstructionById(receivedId);
        if (!active) return;
        if (!latest) {
          setReceivedInstruction(null);
          setScreenTrail(userRole === 'supervisor' ? ['screen2', 'history'] : ['screen2']);
          showToast(appLang === 'ms' ? 'Arahan telah dipadam atau tidak lagi tersedia.' : 'Instruction deleted or no longer available.');
          notifyChatChanged();
          return;
        }
        setReceivedInstruction(previous => previous?.id === latest.id ? latest : previous);
      } catch {
        // Keep the last confirmed record visible. The server still enforces every status transition.
      } finally { busy = false; }
    };
    void refreshDetail();
    const timer = window.setInterval(()=>void refreshDetail(), 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [activeScreen, receivedId, feedbackSaving, deletingInstruction, userRole, appLang]);

  // Search Filter for Dictionary
  const [dictSearchQuery, setDictSearchQuery] = useState('');
  const [dictCategory, setDictCategory] = useState<string>(workerCategory ?? 'semua');
  useEffect(() => {
    if (activeScreen === 'screen7') {
      utteranceRef.current = null;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setAudioState(null);
    }
  }, [dictCategory, dictSearchQuery, activeScreen]);
  // Supervisor overview uses the same database records as instruction history.
  const [dashboardInstructions, setDashboardInstructions] = useState<Instruction[]>([]);
  const [dashboardCounts, setDashboardCounts] = useState({ total: 0, pending: 0, understood: 0, need_explanation: 0 });
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState(false);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  useEffect(() => {
    if (userRole !== 'supervisor' || activeScreen !== 'screen2') return;
    let active = true;
    let busy = false;
    setDashboardLoading(true);
    setDashboardError(false);
    const loadOverview = async () => {
      if (!active || busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        const countQuery = (status?: Instruction['status']) => {
          const query = supabase.from('instructions')
              .select('id', { count: 'exact', head: true }).eq('supervisor_id', profile.id);
          return status ? query.eq('status', status) : query;
        };
        const [total, pending, understood, explanation, recent] = await Promise.all([
          countQuery(), countQuery('pending'), countQuery('understood'), countQuery('need_explanation'),
          supabase.from('instructions').select('*').eq('supervisor_id', profile.id)
              .order('created_at', { ascending: false }).limit(4)
        ]);
        if (total.error || pending.error || understood.error || explanation.error || recent.error) {
          throw new Error('Dashboard query failed');
        }
        if (active) {
          setDashboardCounts({
            total: total.count ?? 0,
            pending: pending.count ?? 0,
            understood: understood.count ?? 0,
            need_explanation: explanation.count ?? 0,
          });
          setDashboardInstructions((recent.data ?? []) as Instruction[]);
          setDashboardError(false);
        }
      } catch {
        if (active) setDashboardError(true);
      } finally {
        busy = false;
        if (active) setDashboardLoading(false);
      }
    };
    const refresh = () => void loadOverview();
    refresh();
    const timer = window.setInterval(refresh, 6000);
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [userRole, profile.id, activeScreen, dashboardRefresh]);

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
  const stopAudio = () => {
    utteranceRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setAudioState(null);
  };
  const speakText = (id: string, text: string, language: WorkerLanguage) => {
    const voice = findVoice(language);
    if (!text.trim()) return;
    if (!voice || !('speechSynthesis' in window)) {
      showToast(unavailableAudio);
      return;
    }
    const synth = window.speechSynthesis;
    if (audioState?.id === id && utteranceRef.current) {
      if (audioState.state === 'playing') {
        synth.pause();
        if (synth.paused) setAudioState({ id, state: 'paused' });
      } else if (audioState.state === 'paused') {
        synth.resume();
        if (!synth.paused) setAudioState({ id, state: 'playing' });
      }
      return;
    }
    stopAudio();
    // Resume the synthesis queue if a previous utterance was paused.
    if (synth.paused) synth.resume();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.85;
    utteranceRef.current = utterance;
    setAudioState({ id, state: 'starting' });
    const mark = (state: 'playing' | 'paused') => {
      if (utteranceRef.current === utterance) setAudioState({ id, state });
    };
    const finish = () => {
      if (utteranceRef.current !== utterance) return false;
      utteranceRef.current = null;
      setAudioState(null);
      return true;
    };
    utterance.onstart = () => mark('playing');
    utterance.onpause = () => mark('paused');
    utterance.onresume = () => mark('playing');
    utterance.onend = () => { finish(); };
    utterance.onerror = (event) => {
      if (finish() && event.error !== 'canceled' && event.error !== 'interrupted') {
        showToast(appLang === 'ms' ? 'Audio gagal dimainkan.' : 'Unable to play audio.');
      }
    };
    try {
      synth.speak(utterance);
    } catch {
      finish();
      showToast(appLang === 'ms' ? 'Audio gagal dimainkan.' : 'Unable to play audio.');
    }
  };
  const audioButton = (id: string, text: string, language: WorkerLanguage, className: string, label: string) => {
    const available = Boolean(findVoice(language));
    const state = audioState?.id === id ? audioState.state : null;
    const action = !available ? unavailableAudio :
        state === 'starting' ? local('Memulakan audio…','Starting audio…') :
        state === 'playing' ? local('Jeda audio','Pause audio') :
        state === 'paused' ? local('Sambung audio','Resume audio') : label;
    const AudioIcon = !available ? VolumeX : state === 'starting' ? Loader2 : state === 'playing' ? Pause : state === 'paused' ? Play : Volume2;
    return <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={!available || !text.trim() || state === 'starting'} title={action}
              className={className + ' flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed'}
              onClick={() => speakText(id, text, language)}>
        <AudioIcon size={20} className={state === 'starting' ? 'animate-spin' : ''}/>
        <span>{action}</span>
      </button>
      {state && <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <span role="status" className="text-xs font-semibold text-blue-700">
          {state === 'starting' ? local('Memulakan…','Starting…') : state === 'paused' ? local('Audio dijeda','Audio paused') : local('Audio sedang dimainkan','Audio is playing')}
        </span>
        <button type="button" onClick={stopAudio} className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700">
          <Square size={14}/> {local('Henti','Stop')}
        </button>
      </div>}
    </div>;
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
    if (selectedWorker.work_category !== category) {
      setSendError(local('Bidang pekerja tidak sepadan.', 'Worker category does not match.'));
      return;
    }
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
      setSendError(message.includes('Worker is inactive') ? 'worker-inactive' : message);
    } finally {
      setIsSending(false);
    }
  };

  // Feedback is terminal once understood; the SQL trigger enforces this too.
  const handleWorkerConfirmation = async (status: InstructionStatus) => {
    if (userRole !== 'worker' || !receivedInstruction || receivedInstruction.status === 'understood' || feedbackSaving) return;
    if (status === receivedInstruction.status) return;
    if (status === 'understood' && !window.confirm(local('Adakah anda benar-benar memahami arahan ini? Status tidak boleh ditukar selepas disahkan.', 'Do you fully understand this instruction? The status cannot be changed after confirmation.'))) return;
    setFeedbackSaving(true);
    setFeedbackError('');
    try {
      const updated = await updateInstructionStatus(receivedInstruction.id, status);
      setReceivedInstruction(updated);
      showToast(local('Maklum balas berjaya disimpan.', 'Feedback saved successfully.'));
    } catch {
      setFeedbackError(local('Maklum balas gagal disimpan. Semak status atau cuba lagi.', 'Unable to save feedback. Check the status or try again.'));
    } finally {
      setFeedbackSaving(false);
    }
  };
  const handleDeleteInstruction = async () => {
    if (userRole !== 'supervisor' || !receivedInstruction || receivedInstruction.supervisor_id !== profile.id || deletingInstruction) return;
    if (!window.confirm(deleteInstructionConfirmation(appLang === 'ms'))) return;
    setDeletingInstruction(true);
    setDeleteInstructionError('');
    try {
      await deleteInstruction(receivedInstruction.id);
      setReceivedInstruction(null);
      setScreenTrail(['screen2', 'history']);
      setDashboardRefresh(n => n + 1);
      notifyChatChanged();
      showToast(local('Arahan berjaya dipadam untuk kedua-dua pihak.', 'Instruction deleted for both parties.'));
    } catch (err) {
      console.error('Unable to delete instruction', err);
      setDeleteInstructionError(local('Gagal memadam arahan. Sila cuba lagi atau muat semula.', 'Unable to delete instruction. Please try again or refresh.'));
    } finally {
      setDeletingInstruction(false);
    }
  };
  const currentLangObj = LANGUAGES.find(l => l.id === preferredLang) ?? LANGUAGES[0]!;

  const panel = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm';
  const primary = 'rounded-xl bg-[#2563EB] px-5 py-3 font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-50';
  const secondary = 'rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold hover:bg-slate-50 transition-colors';
  const goHome = () => setActiveScreen('screen2');
  const nav = [
    { id: 'screen2', label: t(userRole === 'worker' ? 'inbox' : 'home'), icon: Home },
    ...(userRole === 'supervisor' ? [{ id: 'history', label: t('instructionHistory'), icon: ListOrdered }] : []),
    { id: 'chat', label: appLang === 'ms' ? 'Perbualan' : 'Chats', icon: MessageCircle },
    ...(userRole === 'supervisor' && canManageWorkers ? [{ id: 'manageWorkers', label: appLang === 'ms' ? 'Urus pekerja' : 'Manage workers', icon: Users }] : []),
    { id: 'screen7', label: t('visualDictionary'), icon: BookOpen },
    { id: 'screen1', label: t('settings'), icon: Languages },
  ];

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
  const local = (ms: string, en: string) => appLang === 'ms' ? ms : en;
  const openDictionary = (category = 'semua') => {
    setDictSearchQuery('');
    setDictCategory(workerCategory ?? category);
    setActiveScreen('screen7');
  };
  const dictionaryResults = DICTIONARY_ITEMS.filter(item =>
      (userRole === 'supervisor' || item.category === workerCategory)
      && (dictCategory === 'semua' || item.category === dictCategory)
      && [item.termMs, item.termEng, item.dialect, item.translations[preferredLang]]
          .some(value => value.toLowerCase().includes(dictSearchQuery.trim().toLowerCase())));
  const stats = [
    { label: local('Jumlah arahan', 'Total instructions'), count: dashboardCounts.total, Icon: ClipboardList, color: 'text-blue-700 bg-blue-50' },
    { label: statusLabel('pending'), count: dashboardCounts.pending, Icon: Clock3, color: 'text-amber-700 bg-amber-50' },
    { label: statusLabel('understood'), count: dashboardCounts.understood, Icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-50' },
    { label: statusLabel('need_explanation'), count: dashboardCounts.need_explanation, Icon: AlertCircle, color: 'text-red-700 bg-red-50' }
  ];
  const categoryColor = (id: string) => id === 'elektrik' ? 'bg-amber-50 text-amber-800 border-amber-100' : id === 'pembinaan' ? 'bg-blue-50 text-blue-800 border-blue-100' : 'bg-teal-50 text-teal-800 border-teal-100';
  const statusColor = (status: Instruction['status']) => status === 'pending' ? 'bg-amber-100 text-amber-800' : status === 'understood' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800';
  const hasExplanation = Boolean(receivedInstruction?.explanation_requested || receivedInstruction?.status === 'need_explanation');
  const heroImage = import.meta.env.BASE_URL + 'images/worktalk-team.webp';

  return (
      <div className="min-h-screen flex flex-col bg-[#F3F6FA] text-[#142B45] font-sans">
        <header className="sticky top-0 z-30 bg-[#142B45] text-white shadow-md border-b-4 border-amber-400">
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-3 px-4 sm:px-8 py-3.5">
            <button disabled={isProcessing || isSending || feedbackSaving || deletingInstruction} onClick={goHome} className="flex items-center gap-3 text-left">
              <span className="rounded-xl bg-amber-400 text-[#142B45] p-2.5 shadow-sm"><MessageSquareCode size={24}/></span>
              <span><span className="block font-extrabold text-lg leading-tight">WorkTalk <span className="text-amber-400">Visual</span></span><span className="block text-[11px] text-slate-300">{local('Komunikasi di tapak kerja','Worksite communication')}</span></span>
            </button>
            <div className="flex items-center gap-2 sm:gap-3">
              <button type="button" disabled={isProcessing || isSending || feedbackSaving || deletingInstruction} onClick={()=>setActiveScreen('chat')} className="relative rounded-xl border border-white/20 bg-white/10 p-2.5 hover:bg-white/20 disabled:opacity-50" aria-label={local('Notifikasi mesej','Message notifications') + (unreadTotal > 0 ? ': ' + unreadTotal : '')} title={local('Notifikasi mesej','Message notifications')}>
                <Bell size={21}/>{unreadTotal > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1.5 min-w-5 h-5 leading-5 text-[10px] font-bold text-white">{badgeText}</span>}
              </button>
              <LanguageSwitcher/><UserProfile/>
            </div>
          </div>
        </header>
        <div className="w-full flex-1 md:grid md:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="hidden md:block bg-[#C5D3E3] border-r border-[#B2C3D6] px-4 py-7">
            <div className="sticky top-28 w-full space-y-3">
              <div className="w-full px-4 pt-1 pb-5 border-b border-[#AABBD0]">
                <p className="text-xs font-semibold text-slate-500">{t(userRole === 'supervisor' ? 'supervisor' : 'worker')}</p>
                <p className="font-bold mt-1 break-words">{profile.full_name || t(userRole === 'supervisor' ? 'supervisor' : 'worker')}</p>{userRole === 'worker' && <p className="text-xs font-semibold text-blue-700 mt-2">{categoryName(profile.work_category, appLang)}</p>}
              </div>
              <nav aria-label={local('Navigasi utama','Main navigation')} className="space-y-1.5">
                {nav.map(({id,label,icon:Icon}) => <button key={id} disabled={isProcessing || isSending || feedbackSaving || deletingInstruction} aria-current={activeScreen===id?'page':undefined} onClick={() => setActiveScreen(id)} className={`w-full flex items-center gap-3 rounded-xl px-4 py-3.5 text-left text-sm font-semibold transition-colors ${activeScreen===id?'bg-[#142B45] text-white shadow-sm border-l-4 border-amber-400':'text-[#142B45] hover:bg-white/70 border-l-4 border-transparent'}`}><Icon size={20} className={activeScreen===id?'text-amber-400 shrink-0':'shrink-0'}/><span className="flex-1">{label}</span>{id==='chat' && unreadTotal > 0 && <span className="rounded-full bg-red-600 text-white text-[11px] font-bold min-w-6 px-1.5 py-1 text-center" aria-label={local('Belum dibaca','Unread') + ': ' + unreadTotal}>{badgeText}</span>}</button>)}
              </nav>
              <button onClick={()=>setActiveScreen('screen1')} disabled={isProcessing || isSending || feedbackSaving || deletingInstruction} className="w-full text-left border-t border-[#AABBD0] px-4 py-5 flex items-center gap-3 hover:bg-white/30 transition-colors">
                <span className="text-2xl">{currentLangObj.flag}</span>
                <span className="min-w-0"><span className="block text-xs text-slate-500">{t('preferredLanguage')}</span><span className="block text-sm font-bold">{languageName(preferredLang)}</span></span>
              </button>
            </div>
          </aside>
          <main className="min-w-0 w-full space-y-6 px-4 sm:px-8 pt-7 pb-24 md:pb-8">
            {activeScreen !== 'screen2' && activeScreen !== 'workerSelection' && <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-[#142B45] shadow-sm hover:bg-slate-100 disabled:opacity-50" disabled={isProcessing || isSending || feedbackSaving || deletingInstruction} onClick={goBack}><ArrowLeft size={18}/>{t('back')}</button>}
            {activeScreen !== 'chat' && unreadTotal > 0 && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 border border-blue-200 p-4 text-blue-900">
              <div className="flex min-w-0 items-center gap-3"><Bell size={21} className="shrink-0"/><div><p className="font-bold text-sm">{unreadTotal} {local('mesej belum dibaca','unread messages')}</p>{unreadCallbacks > 0 && <p className="text-xs mt-1">{unreadCallbacks} {local('permintaan panggilan semula','callback requests')}</p>}</div></div>
              <button type="button" disabled={isProcessing || isSending || feedbackSaving || deletingInstruction} onClick={()=>setActiveScreen('chat')} className="text-sm text-blue-700 font-bold disabled:opacity-50">{local('Buka perbualan','Open chats')}</button>
            </div>}
            {activeScreen === 'chat' && unreadError && <p role="alert" className="text-sm rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">{local('Bilangan mesej belum dapat dimuatkan.','Unread counts could not be loaded.')}</p>}
            {toastMessage && <div role="status" className="rounded-xl bg-[#142B45] text-white p-4 border-l-4 border-amber-400 shadow-sm">{toastMessage}</div>}
            {activeScreen === 'screen2' && userRole === 'worker' && !workerActive && <div role="status" className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 p-4"><p className="font-bold">{local('Status pekerja: Tidak aktif','Worker status: Inactive')}</p><p className="text-sm mt-1">{local('Anda tidak akan menerima arahan baharu. Sejarah arahan masih tersedia.','You will not receive new instructions. Your instruction history remains available.')}</p></div>}
            {activeScreen === 'screen2' && <>
              <section className="overflow-hidden rounded-3xl bg-[#142B45] text-white shadow-lg grid sm:grid-cols-[1.25fr_1fr]">
                <div className="relative z-10 p-6 sm:p-8 flex flex-col items-start justify-center">
                  <p className="inline-flex items-center rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-300">{t(userRole==='supervisor'?'supervisor':'worker')}</p>
                  <h1 className="text-2xl sm:text-3xl xl:text-4xl font-extrabold leading-tight mt-4 break-words">{t('welcome')}, {profile.full_name || t(userRole==='supervisor'?'supervisor':'worker')}!</h1>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed mt-3 max-w-md">{userRole==='supervisor' ? local('Sampaikan arahan dengan jelas melalui terjemahan dan rujukan visual.','Communicate clearly with translated instructions and visual references.') : local('Semak arahan daripada penyelia dan fahami istilah kerja dalam bahasa pilihan anda.','Review instructions from supervisors and explore work terms in your preferred language.')}</p>
                  {userRole==='supervisor' ? <button onClick={startInstruction} className="mt-6 rounded-xl bg-amber-400 px-5 py-3.5 text-[#142B45] font-bold flex items-center gap-2 hover:bg-amber-300 transition-colors"><Send size={18}/>{t('newInstruction')}<ArrowRight size={18}/></button> : <button onClick={()=>document.getElementById('worker-inbox')?.scrollIntoView({behavior:'smooth',block:'start'})} className="mt-6 rounded-xl bg-amber-400 px-5 py-3.5 text-[#142B45] font-bold flex items-center gap-2 hover:bg-amber-300"><Inbox size={19}/>{t('inbox')}<ArrowRight size={18}/></button>}
                </div>
                <div className="relative min-h-40 sm:min-h-64 bg-[#1D3B5F] overflow-hidden">
                  <img src={heroImage} alt={local('Dua pekerja meneliti tablet di tapak pembinaan','Two workers reviewing a tablet at a construction site')} className="absolute inset-0 w-full h-full object-cover object-center"/>
                </div>
              </section>
              {userRole==='supervisor' ? <>
                <section aria-label={local('Ringkasan arahan','Instruction overview')} className="space-y-3">
                  <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{local('Ringkasan arahan','Instruction overview')}</h2><button disabled={dashboardLoading} onClick={()=>setDashboardRefresh(v=>v+1)} aria-label={t('refresh')} title={t('refresh')} className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-slate-200 text-blue-700 hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={17} className={dashboardLoading?'animate-spin':''}/><span className="hidden sm:inline text-xs font-semibold">{t('refresh')}</span></button></div>
                  {dashboardError && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-xl p-3">{local('Ringkasan gagal dimuatkan. Cuba muat semula.','Could not load your overview. Try refreshing.')}</p>}
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                    {stats.map(({label,count,Icon,color})=><div key={label} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm"><div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}><Icon size={21}/></div><p className="text-2xl sm:text-3xl font-extrabold mt-3 tabular-nums">{dashboardLoading||dashboardError?'—':count}</p><p className="text-xs sm:text-sm text-slate-600 mt-1">{label}</p></div>)}
                  </div>
                </section>
                <section className="space-y-3">
                  <h2 className="text-xl font-bold">{local('Akses pantas','Quick access')}</h2>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <button className={panel+' flex items-center gap-4 text-left hover:border-blue-400 transition-colors'} onClick={()=>setActiveScreen('history')}><span className="bg-blue-100 text-blue-700 rounded-2xl p-3 shrink-0"><ListOrdered size={24}/></span><span className="flex-1"><span className="block font-bold">{t('instructionHistory')}</span><span className="block text-sm text-slate-500 mt-1">{local('Semak arahan dan maklum balas','Review instructions and feedback')}</span></span><ChevronRight size={20} className="shrink-0 text-slate-400"/></button>
                    <button className={panel+' flex items-center gap-4 text-left hover:border-amber-400 transition-colors'} onClick={()=>openDictionary()}><span className="bg-amber-100 text-amber-800 rounded-2xl p-3 shrink-0"><BookOpen size={24}/></span><span className="flex-1"><span className="block font-bold">{t('visualDictionary')}</span><span className="block text-sm text-slate-500 mt-1">{local('Cari istilah dan rujukan visual','Find terms and visual references')}</span></span><ChevronRight size={20} className="shrink-0 text-slate-400"/></button>
                  </div>
                </section>
                <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5"><h2 className="text-xl font-bold">{local('Arahan terkini','Recent instructions')}</h2><button onClick={()=>setActiveScreen('history')} className="text-sm font-bold text-blue-700 flex items-center gap-1">{local('Lihat semua','View all')}<ChevronRight size={16}/></button></div>
                  {dashboardLoading ? <p role="status" className="p-5 text-sm text-slate-500">{t('loading')}</p> : dashboardError ? null : dashboardInstructions.length===0 ? <div className="py-8 px-5 text-center"><Inbox className="mx-auto text-slate-400" size={32}/><p className="mt-3 text-sm font-semibold">{local('Belum ada arahan dihantar','No instructions sent yet')}</p><button onClick={startInstruction} className="text-sm font-bold text-blue-700 mt-3">{t('newInstruction')} →</button></div> : dashboardInstructions.slice(0,4).map(instruction=>{
                    const category=CATEGORIES.find(c=>c.id===instruction.category);
                    const CatIcon=category?.icon ?? ClipboardList;
                    return <button key={instruction.id} onClick={()=>openReceivedInstruction(instruction)} className="w-full flex items-start sm:items-center gap-3 p-4 sm:px-5 text-left border-b last:border-b-0 border-slate-100 hover:bg-slate-50">
                      <span className={`rounded-xl p-2.5 border shrink-0 ${categoryColor(instruction.category)}`}><CatIcon size={21}/></span><span className="min-w-0 flex-1"><span className="font-semibold block line-clamp-2 text-sm">{instruction.original_text}</span><span className="text-xs text-slate-500 mt-1 block">{category?.name[appLang]} · {new Date(instruction.created_at).toLocaleDateString(appLang==='ms'?'ms-MY':'en-MY')}</span></span><span className={`rounded-full text-[11px] font-bold px-2.5 py-1.5 max-w-[120px] text-center ${statusColor(instruction.status)}`}>{statusLabel(instruction.status)}</span><ChevronRight size={18} className="hidden sm:block shrink-0 text-slate-400"/>
                    </button>;
                  })}
                </section>
              </> : <>
                <div id="worker-inbox" className="scroll-mt-28"><WorkerInbox workerId={profile.id} category={workerCategory} onSelect={openReceivedInstruction}/></div>
                <button className={panel+' w-full flex items-center gap-4 text-left hover:border-amber-400'} onClick={()=>openDictionary()}><span className="bg-amber-100 text-amber-800 rounded-2xl p-3"><BookOpen size={25}/></span><span className="flex-1"><span className="block font-bold">{t('visualDictionary')}</span><span className="block mt-1 text-sm text-slate-500">{local('Kenali istilah dalam bahasa pilihan anda','Explore terms in your preferred language')}</span></span><ChevronRight className="text-slate-400" size={21}/></button>
              </>}
              <section className="space-y-3">
                <h2 className="text-xl font-bold">{userRole === 'worker' ? local('Bidang kerja anda','Your work category') : local('Kategori kerja','Work categories')}</h2>
                <div className={userRole === 'worker' ? 'grid gap-3' : 'grid sm:grid-cols-3 gap-3'}>
                  {visibleCategories.map(cat=><button key={cat.id} className={`rounded-2xl border p-4 text-left hover:shadow-sm hover:-translate-y-0.5 transition-all ${categoryColor(cat.id)}`} onClick={()=>openDictionary(cat.id)}><span className="flex items-center justify-between"><cat.icon size={25}/><ChevronRight size={18}/></span><span className="block font-bold mt-3">{cat.name[appLang]}</span><span className="block text-xs mt-1">{DICTIONARY_ITEMS.filter(i=>i.category===cat.id).length} {local('istilah visual','visual terms')}</span></button>)}
                </div>
              </section>
            </>}
            {activeScreen === 'manageWorkers' && userRole === 'supervisor' && (canManageWorkers ? <ManageWorkers/> : <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-800">{local('Akses pengurusan pekerja tidak tersedia.','Worker management access is unavailable.')}</p>)}
            {activeScreen === 'chat' && <ChatInbox profile={profile} unread={unread} contacts={contacts} contactsLoading={contactsLoading} contactsError={contactsError} onOpenInstruction={openReceivedInstruction}/>}
            {activeScreen==='history' && userRole==='supervisor' && <SupervisorHistory supervisorId={profile.id} onSelect={openReceivedInstruction}/>}
            {activeScreen==='categorySelection' && userRole==='supervisor' && <>
              <h1 className="text-2xl sm:text-3xl font-bold">{local('Pilih bidang tugasan','Choose work category')}</h1>
              <p className="text-sm text-slate-600">{local('Pekerja yang berdaftar dalam bidang ini akan dipaparkan selepas anda memilih kategori.', 'Registered workers in this category will appear after you select it.')}</p>
              <div className="grid sm:grid-cols-3 gap-3">
                {CATEGORIES.map(cat=><button type="button" key={cat.id} onClick={()=>{setSelectedCategory(cat.id);setSelectedWorker(null);setInputText('');setActiveScreen('workerSelection');}} className={`rounded-2xl border p-5 text-left hover:shadow-md transition ${categoryColor(cat.id)}`}><cat.icon size={32}/><span className="block text-lg font-bold mt-4">{cat.name[appLang]}</span><span className="inline-flex items-center gap-1 mt-3 text-sm font-semibold">{local('Pilih pekerja','Select worker')}<ArrowRight size={18}/></span></button>)}
              </div>
            </>}
            {activeScreen==='workerSelection' && userRole==='supervisor' && <WorkerSelection key={selectedCategory} category={selectedCategory} onBack={goBack} onSelect={(worker)=>{setSelectedWorker(worker);setActiveScreen('screen3');}}/>}
            {activeScreen==='screen3' && userRole==='supervisor' && selectedWorker && <>
              <h1 className="text-2xl font-bold">{t('newInstruction')}</h1>
              <section className={panel+' space-y-5'}>
                <div className="flex items-center justify-between gap-3"><div><p className="text-sm text-slate-500">{t('recipient')}</p><strong>{selectedWorker.full_name}</strong><p className="text-sm">{languageName(selectedWorker.preferred_language)}</p></div><button className={secondary} disabled={isProcessing} onClick={()=>{setSelectedWorker(null);setInputText('');setScreenTrail(['screen2','categorySelection','workerSelection']);}}>{t('change')}</button></div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"><div><h2 className="text-xs text-slate-500">{t('category')}</h2><p className="font-bold">{categoryName(selectedCategory, appLang)}</p></div><button type="button" className="text-sm font-bold text-blue-700" disabled={isProcessing} onClick={()=>{setSelectedWorker(null);setInputText('');setScreenTrail(['screen2','categorySelection']);}}>{t('change')}</button></div>
                <label className="block font-semibold" htmlFor="instruction">{t('enterInstruction')}</label><textarea id="instruction" disabled={isProcessing} value={inputText} onChange={e=>setInputText(e.target.value)} placeholder={t('instructionPlaceholder')} className="w-full min-h-32 rounded-xl border border-slate-300 p-4 text-base"/>
                <button className={secondary+' flex items-center gap-2'} disabled={isProcessing} onClick={handleMicToggle}>{isListening?<MicOff size={18}/>:<Mic size={18}/>} {t(isListening?'recording':'recordVoice')}</button>
                <details><summary className="cursor-pointer text-sm font-semibold">{t('exampleInstructions')}</summary><div className="mt-2 space-y-2">{categoryPresets.map(p=><button key={p.id} className="block w-full text-left rounded-lg bg-slate-50 p-3 text-sm" disabled={isProcessing} onClick={()=>setInputText(p.original)}>{p.original}</button>)}</div></details>
                <p className="text-xs text-slate-500">{appLang==='ms'?'Teks dihantar kepada MyMemory. Jangan masukkan maklumat sulit.':'Text is sent to MyMemory. Do not enter confidential information.'}</p>
                {translationError && <p role="alert" className="text-red-700 text-sm">{translationError==='length' ? (appLang==='ms'?'Arahan terlalu panjang. Had 500 bait.':'Instruction is too long. Limit: 500 bytes.') : (appLang==='ms'?'Terjemahan gagal. Semak sambungan atau kuota dan cuba lagi.':'Translation failed. Check your connection or quota and try again.')}</p>}
                <button disabled={!inputText.trim()||isProcessing||isListening} className={primary+' w-full'} onClick={()=>void interpretCustomText(inputText)}>{t(isProcessing?'translating':'translateInstruction')}</button>
              </section>
            </>}
            {activeScreen==='screen4' && userRole==='supervisor' && selectedWorker && <>
              <h1 className="text-2xl font-bold">{t('reviewInstruction')}</h1>
              <section className={panel+' space-y-5'}><div><p className="text-sm text-slate-500">{t('originalInstruction')}</p><p className="text-lg">{selectedInstruction.original}</p></div><div className="rounded-xl bg-blue-50 p-4"><p className="text-sm font-semibold text-blue-700">{t('translation')} · {languageName(selectedLang)}</p><p className="text-xl mt-2">{selectedInstruction.translations[selectedLang] || t('translationUnavailable')}</p>{selectedInstruction.translations[selectedLang] && audioButton('review-'+selectedInstruction.id, selectedInstruction.translations[selectedLang], selectedLang, 'mt-3 text-blue-700 text-sm', t('playAudio'))}</div>
                {selectedInstruction.translations[selectedLang] && <TranslationReview text={selectedInstruction.translations[selectedLang]} source={selectedLang}/>}
                {renderVisualAssistance(selectedInstruction.original, selectedInstruction.standardMalay, selectedLang)}
                {nlpResult?.hasNegation && <p className="text-amber-800 text-sm">{t('negationWarning')}</p>}{nlpResult?.ambiguityAlerts.length ? <p className="text-amber-800 text-sm">{t('ambiguityWarning')}</p>:null}
                <p className="text-sm text-slate-600">{t('reviewReminder')}</p><p className="text-sm text-amber-800">{t('testInstruction')}</p>{sendError && <p role="alert" className="text-red-700">{sendError === 'worker-inactive' ? local('Pekerja ini tidak lagi aktif. Kembali dan pilih pekerja lain.','This worker is no longer active. Go back and select another worker.') : t('sendError')}</p>}
                <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={reviewed} disabled={isSending} onChange={e=>setReviewed(e.target.checked)}/><span>{appLang==='ms'?'Saya telah menyemak maksud dan terjemahan arahan ujian ini.':'I have reviewed the meaning and translation of this test instruction.'}</span></label>
                <button className={primary+' w-full'} disabled={isSending||!reviewed||!selectedInstruction.translations[selectedLang]} onClick={()=>void handleConfirmAndSend()}>{t(isSending?'sending':'confirmAndSend')}</button></section>
            </>}
            {activeScreen==='screen5' && receivedInstruction && <>
              <h1 className="text-2xl font-bold">{t('instruction')}</h1>
              <section className={panel+' space-y-4'}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${statusColor(receivedInstruction.status)}`}>{statusLabel(receivedInstruction.status)}</span>
                  {receivedInstruction.understood_at && <span className="text-xs text-slate-500">{local('Disahkan','Confirmed')}: {new Date(receivedInstruction.understood_at).toLocaleString(appLang==='ms'?'ms-MY':'en-MY')}</span>}
                </div>
                <div className="rounded-xl bg-blue-50 p-6">
                  <p className="text-sm text-blue-700">{languageName(selectedLang)}</p>
                  <p className="text-2xl font-semibold mt-2" lang={selectedLang}>{receivedInstruction.translated_text}</p>
                  {audioButton('received-'+receivedInstruction.id, receivedInstruction.translated_text, receivedInstruction.target_language, primary+' mt-5', t('listenInstruction'))}
                </div>
                {userRole==='supervisor' && <><div>
                  <p className="text-sm text-slate-500">{t('originalInstruction')}</p>
                  <p>{receivedInstruction.original_text}</p>
                </div><TranslationReview text={receivedInstruction.translated_text} source={receivedInstruction.target_language}/></>}
                {renderVisualAssistance(receivedInstruction.original_text, receivedInstruction.standard_malay, receivedInstruction.target_language)}

                {receivedInstruction.status==='understood' && <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800"><Lock size={21}/><span className="font-semibold text-sm">{local('Arahan telah difahami. Status dikunci.','Instruction understood. Status locked.')}</span></div>}
                {userRole==='worker' && receivedInstruction.status!=='understood' && !hasExplanation && <>
                  <button className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white font-bold p-4 disabled:opacity-50" disabled={feedbackSaving} onClick={()=>void handleWorkerConfirmation('understood')}><CheckCircle2 size={21}/>{t('understand')}</button>
                  <button className={secondary+' w-full flex items-center justify-center gap-2'} disabled={feedbackSaving} onClick={()=>void handleWorkerConfirmation('need_explanation')}><AlertCircle size={19}/>{t('needExplanation')}</button>
                </>}
                {feedbackError && <p role="alert" className="text-red-700 text-sm">{feedbackError}</p>}
              </section>
              {userRole === 'supervisor' && receivedInstruction.supervisor_id === profile.id && <section className={panel+' space-y-3'}>
                <button type="button" disabled={deletingInstruction} onClick={()=>void handleDeleteInstruction()} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold px-5 py-3 hover:bg-red-100 disabled:opacity-50">
                  {deletingInstruction ? <Loader2 size={19} className="animate-spin"/> : <Trash2 size={19}/>}
                  {deletingInstruction ? local('Memadam…','Deleting…') : local('Padam arahan','Delete instruction')}
                </button>
                {deleteInstructionError && <p role="alert" className="text-sm text-red-700">{deleteInstructionError}</p>}
              </section>}
              {hasExplanation && <InstructionChat key={receivedInstruction.id} instruction={receivedInstruction} userId={profile.id}/>}
              {userRole==='worker' && hasExplanation && receivedInstruction.status!=='understood' && <section className={panel+' space-y-3'}>
                <h2 className="font-extrabold text-lg">{local('Adakah masalah telah diselesaikan?','Has your issue been resolved?')}</h2>
                <p className="text-sm text-slate-600">{local('Sahkan hanya selepas anda benar-benar memahami arahan.','Confirm only when you fully understand the instruction.')}</p>
                <button type="button" onClick={()=>void handleWorkerConfirmation('understood')} disabled={feedbackSaving} className="w-full rounded-xl bg-teal-700 text-white font-bold py-3.5 flex items-center justify-center gap-2 disabled:opacity-50"><CheckCircle2 size={20}/>{local('Ya, sudah selesai','Yes, resolved')}</button>
                {receivedInstruction.status === 'need_explanation' ? <button type="button" onClick={()=>void handleWorkerConfirmation('pending')} disabled={feedbackSaving} className="w-full rounded-xl border border-amber-300 bg-amber-50 text-amber-800 font-bold py-3.5 flex items-center justify-center gap-2 disabled:opacity-50"><Clock3 size={20}/>{local('Belum selesai — kembali ke Menunggu','Not resolved — return to Pending')}</button> : <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 space-y-2">
                  <p>{local('Status: Menunggu. Teruskan perbualan jika perlu.','Status: Pending. Continue the conversation if needed.')}</p>
                  <button type="button" onClick={()=>void handleWorkerConfirmation('need_explanation')} disabled={feedbackSaving} className="text-sm font-bold underline">{local('Minta penjelasan sekali lagi','Request explanation again')}</button>
                </div>}
              </section>}
            </>}
            {activeScreen==='screen1' && <>
              <h1 className="text-2xl font-bold">{t('settings')}</h1>
              <section className={panel+' space-y-4'}>
                <h2 className="font-semibold">{t('preferredLanguage')}</h2>
                <div className="grid sm:grid-cols-2 gap-2">{LANGUAGES.map(l=><button key={l.id} disabled={savingLanguage} aria-pressed={preferredLang===l.id} onClick={()=>void saveLanguage(l.id)} className={secondary+ (preferredLang===l.id?' ring-2 ring-blue-600':'')}>{l.flag} {languageName(l.id)} · {l.native}</button>)}</div>
              </section>
              {userRole==='worker' && <section className={panel+' space-y-2'}><h2 className="font-bold">{local('Bidang pekerjaan','Work specialisation')}</h2><p className="font-semibold text-blue-700">{categoryName(profile.work_category, appLang)}</p><p className="text-sm text-slate-500">{local('Bidang ini ditetapkan pada akaun anda.','This work category is assigned to your account.')}</p></section>}
              {userRole==='supervisor' && canManageWorkers && <button type="button" className={panel+' md:hidden w-full text-left flex items-center gap-3 font-bold'} onClick={()=>setActiveScreen('manageWorkers')}><Users size={21} className="text-blue-700"/>{local('Urus pekerja','Manage workers')}<ChevronRight size={18} className="ml-auto"/></button>}
              {userRole==='supervisor' && <SupervisorContact supervisorId={profile.id}/>}
              {userRole==='worker' && <WorkerContact workerId={profile.id}/>}
            </>}
            {activeScreen==='screen7' && <>
              <section className="rounded-3xl bg-[#142B45] text-white p-6 sm:p-8 flex items-center justify-between gap-4">
                <div className="min-w-0"><p className="text-amber-300 text-sm font-semibold flex items-center gap-2"><BookOpen size={18}/>{local('Rujukan istilah teknikal','Technical reference')}</p><h1 className="text-2xl sm:text-3xl font-extrabold mt-3">{t('visualDictionary')}</h1><p className="mt-2 text-sm text-slate-200 max-w-xl">{local('Cari peralatan dan bahan mengikut kategori kerja serta lihat terjemahan dalam bahasa pilihan anda.','Explore tools and materials by work category and see translations in your preferred language.')}</p></div>
                <span className="hidden sm:flex bg-white/10 border border-white/20 p-4 rounded-2xl shrink-0"><BookOpen size={45} className="text-amber-300"/></span>
              </section>
              <section className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="text-2xl">{currentLangObj.flag}</span><div><p className="text-xs text-slate-500">{t('preferredLanguage')}</p><p className="font-bold">{languageName(preferredLang)}</p></div></div><button onClick={()=>setActiveScreen('screen1')} className="text-blue-700 text-sm font-bold flex items-center gap-1">{t('change')}<ChevronRight size={16}/></button></div>
                <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-blue-500"><Search size={22} className="text-slate-400 shrink-0"/><input aria-label={t('searchDictionary')} value={dictSearchQuery} onChange={e=>setDictSearchQuery(e.target.value)} placeholder={t('searchDictionary')} className="min-w-0 w-full bg-transparent outline-none text-base"/>{dictSearchQuery && <button type="button" onClick={()=>setDictSearchQuery('')} className="shrink-0 text-xs font-bold text-blue-700">{local('Kosongkan','Clear')}</button>}</label>
                <div className="flex flex-wrap gap-2">
                  {userRole === 'supervisor' && <button aria-pressed={dictCategory==='semua'} onClick={()=>setDictCategory('semua')} className={`rounded-xl border py-2.5 px-4 text-sm font-bold ${dictCategory==='semua'?'bg-[#142B45] text-white border-[#142B45]':'bg-white border-slate-200'}`}>{t('all')}</button>}
                  {visibleCategories.map(cat=><button key={cat.id} aria-pressed={dictCategory===cat.id} onClick={()=>setDictCategory(cat.id)} className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors ${dictCategory===cat.id?'bg-[#142B45] text-white border-[#142B45]':categoryColor(cat.id)}`}><cat.icon size={17}/>{cat.name[appLang]}</button>)}
                </div>
                <p role="status" className="text-sm font-medium text-slate-600">{dictionaryResults.length} {local('istilah dijumpai','terms found')}</p>
              </section>
              {dictionaryResults.length===0 ? <div className={panel+' text-center py-10'}><Search className="mx-auto text-slate-400 mb-3" size={36}/><p className="font-bold">{local('Tiada istilah dijumpai','No terms found')}</p><p className="text-sm text-slate-500 mt-1">{local('Cuba kata kunci atau kategori lain.','Try another search term or category.')}</p></div> :
                  <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {dictionaryResults.map(item=>{
                      const category=CATEGORIES.find(c=>c.id===item.category);
                      return <article key={item.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col">
                        <div className={`relative flex items-center justify-center h-40 sm:h-44 border-b ${categoryColor(item.category)}`}>
                          <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold shadow-sm">{category?.name[appLang]}</span>
                          <TechIllustration type={item.svgType} className="w-28 h-28 sm:w-32 sm:h-32 mt-3"/>
                        </div>
                        <div className="p-4 flex flex-col gap-2 flex-1">
                          <h2 className="font-extrabold text-lg leading-tight">{appLang==='ms'?item.termMs:item.termEng}</h2>
                          <p className="text-sm text-slate-500">{appLang==='ms'?item.termEng:item.termMs}</p>
                          <div className="mt-2 bg-slate-50 rounded-xl p-3 border border-slate-100 flex-1"><p className="text-xs text-slate-500 flex items-center gap-1.5">{currentLangObj.flag} {languageName(preferredLang)}</p><p lang={preferredLang} className="text-lg font-bold break-words text-[#142B45] mt-1">{item.translations[preferredLang]}</p></div>
                          {audioButton(item.id, item.translations[preferredLang], preferredLang, 'mt-1 justify-center rounded-xl bg-blue-50 text-blue-700 px-3 py-3 text-xs font-semibold w-full', t('playAudio'))}
                        </div>
                      </article>;
                    })}
                  </div>}
            </>}

          </main>
        </div>
        <nav className="fixed bottom-0 inset-x-0 md:hidden bg-[#142B45] border-t-4 border-amber-400 shadow-lg flex justify-around p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-30">{nav.map(({id,label,icon:Icon})=><button key={id} disabled={isProcessing || isSending || feedbackSaving || deletingInstruction} onClick={()=>setActiveScreen(id)} className={`flex-1 min-w-0 flex flex-col items-center justify-center text-center gap-1 px-1 py-2 text-[10px] sm:text-xs leading-tight break-words ${activeScreen===id?'text-[#142B45] bg-amber-100 rounded-xl font-bold':'text-white hover:bg-white/10 rounded-xl'}`}><span className="relative"><Icon size={20}/>{id==='chat' && unreadTotal > 0 && <span className="absolute -top-2 -right-3 rounded-full bg-red-600 text-white text-[10px] leading-4 min-w-4 px-1 font-bold" aria-label={local('Belum dibaca','Unread') + ': ' + unreadTotal}>{badgeText}</span>}</span>{label}</button>)}</nav>
      </div>
  );
}

