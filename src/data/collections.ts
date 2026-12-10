import type { Selection } from '../lib/types';

export type CollectionItem = { sel: Selection; ar: string; en: string };
export type Collection = { id: string; ar: string; en: string; items: CollectionItem[] };

// wordStart/wordEnd index the words of the selected ayahs (the ayah-end marker counts as a word).
// English titles quote Saheeh International (quranenc.com/en/browse/english_saheeh) for the selected words.
export const COLLECTIONS: Collection[] = [
  {
    id: 'kids',
    ar: 'غرفة الأطفال',
    en: "Kids' room",
    items: [
      { sel: { surah: 20, from: 114, to: 114, wordStart: 13, wordEnd: 17 }, ar: 'وقل رب زدني علمًا', en: "My Lord, increase me in knowledge." },
      { sel: { surah: 17, from: 24, to: 24, wordStart: 6, wordEnd: 12 }, ar: 'رب ارحمهما كما ربياني صغيرًا', en: "My Lord, have mercy upon them as they brought me up [when I was] small." },
      { sel: { surah: 112, from: 1, to: 4 }, ar: 'سورة الإخلاص', en: 'Surah Al-Ikhlas' },
      { sel: { surah: 94, from: 5, to: 6 }, ar: 'فإن مع العسر يسرًا', en: "Indeed, with hardship [will be] ease." },
      { sel: { surah: 31, from: 17, to: 17, wordStart: 0, wordEnd: 11 }, ar: 'يا بني أقم الصلاة', en: "O my son, establish prayer, enjoin what is right, forbid what is wrong, and be patient over what befalls you." },
    ],
  },
  {
    id: 'home',
    ar: 'مدخل البيت',
    en: 'Home entrance',
    items: [
      { sel: { surah: 18, from: 39, to: 39, wordStart: 5, wordEnd: 11 }, ar: 'ما شاء الله لا قوة إلا بالله', en: "What Allāh willed [has occurred]; there is no power except in Allāh." },
      { sel: { surah: 15, from: 46, to: 46 }, ar: 'ادخلوها بسلام آمنين', en: "Enter it in peace, safe [and secure]." },
      { sel: { surah: 23, from: 29, to: 29 }, ar: 'رب أنزلني منزلًا مباركًا', en: "My Lord, let me land at a blessed landing place, and You are the best to accommodate [us]." },
      { sel: { surah: 12, from: 64, to: 64, wordStart: 11, wordEnd: 17 }, ar: 'فالله خير حافظًا', en: "Allāh is the best guardian, and He is the most merciful of the merciful." },
    ],
  },
  {
    id: 'dhikr',
    ar: 'ذكر وتحصين',
    en: 'Remembrance',
    items: [
      { sel: { surah: 10, from: 57, to: 57, wordStart: 2, wordEnd: 10 }, ar: 'موعظة من ربكم وشفاء لما في الصدور', en: "There has come to you instruction from your Lord and healing for what is in the breasts." },
      { sel: { surah: 2, from: 255, to: 255 }, ar: 'آية الكرسي', en: 'Ayat al-Kursi' },
      { sel: { surah: 13, from: 28, to: 28, wordStart: 6, wordEnd: 11 }, ar: 'ألا بذكر الله تطمئن القلوب', en: "Unquestionably, by the remembrance of Allāh hearts are assured." },
      { sel: { surah: 2, from: 152, to: 152, wordStart: 0, wordEnd: 1 }, ar: 'فاذكروني أذكركم', en: "So remember Me; I will remember you." },
      { sel: { surah: 113, from: 1, to: 5 }, ar: 'سورة الفلق', en: 'Surah Al-Falaq' },
      { sel: { surah: 114, from: 1, to: 6 }, ar: 'سورة الناس', en: 'Surah An-Nas' },
    ],
  },
  {
    id: 'thanks',
    ar: 'شكر وتوكل',
    en: 'Gratitude & trust',
    items: [
      { sel: { surah: 1, from: 2, to: 2 }, ar: 'الحمد لله رب العالمين', en: "[All] praise is [due] to Allāh, Lord of the worlds." },
      { sel: { surah: 14, from: 7, to: 7, wordStart: 3, wordEnd: 5 }, ar: 'لئن شكرتم لأزيدنكم', en: "If you are grateful, I will surely increase you [in favor]." },
      { sel: { surah: 65, from: 3, to: 3, wordStart: 5, wordEnd: 10 }, ar: 'ومن يتوكل على الله فهو حسبه', en: "And whoever relies upon Allāh – then He is sufficient for him." },
      { sel: { surah: 2, from: 201, to: 201, wordStart: 3, wordEnd: 14 }, ar: 'ربنا آتنا في الدنيا حسنة', en: "Our Lord, give us in this world [that which is] good and in the Hereafter [that which is] good and protect us from the punishment of the Fire." },
    ],
  },
  {
    id: 'family',
    ar: 'الأسرة',
    en: 'Family',
    items: [
      { sel: { surah: 25, from: 74, to: 74, wordStart: 2, wordEnd: 13 }, ar: 'ربنا هب لنا من أزواجنا وذرياتنا', en: "Our Lord, grant us from among our wives and offspring comfort to our eyes and make us a leader [i.e., example] for the righteous." },
      { sel: { surah: 30, from: 21, to: 21, wordStart: 10, wordEnd: 13 }, ar: 'وجعل بينكم مودة ورحمة', en: "He placed between you affection and mercy." },
      { sel: { surah: 7, from: 156, to: 156, wordStart: 17, wordEnd: 20 }, ar: 'ورحمتي وسعت كل شيء', en: "My mercy encompasses all things." },
    ],
  },
  {
    id: 'ramadan',
    ar: 'رمضان',
    en: 'Ramadan',
    items: [
      { sel: { surah: 2, from: 185, to: 185, wordStart: 0, wordEnd: 5 }, ar: 'شهر رمضان الذي أنزل فيه القرآن', en: "The month of Ramaḍān [is that] in which was revealed the Qur’ān." },
      { sel: { surah: 2, from: 183, to: 183 }, ar: 'كتب عليكم الصيام', en: 'O you who have believed, decreed upon you is fasting as it was decreed upon those before you that you may become righteous.' },
      { sel: { surah: 2, from: 186, to: 186, wordStart: 0, wordEnd: 5 }, ar: 'وإذا سألك عبادي عني فإني قريب', en: 'And when My servants ask you concerning Me – indeed I am near.' },
      { sel: { surah: 97, from: 1, to: 5 }, ar: 'سورة القدر', en: 'Surah Al-Qadr' },
    ],
  },
  {
    id: 'study',
    ar: 'المذاكرة',
    en: 'Study',
    items: [
      { sel: { surah: 96, from: 1, to: 1 }, ar: 'اقرأ باسم ربك الذي خلق', en: 'Recite in the name of your Lord who created.' },
      { sel: { surah: 20, from: 25, to: 28, wordStart: 1 }, ar: 'رب اشرح لي صدري', en: 'My Lord, expand for me my breast, and ease for me my task, and untie the knot from my tongue, that they may understand my speech.' },
      { sel: { surah: 58, from: 11, to: 11, wordStart: 17, wordEnd: 25 }, ar: 'يرفع الله الذين آمنوا منكم والذين أوتوا العلم درجات', en: 'Allāh will raise those who have believed among you and those who were given knowledge, by degrees.' },
      { sel: { surah: 39, from: 9, to: 9, wordStart: 12, wordEnd: 19 }, ar: 'قل هل يستوي الذين يعلمون والذين لا يعلمون', en: 'Say, "Are those who know equal to those who do not know?"' },
    ],
  },
  {
    id: 'calm',
    ar: 'صبر وطمأنينة',
    en: 'Patience & calm',
    items: [
      { sel: { surah: 9, from: 40, to: 40, wordStart: 18, wordEnd: 22 }, ar: 'لا تحزن إن الله معنا', en: 'Do not grieve; indeed Allāh is with us.' },
      { sel: { surah: 3, from: 173, to: 173, wordStart: 13, wordEnd: 17 }, ar: 'حسبنا الله ونعم الوكيل', en: 'Sufficient for us is Allāh, and [He is] the best Disposer of affairs.' },
      { sel: { surah: 2, from: 286, to: 286, wordStart: 0, wordEnd: 5 }, ar: 'لا يكلف الله نفسًا إلا وسعها', en: 'Allāh does not charge a soul except [with that within] its capacity.' },
      { sel: { surah: 21, from: 87, to: 87, wordStart: 14, wordEnd: 23 }, ar: 'لا إله إلا أنت سبحانك إني كنت من الظالمين', en: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.' },
    ],
  },
];

/** Well-known names people search for, beyond the curated lists. */
export const ALIASES: { sel: Selection; ar: string; en: string; names: string[] }[] = [
  { sel: { surah: 2, from: 255, to: 255 }, ar: 'آية الكرسي', en: 'Ayat al-Kursi', names: ['آية الكرسي', 'Ayat al-Kursi', 'Ayatul Kursi'] },
  { sel: { surah: 2, from: 285, to: 286 }, ar: 'خواتيم سورة البقرة', en: 'Last two ayat of Al-Baqarah', names: ['خواتيم البقرة', 'خواتيم سورة البقرة', 'آخر البقرة', 'Amana ar-Rasul'] },
  { sel: { surah: 1, from: 1, to: 7 }, ar: 'سورة الفاتحة كاملة', en: 'Al-Fatihah (whole)', names: ['الفاتحة كاملة', 'أم الكتاب', 'السبع المثاني'] },
  { sel: { surah: 1, from: 1, to: 1 }, ar: 'البسملة', en: 'Basmala', names: ['البسملة', 'بسم الله الرحمن الرحيم', 'Bismillah'] },
  { sel: { surah: 59, from: 22, to: 24 }, ar: 'خواتيم سورة الحشر', en: 'Last ayat of Al-Hashr', names: ['خواتيم الحشر', 'آخر الحشر'] },
];
