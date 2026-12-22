/**
 * CaptionLab Transliteration Engine: Devanagari to Casual Hinglish (Client ES6)
 * Features:
 * - Direct lookup for common Hindi grammatical words and expressions
 * - Rule-based phonology with Hindi schwa deletion
 * - Casual Hinglish spelling conventions ("sh", "ch", "th", "hai", "zyada")
 * - Latin script passthrough (does not corrupt words already in English/Latin)
 * - Exact punctuation preservation
 */

export const COMMON_HINGLISH_WORDS = {
  // Auxiliary & Verbs
  'है': 'hai',
  'हैं': 'hain',
  'हो': 'ho',
  'हूँ': 'hoon',
  'हूं': 'hoon',
  'था': 'tha',
  'थी': 'thi',
  'थे': 'the',
  'रहा': 'raha',
  'रही': 'rahi',
  'रहे': 'rahe',
  'गया': 'gaya',
  'गई': 'gayi',
  'गए': 'gaye',
  'कर': 'kar',
  'करना': 'karna',
  'करते': 'karte',
  'करती': 'karti',
  'करता': 'karta',
  'करके': 'karke',
  'किया': 'kiya',
  'किए': 'kiye',
  'की': 'ki',
  'के': 'ke',
  'का': 'ka',
  'को': 'ko',
  'होना': 'hona',
  'होता': 'hota',
  'होती': 'hoti',
  'होते': 'hote',
  'होके': 'hoke',
  'होकर': 'hokar',
  'सकता': 'sakta',
  'सकती': 'sakti',
  'सकते': 'sakte',
  'सका': 'saka',
  'सकी': 'saki',
  'सके': 'sake',
  'देखा': 'dekha',
  'देखी': 'dekhi',
  'देखे': 'dekhe',
  'देख': 'dekh',
  'सुना': 'suna',
  'सुनी': 'suni',
  'सुने': 'sune',
  'सुन': 'sun',
  'कहा': 'kaha',
  'कही': 'kahi',
  'कहे': 'kahe',
  'कह': 'kah',
  'बोल': 'bol',
  'बोला': 'bola',
  'बोली': 'boli',
  'बोले': 'bole',
  'मिला': 'mila',
  'मिली': 'mili',
  'मिले': 'mile',
  'मिल': 'mil',
  'लिया': 'liya',
  'लिए': 'liye',
  'ले': 'le',
  'दी': 'di',
  'दिया': 'diya',
  'दिए': 'diye',
  'दे': 'de',
  'आया': 'aaya',
  'आई': 'aayi',
  'आए': 'aaye',
  'आ': 'aa',
  'आना': 'aana',
  'जाना': 'jaana',
  'जा': 'jaa',
  'जाता': 'jaata',
  'जाती': 'jaati',
  'जाते': 'jaate',
  'चल': 'chal',
  'चला': 'chala',
  'चली': 'chali',
  'चले': 'chale',
  'लगा': 'laga',
  'लगी': 'lagi',
  'लगे': 'lage',
  'लग': 'lag',
  'बढ़ा': 'badha',
  'बढ़ी': 'badhi',
  'बढ़े': 'badhe',
  'बढ़ने': 'badhne',
  'बताई': 'batai',
  'बताऊंगी': 'bataungi',
  'बताया': 'bataya',
  'बताओ': 'batao',
  'पूछा': 'pucha',
  'खोल': 'khol',
  'पहन': 'pahan',
  'निकाल': 'nikal',
  'निकालके': 'nikalke',
  'रह': 'rah',
  'लो': 'lo',
  'ली': 'li',
  'हुआ': 'hua',
  'हुई': 'hui',
  'हुए': 'hue',
  'होगा': 'hoga',
  'होगी': 'hogi',
  'होंगे': 'honge',

  // Pronouns
  'यह': 'yeh',
  'ये': 'ye',
  'वह': 'woh',
  'वो': 'wo',
  'मैं': 'main',
  'मेरा': 'mera',
  'मेरी': 'meri',
  'मेरे': 'mere',
  'मुझे': 'mujhe',
  'मुझसे': 'mujhse',
  'हम': 'hum',
  'हमारा': 'hamara',
  'हमारी': 'hamari',
  'हमारे': 'hamare',
  'हमें': 'hume',
  'हमसे': 'humse',
  'तू': 'tu',
  'तेरा': 'tera',
  'तेरी': 'teri',
  'तेरे': 'tere',
  'तुझे': 'tujhe',
  'तुम': 'tum',
  'तुम्हारा': 'tumhara',
  'तुम्हारी': 'tumhari',
  'तुम्हारे': 'tumhare',
  'तुम्हें': 'tumhe',
  'आप': 'aap',
  'आपका': 'aapka',
  'आपकी': 'aapki',
  'आपके': 'aapke',
  'आपको': 'aapko',
  'आपसे': 'aapse',
  'उसका': 'uska',
  'उसकी': 'uski',
  'उसके': 'uske',
  'उसे': 'use',
  'उससे': 'usse',
  'उसने': 'usne',
  'उनका': 'unka',
  'उनकी': 'unki',
  'उनके': 'unke',
  'उन्हें': 'unhe',
  'उनसे': 'unse',
  'उन्होंने': 'unhone',
  'इसका': 'iska',
  'इसकी': 'iski',
  'इसके': 'iske',
  'इसे': 'ise',
  'इससे': 'isse',
  'इसने': 'isne',
  'इनका': 'inka',
  'इनकी': 'inki',
  'इनके': 'inke',
  'इन्हें': 'inhe',
  'इनसे': 'inse',
  'इन्होंने': 'inhone',
  'अपना': 'apna',
  'अपनी': 'apni',
  'अपने': 'apne',
  'खुद': 'khud',
  'स्वयं': 'swayam',

  // Conjunctions, Negations & Particles
  'और': 'aur',
  'तथा': 'tatha',
  'एवं': 'evam',
  'नहीं': 'nahi',
  'नहि': 'nahi',
  'ना': 'na',
  'मत': 'mat',
  'भी': 'bhi',
  'तो': 'to',
  'ही': 'hi',
  'ह': 'hi',
  'बस': 'bas',
  'सिर्फ': 'sirf',
  'केवल': 'kewal',
  'लेकिन': 'lekin',
  'मगर': 'magar',
  'पर': 'par',
  'किंतु': 'kintu',
  'परंतु': 'parantu',
  'बट': 'but',
  'अगर': 'agar',
  'यदि': 'yadi',
  'जब': 'jab',
  'तब': 'tab',
  'कब': 'kab',
  'क्योंकि': 'kyunki',
  'क्युकी': 'kyuki',
  'इसलिए': 'isliye',
  'ताकि': 'taaki',

  // Questions & Adverbs
  'क्या': 'kya',
  'क्यों': 'kyu',
  'क्यो': 'kyu',
  'कैसे': 'kaise',
  'कैसा': 'kaisa',
  'कैसी': 'kaisi',
  'कहाँ': 'kahan',
  'कहां': 'kahan',
  'यहाँ': 'yahan',
  'यहां': 'yahan',
  'वहाँ': 'wahan',
  'वहां': 'wahan',
  'जहाँ': 'jahan',
  'जहां': 'jahan',
  'कौन': 'kaun',
  'कोई': 'koi',
  'कुछ': 'kuch',
  'किसी': 'kisi',
  'किस': 'kis',
  'किसका': 'kiska',
  'किसकी': 'kiski',
  'किसके': 'kiske',
  'किसे': 'kise',
  'कितना': 'kitna',
  'कितनी': 'kitni',
  'कितने': 'kitne',
  'बहुत': 'bahut',
  'ज्यादा': 'zyada',
  'ज़्यादा': 'zyada',
  'जादा': 'zyada',
  'कम': 'kam',
  'थोड़ा': 'thoda',
  'थोड़ी': 'thodi',
  'थोड़े': 'thode',
  'सब': 'sab',
  'सभी': 'sabhi',
  'सारे': 'saare',
  'सारी': 'saari',
  'सारा': 'saara',
  'पूरा': 'poora',
  'पूरी': 'poori',
  'पूरे': 'poore',

  // Common Nouns, Adjectives, Greetings
  'अच्छा': 'achha',
  'अच्छी': 'achhi',
  'अच्छे': 'achhe',
  'अच्‍छा': 'achha',
  'बुरा': 'bura',
  'बुरी': 'buri',
  'बुरे': 'bure',
  'बात': 'baat',
  'बाद': 'baad',
  'बारे': 'baare',
  'बातों': 'baaton',
  'वजह': 'wajah',
  'वज़े': 'wajah',
  'चुपचाप': 'chupchap',
  'चुपछाप': 'chupchap',
  'नमस्ते': 'namaste',
  'नमस्कार': 'namaskar',
  'स्वागत': 'swagat',
  'धन्यवाद': 'dhanyawad',
  'शुक्रिया': 'shukriya',
  'कमल': 'kamal',
  'भारत': 'bharat',
  'दिल्ली': 'dilli',
  'मुंबई': 'mumbai',
  'दोस्त': 'dost',
  'मित्र': 'mitra',
  'यार': 'yaar',
  'भाई': 'bhai',
  'बहन': 'behan',
  'माता': 'mata',
  'पिता': 'pita',
  'माँ': 'maa',
  'मां': 'maa',
  'बाप': 'baap',
  'घर': 'ghar',
  'काम': 'kaam',
  'समय': 'samay',
  'वक्त': 'waqt',
  'दिन': 'din',
  'रात': 'raat',
  'सुबह': 'subah',
  'शाम': 'shaam',
  'आज': 'aaj',
  'कल': 'kal',
  'परसों': 'parson',
  'साल': 'saal',
  'महीना': 'mahina',
  'हफ्ता': 'hafta',
  'पैसा': 'paisa',
  'पैसे': 'paise',
  'रुपया': 'rupaya',
  'रुपये': 'rupaye',
  'जिंदगी': 'zindagi',
  'ज़िंदगी': 'zindagi',
  'जीवन': 'jeevan',
  'दुनिया': 'duniya',
  'लोग': 'log',
  'लोगों': 'logon',
  'नाम': 'naam',
  'चीज': 'cheez',
  'चीज़': 'cheez',
  'जगह': 'jagah',
  'रास्ता': 'raasta',
  'सपना': 'sapna',
  'सपने': 'sapne',
  'सवाल': 'sawal',
  'जवाब': 'jawab',
  'सच': 'sach',
  'झूठ': 'jhooth',
  'मैंने': 'maine',
  'में': 'mein',
  'पे': 'pe',
  'हर': 'har',
  'तरफ': 'taraf',
  'साथ': 'saath',
  'सुबह': 'subah',
  'बराबर': 'barabar',
  'अभी': 'abhi',
  'फिर': 'phir',
  'धीरे': 'dheere',
  'पता': 'pata',
  'नई': 'nayi',
  'नए': 'naye',
  'नया': 'naya',
  'बिजनेस': 'business',
  'प्रॉफिट': 'profit',
  'रिंग': 'ring',
  'वाइफ': 'wife',
  'टाइम': 'time',
  'सजेस्ट': 'suggest',
  'सिट्रीन': 'Citrine',
  'एस्ट्रो': 'Astro',
  'महीने': 'mahine',
  'महीना': 'mahina',
  'य': 'yeh'
};

const INDEPENDENT_VOWELS = {
  '\u0905': 'a',
  '\u0906': 'aa',
  '\u0907': 'i',
  '\u0908': 'ee',
  '\u0909': 'u',
  '\u090A': 'oo',
  '\u090B': 'ri',
  '\u090E': 'e',
  '\u090F': 'e',
  '\u0910': 'ai',
  '\u0911': 'o',
  '\u0912': 'o',
  '\u0913': 'o',
  '\u0914': 'au'
};

const VOWEL_MATRAS = {
  '\u093E': 'a',
  '\u093F': 'i',
  '\u0940': 'ee',
  '\u0941': 'u',
  '\u0942': 'oo',
  '\u0943': 'ri',
  '\u0947': 'e',
  '\u0948': 'ai',
  '\u094B': 'o',
  '\u094C': 'au',
  '\u0945': 'e',
  '\u0949': 'o'
};

const CONSONANTS = {
  '\u0915': 'k',
  '\u0916': 'kh',
  '\u0917': 'g',
  '\u0918': 'gh',
  '\u0919': 'ng',
  '\u091A': 'ch',
  '\u091B': 'chh',
  '\u091C': 'j',
  '\u091D': 'jh',
  '\u091E': 'ny',
  '\u091F': 't',
  '\u0920': 'th',
  '\u0921': 'd',
  '\u0922': 'dh',
  '\u0923': 'n',
  '\u0924': 't',
  '\u0925': 'th',
  '\u0926': 'd',
  '\u0927': 'dh',
  '\u0928': 'n',
  '\u092A': 'p',
  '\u092B': 'f',
  '\u092C': 'b',
  '\u092D': 'bh',
  '\u092E': 'm',
  '\u092F': 'y',
  '\u0930': 'r',
  '\u0932': 'l',
  '\u0933': 'l',
  '\u0935': 'v',
  '\u0936': 'sh',
  '\u0937': 'sh',
  '\u0938': 's',
  '\u0939': 'h',

  '\u0958': 'q',
  '\u0959': 'kh',
  '\u095A': 'gh',
  '\u095B': 'z',
  '\u095C': 'd',
  '\u095D': 'rh',
  '\u095E': 'f',
  '\u095F': 'y'
};

const VIRAMA = '\u094D';
const ANUSVARA = '\u0902';
const CHANDRABINDU = '\u0901';

export function splitPunctuation(word) {
  if (!word) return { lead: '', core: '', trail: '' };
  const m = word.match(/^([^\p{L}\p{M}\p{N}]*)([\p{L}\p{M}\p{N}\-_]+)?([^\p{L}\p{M}\p{N}]*)$/u);
  if (!m) return { lead: '', core: word, trail: '' };
  return {
    lead: m[1] || '',
    core: m[2] || '',
    trail: m[3] || ''
  };
}

export function isConsonant(char) {
  return char in CONSONANTS;
}

export function phonologicalTransliterate(devWord) {
  if (!devWord) return '';

  let cleaned = devWord
    .replace(/क\u093C/g, '\u0958')
    .replace(/ख\u093C/g, '\u0959')
    .replace(/ग\u093C/g, '\u095A')
    .replace(/ज\u093C/g, '\u095B')
    .replace(/ड\u093C/g, '\u095C')
    .replace(/ढ\u093C/g, '\u095D')
    .replace(/फ\u093C/g, '\u095E');

  const tokens = [];
  const chars = Array.from(cleaned);

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (isConsonant(ch)) {
      let matra = null;
      let hasVirama = false;
      let hasNasal = false;

      while (i + 1 < chars.length) {
        const next = chars[i + 1];
        if (next === VIRAMA) {
          hasVirama = true;
          i++;
        } else if (next in VOWEL_MATRAS) {
          matra = VOWEL_MATRAS[next];
          i++;
        } else if (next === ANUSVARA || next === CHANDRABINDU) {
          hasNasal = true;
          i++;
        } else {
          break;
        }
      }

      tokens.push({
        type: 'consonant',
        rom: CONSONANTS[ch],
        matra,
        hasVirama,
        hasNasal
      });
    } else if (ch in INDEPENDENT_VOWELS) {
      let hasNasal = false;
      if (i + 1 < chars.length && (chars[i + 1] === ANUSVARA || chars[i + 1] === CHANDRABINDU)) {
        hasNasal = true;
        i++;
      }
      tokens.push({
        type: 'vowel',
        rom: INDEPENDENT_VOWELS[ch],
        hasNasal
      });
    } else if (ch === ANUSVARA || ch === CHANDRABINDU) {
      if (tokens.length > 0) {
        tokens[tokens.length - 1].hasNasal = true;
      }
    } else {
      tokens.push({
        type: 'other',
        rom: ch
      });
    }
  }

  let result = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'vowel' || t.type === 'other') {
      result += t.rom;
      if (t.hasNasal) result += 'n';
      continue;
    }

    if (t.type === 'consonant') {
      result += t.rom;

      if (t.hasVirama) {
        // no vowel
      } else if (t.matra) {
        result += t.matra;
      } else {
        const isLastToken = (i === tokens.length - 1);
        const nextToken = (i + 1 < tokens.length) ? tokens[i + 1] : null;
        const nextNextToken = (i + 2 < tokens.length) ? tokens[i + 2] : null;

        if (isLastToken) {
          // Schwa deleted at end
        } else if (nextToken && nextToken.type === 'consonant') {
          if (i > 0 && nextToken.matra && !nextNextToken) {
            // Medial schwa deleted before CV final in 3+ syllable roots
          } else {
            result += 'a';
          }
        } else {
          result += 'a';
        }
      }

      if (t.hasNasal) {
        result += 'n';
      }
    }
  }

  return result;
}

export function transliterateDevanagariToHinglish(word) {
  if (!word || typeof word !== 'string') return '';

  const { lead, core, trail } = splitPunctuation(word);
  if (!core) return word;

  if (/^[a-zA-Z0-9_\-]+$/.test(core)) {
    return word;
  }

  const dictMatch = COMMON_HINGLISH_WORDS[core];
  if (dictMatch) {
    return `${lead}${dictMatch}${trail}`;
  }

  const denukta = core.replace(/\u093C/g, '');
  if (COMMON_HINGLISH_WORDS[denukta]) {
    return `${lead}${COMMON_HINGLISH_WORDS[denukta]}${trail}`;
  }

  const romanized = phonologicalTransliterate(core);
  return `${lead}${romanized}${trail}`;
}

export function transliterateWords(words) {
  if (!Array.isArray(words)) return [];
  return words.map((w) => {
    const roman = w.word_roman || transliterateDevanagariToHinglish(w.word);
    return {
      ...w,
      word_roman: roman
    };
  });
}
