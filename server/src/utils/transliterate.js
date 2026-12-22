/**
 * CaptionLab Transliteration Engine: Devanagari to Casual Hinglish
 * Features:
 * - Direct lookup for common Hindi grammatical words and expressions
 * - Rule-based phonology with Hindi schwa deletion
 * - Casual Hinglish spelling conventions ("sh", "ch", "th", "hai", "zyada")
 * - Latin script passthrough (does not corrupt words already in English/Latin)
 * - Exact punctuation preservation
 */

const COMMON_HINGLISH_WORDS = {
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

// Independent vowels
const INDEPENDENT_VOWELS = {
  '\u0905': 'a',   // अ
  '\u0906': 'aa',  // आ
  '\u0907': 'i',   // इ
  '\u0908': 'ee',  // ई
  '\u0909': 'u',   // उ
  '\u090A': 'oo',  // ऊ
  '\u090B': 'ri',  // ऋ
  '\u090E': 'e',   // ऍ
  '\u090F': 'e',   // ए
  '\u0910': 'ai',  // ऐ
  '\u0911': 'o',   // ऑ
  '\u0912': 'o',   // ऒ
  '\u0913': 'o',   // ओ
  '\u0914': 'au'   // औ
};

// Vowel Matras (dependent signs)
const VOWEL_MATRAS = {
  '\u093E': 'a',   // ा (aa or a)
  '\u093F': 'i',   // ि
  '\u0940': 'ee',  // ी
  '\u0941': 'u',   // ु
  '\u0942': 'oo',  // ू
  '\u0943': 'ri',  // ृ
  '\u0947': 'e',   // े
  '\u0948': 'ai',  // ै
  '\u094B': 'o',   // ो
  '\u094C': 'au',  // ौ
  '\u0945': 'e',   // ॅ
  '\u0949': 'o'    // ॉ
};

// Consonants (inherent schwa /a/)
const CONSONANTS = {
  '\u0915': 'k',   // क
  '\u0916': 'kh',  // ख
  '\u0917': 'g',   // ग
  '\u0918': 'gh',  // घ
  '\u0919': 'ng',  // ङ
  '\u091A': 'ch',  // च
  '\u091B': 'chh', // छ
  '\u091C': 'j',   // ज
  '\u091D': 'jh',  // झ
  '\u091E': 'ny',  // ञ
  '\u091F': 't',   // ट
  '\u0920': 'th',  // ठ
  '\u0921': 'd',   // ड
  '\u0922': 'dh',  // ढ
  '\u0923': 'n',   // ण
  '\u0924': 't',   // त
  '\u0925': 'th',  // थ
  '\u0926': 'd',   // द
  '\u0927': 'dh',  // ध
  '\u0928': 'n',   // न
  '\u092A': 'p',   // प
  '\u092B': 'f',   // फ (casual Hinglish uses f)
  '\u092C': 'b',   // ब
  '\u092D': 'bh',  // भ
  '\u092E': 'm',   // म
  '\u092F': 'y',   // य
  '\u0930': 'r',   // र
  '\u0932': 'l',   // ल
  '\u0933': 'l',   // ळ
  '\u0935': 'v',   // व (or w)
  '\u0936': 'sh',  // श
  '\u0937': 'sh',  // ष
  '\u0938': 's',   // स
  '\u0939': 'h',   // ह

  // Nukta consonants
  '\u0958': 'q',   // क़
  '\u0959': 'kh',  // ख़
  '\u095A': 'gh',  // ग़
  '\u095B': 'z',   // ज़
  '\u095C': 'd',   // ड़
  '\u095D': 'rh',  // ढ़
  '\u095E': 'f',   // फ़
  '\u095F': 'y'    // य़
};

const VIRAMA = '\u094D'; // ्
const ANUSVARA = '\u0902'; // ं
const CHANDRABINDU = '\u0901'; // ँ
const VISARGA = '\u0903'; // ः
const NUKTA = '\u093C'; // ़

/**
 * Split word into leading punctuation, clean token, and trailing punctuation.
 */
function splitPunctuation(word) {
  if (!word) return { lead: '', core: '', trail: '' };
  const m = word.match(/^([^\p{L}\p{M}\p{N}]*)([\p{L}\p{M}\p{N}\-_]+)?([^\p{L}\p{M}\p{N}]*)$/u);
  if (!m) return { lead: '', core: word, trail: '' };
  return {
    lead: m[1] || '',
    core: m[2] || '',
    trail: m[3] || ''
  };
}

/**
 * Checks whether a character is a Devanagari consonant.
 */
function isConsonant(char) {
  return char in CONSONANTS;
}

/**
 * Rule-based phonological transliterator with Hindi schwa deletion.
 */
function phonologicalTransliterate(devWord) {
  if (!devWord) return '';

  // Decompose composite nukta sequences into dedicated nukta chars if needed
  let cleaned = devWord
    .replace(/क\u093C/g, '\u0958')
    .replace(/ख\u093C/g, '\u0959')
    .replace(/ग\u093C/g, '\u095A')
    .replace(/ज\u093C/g, '\u095B')
    .replace(/ड\u093C/g, '\u095C')
    .replace(/ढ\u093C/g, '\u095D')
    .replace(/फ\u093C/g, '\u095E');

  // Tokenize into Devanagari grapheme units
  // An atomic unit can be: Consonant (+ matra or virama or anusvara) OR Independent Vowel
  const tokens = [];
  const chars = Array.from(cleaned);

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (isConsonant(ch)) {
      let matra = null;
      let hasVirama = false;
      let hasNasal = false;

      // Look ahead for modifiers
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
      // Other symbols or Latin characters
      tokens.push({
        type: 'other',
        rom: ch
      });
    }
  }

  // Second pass: apply Hindi Schwa Deletion
  // Rules:
  // 1. Last consonant in a word without explicit matra or virama drops the schwa (e.g. kamal, not kamala).
  // 2. Medial consonant in a 3+ syllable word drops schwa if the following syllable has a full vowel or matra
  //    (e.g. k-a-r-n-a -> karna, s-a-k-t-a -> sakta, r-a-h-a -> raha).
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
        // Halant suppresses vowel completely
      } else if (t.matra) {
        result += t.matra;
      } else {
        // Consonant with inherent schwa 'a'
        const isLastToken = (i === tokens.length - 1);
        const nextToken = (i + 1 < tokens.length) ? tokens[i + 1] : null;
        const nextNextToken = (i + 2 < tokens.length) ? tokens[i + 2] : null;

        if (isLastToken) {
          // Rule 1: Final consonant schwa is deleted (कमल -> kamal)
        } else if (nextToken && nextToken.type === 'consonant') {
          if (i > 0 && nextToken.matra && !nextNextToken) {
            // Rule 2: Medial schwa deleted before CV final in 3+ syllable roots (e.g. करना -> karna, सकता -> sakta)
          } else {
            result += 'a';
          }
        } else {
          result += 'a';
        }
      }

      if (t.hasNasal) {
        // In final position or after long vowel, 'n'
        result += 'n';
      }
    }
  }

  // Cleanup duplicate consecutive characters if any (e.g. 'aan' -> 'an' at end, 'eee' -> 'ee')
  return result;
}

/**
 * Main transliteration function:
 * Converts a word or text to casual Hinglish.
 * - Leaves Latin characters intact
 * - Preserves surrounding punctuation
 * - Uses dictionary lookup for high-frequency natural Hinglish spelling
 * - Uses rule-based phonological schwa deletion as fallback
 */
function transliterateDevanagariToHinglish(word) {
  if (!word || typeof word !== 'string') return '';

  const { lead, core, trail } = splitPunctuation(word);
  if (!core) return word;

  // If already Latin or numbers, keep as is
  if (/^[a-zA-Z0-9_\-]+$/.test(core)) {
    return word;
  }

  // 1. Direct dictionary check (case-insensitive for Devanagari)
  const dictMatch = COMMON_HINGLISH_WORDS[core];
  if (dictMatch) {
    return `${lead}${dictMatch}${trail}`;
  }

  // 2. Check without nukta variations
  const denukta = core.replace(/\u093C/g, '');
  if (COMMON_HINGLISH_WORDS[denukta]) {
    return `${lead}${COMMON_HINGLISH_WORDS[denukta]}${trail}`;
  }

  // 3. Fallback to phonological transliteration
  const romanized = phonologicalTransliterate(core);
  return `${lead}${romanized}${trail}`;
}

/**
 * Transliterates an entire array of words or a transcript string.
 */
function transliterateWords(words) {
  if (!Array.isArray(words)) return [];
  return words.map((w) => {
    const roman = w.word_roman || transliterateDevanagariToHinglish(w.word);
    return {
      ...w,
      word_roman: roman
    };
  });
}

module.exports = {
  transliterateDevanagariToHinglish,
  transliterateWords,
  splitPunctuation,
  COMMON_HINGLISH_WORDS
};
