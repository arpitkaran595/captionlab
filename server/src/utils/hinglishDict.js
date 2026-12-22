/**
 * Comprehensive dictionary of common English words transcribed into Devanagari (Hinglish loanwords),
 * mapping them to their canonical English Latin spellings.
 *
 * Rules:
 * - Only includes English loanwords.
 * - Never includes native Hindi/Devanagari vocabulary (e.g. बात, घर, कल, पानी).
 * - Covers common phonetic variants, nukta variations, and matra differences.
 */
const HINGLISH_DICT = {
  // Business, Finance, Work
  'बिजनेस': 'business',
  'बिज़नेस': 'business',
  'बिजनिस': 'business',
  'बिज्नेस': 'business',
  'प्रॉफिट': 'profit',
  'प्रॉफिड': 'profit',
  'प्रोफिट': 'profit',
  'प्राफिट': 'profit',
  'रेवेन्यू': 'revenue',
  'रेवेन्यु': 'revenue',
  'रेविन्यू': 'revenue',
  'रेविन्यु': 'revenue',
  'रेवेनू': 'revenue',
  'ब्रांच': 'branch',
  'ब्रांज': 'branch',
  'ब्रान्च': 'branch',
  'कंपनी': 'company',
  'कम्पनी': 'company',
  'ऑफिस': 'office',
  'ऑफ़िस': 'office',
  'ओफिस': 'office',
  'क्लाइंट': 'client',
  'क्लाइन्ट': 'client',
  'कस्टमर': 'customer',
  'मीटिंग': 'meeting',
  'मिटिंग': 'meeting',
  'टारगेट': 'target',
  'सेल्स': 'sales',
  'सेल': 'sale',
  'मार्केट': 'market',
  'मार्केटिंग': 'marketing',
  'ब्रांड': 'brand',
  'ब्रैंड': 'brand',
  'स्टोर': 'store',
  'शॉप': 'shop',
  'जॉब': 'job',
  'बॉस': 'boss',
  'स्टाफ': 'staff',
  'स्टाफ़': 'staff',
  'सैलरी': 'salary',
  'सेलरी': 'salary',
  'इंटरव्यू': 'interview',
  'इण्टरव्यू': 'interview',
  'ऑफर': 'offer',
  'ऑफ़र': 'offer',
  'बजट': 'budget',
  'इन्वेस्ट': 'invest',
  'इनवेस्ट': 'invest',
  'इन्वेस्टमेंट': 'investment',
  'इनवेस्टमेंट': 'investment',
  'इन्वेस्टर': 'investor',
  'इनवेस्टर': 'investor',
  'ग्रोथ': 'growth',
  'रिपोर्ट': 'report',
  'डेटा': 'data',
  'प्रोजेक्ट': 'project',
  'प्रोडक्ट': 'product',
  'प्लान': 'plan',
  'कार्ड': 'card',
  'पेमेंट': 'payment',
  'पेमेन्ट': 'payment',
  'ऑर्डर': 'order',
  'ओर्डर': 'order',
  'बिल': 'bill',
  'टैक्स': 'tax',
  'बैंक': 'bank',
  'अकाउंट': 'account',
  'अकाउन्ट': 'account',
  'क्रेडिट': 'credit',
  'डेबिट': 'debit',
  'कैश': 'cash',
  'मनी': 'money',
  'फ्री': 'free',
  'रिच': 'rich',
  'डिस्काउंट': 'discount',
  'कैशबैक': 'cashback',

  // Family, Relationships & Social
  'वाइफ': 'wife',
  'वाईफ': 'wife',
  'वायफ': 'wife',
  'वाइप': 'wife',
  'वाएप': 'wife',
  'हसबैंड': 'husband',
  'हस्बैंड': 'husband',
  'हसबेंड': 'husband',
  'फैमिली': 'family',
  'फ्रेंड': 'friend',
  'फ़्रेंड': 'friend',
  'फ्रेंड्स': 'friends',
  'फ़्रेंड्स': 'friends',
  'पार्टी': 'party',
  'गिफ्ट': 'gift',
  'फादर': 'father',
  'मदर': 'mother',
  'ब्रदर': 'brother',
  'सिस्टर': 'sister',
  'सन': 'son',
  'डॉटर': 'daughter',
  'पेरेंट्स': 'parents',
  'किड': 'kid',
  'बेबी': 'baby',
  'बॉय': 'boy',
  'गर्ल': 'girl',
  'पर्सन': 'person',
  'पीपल': 'people',
  'टीम': 'team',
  'ग्रुप': 'group',
  'मेंबर': 'member',
  'मेम्बर': 'member',
  'पार्टनर': 'partner',
  'बॉस': 'boss',

  // Tech, Software, Devices & Media
  'ऐप': 'app',
  'एप': 'app',
  'डाउनलोड': 'download',
  'डाउनलोड़': 'download',
  'अपलोड': 'upload',
  'इंस्टॉल': 'install',
  'लॉगिन': 'login',
  'लॉगआउट': 'logout',
  'साइनअप': 'signup',
  'रजिस्टर': 'register',
  'वेरीफाई': 'verify',
  'वेरिफाई': 'verify',
  'ओटीपी': 'otp',
  'पिन': 'pin',
  'पासवर्ड': 'password',
  'कोड': 'code',
  'वेबसाइट': 'website',
  'वेबसाईट': 'website',
  'लिंक': 'link',
  'गूगल': 'Google',
  'यूट्यूब': 'YouTube',
  'यू-ट्यूब': 'YouTube',
  'इंस्टाग्राम': 'Instagram',
  'फेसबुक': 'Facebook',
  'व्हाट्सएप': 'WhatsApp',
  'व्हाट्सऐप': 'WhatsApp',
  'वीडियो': 'video',
  'विडियो': 'video',
  'ऑडियो': 'audio',
  'फोटो': 'photo',
  'फ़ोटो': 'photo',
  'इमेज': 'image',
  'कैमरा': 'camera',
  'कंप्यूटर': 'computer',
  'कम्प्यूटर': 'computer',
  'लैपटॉप': 'laptop',
  'स्क्रीन': 'screen',
  'मोबाइल': 'mobile',
  'मोबाईल': 'mobile',
  'फोन': 'phone',
  'फ़ोन': 'phone',
  'मैसेज': 'message',
  'मेसेज': 'message',
  'चैट': 'chat',
  'कॉल': 'call',
  'कोल': 'call',
  'चैनल': 'channel',
  'चेनल': 'channel',
  'ऑनलाइन': 'online',
  'ऑनलाईन': 'online',
  'सर्विस': 'service',
  'सिस्टम': 'system',
  'सपोर्ट': 'support',
  'अपडेट': 'update',
  'फीचर': 'feature',
  'वर्जन': 'version',
  'सेटिंग्स': 'settings',
  'सैटिंग्स': 'settings',
  'मेनू': 'menu',
  'प्रोफाइल': 'profile',
  'बटन': 'button',
  'क्लिक': 'click',

  // Citrine / Gems / Astrology domain specifics
  'रिंग': 'ring',
  'रिंक': 'ring',
  'एस्ट्रोलॉजर': 'astrologer',
  'एस्ट्रोलजर': 'astrologer',
  'एस्ट्रोलॉज़र': 'astrologer',
  'एस्ट्रो': 'Astro',
  'एनीटाइम': 'Anytime',
  'सिट्रीन': 'citrine',
  'सिट्रिन': 'citrine',
  'स्टोन': 'stone',
  'जेमस्टोन': 'gemstone',
  'डायमंड': 'diamond',
  'गोल्ड': 'gold',
  'सिल्वर': 'silver',
  'रूबी': 'ruby',
  'एनर्जी': 'energy',
  'पावर': 'power',
  'वाइब': 'vibe',
  'वाईब': 'vibe',
  'वाइब्स': 'vibes',
  'वाईब्स': 'vibes',
  'पॉजिटिव': 'positive',
  'नेगेटिव': 'negative',
  'इफेक्ट': 'effect',
  'इफ़ेक्ट': 'effect',
  'मैजिक': 'magic',
  'मिरेकल': 'miracle',
  'सीक्रेट': 'secret',
  'फॉर्मूला': 'formula',
  'फार्मूला': 'formula',
  'प्रूफ': 'proof',
  'फैक्ट': 'fact',
  'साइन': 'sign',
  'सिग्नल': 'signal',
  'सिंबल': 'symbol',
  'पॉकेट': 'pocket',
  'वॉलेट': 'wallet',
  'बॉक्स': 'box',
  'किट': 'kit',
  'सर्टिफाइड': 'certified',
  'सर्टिफिकेट': 'certificate',
  'ओरिजिनल': 'original',
  'ओरिजनल': 'original',

  // Actions & Descriptive concepts
  'प्रॉब्लम': 'problem',
  'प्रब्लम': 'problem',
  'प्रोब्लम': 'problem',
  'प्रबलम': 'problem',
  'डिस्कस': 'discuss',
  'डिसकस': 'discuss',
  'सजेस्ट': 'suggest',
  'सजिस्ट': 'suggest',
  'सुजेस्ट': 'suggest',
  'एक्साइटेड': 'excited',
  'एकसाइटेड': 'excited',
  'एक्साईटेड': 'excited',
  'एक्सपेंसेस': 'expenses',
  'एक्स्पेंसेस': 'expenses',
  'एकसपैनसेस': 'expenses',
  'एक्सपेंस': 'expense',
  'एक्स्पेंस': 'expense',
  'एक्सपीरियंस': 'experience',
  'एक्सपिरियंस': 'experience',
  'रिव्यू': 'review',
  'रेटिंग': 'rating',
  'फीडबैक': 'feedback',
  'स्टोरी': 'story',
  'रियल': 'real',
  'फेक': 'fake',
  'ट्रू': 'true',
  'स्टार्ट': 'start',
  'स्टॉप': 'stop',
  'चेक': 'check',
  'टेस्ट': 'test',
  'कंफर्म': 'confirm',
  'कन्फर्म': 'confirm',
  'कैंसल': 'cancel',
  'कैंसिल': 'cancel',
  'पेंडिंग': 'pending',
  'पेन्डिंग': 'pending',
  'लॉन्च': 'launch',
  'लांच': 'launch',
  'सेटअप': 'setup',
  'ऑप्शन': 'option',
  'लेवल': 'level',
  'स्टेप': 'step',
  'पॉइंट': 'point',
  'पॉइन्ट': 'point',
  'नंबर': 'number',
  'नम्बर': 'number',
  'लिस्ट': 'list',
  'टाइम': 'time',
  'लाइफ': 'life',
  'लाईफ': 'life',
  'हैप्पी': 'happy',
  'लकी': 'lucky',
  'स्मार्ट': 'smart',
  'सिंपल': 'simple',
  'ईजी': 'easy',
  'इजी': 'easy',
  'फास्ट': 'fast',
  'स्लो': 'slow',
  'रेडी': 'ready',
  'क्लियर': 'clear',
  'फाइन': 'fine',
  'गुड': 'good',
  'बेस्ट': 'best',
  'सुपर': 'super',
  'ग्रेट': 'great',
  'स्पेशल': 'special',
  'पर्सनल': 'personal',
  'प्राइवेट': 'private',
  'पब्लिक': 'public',
  'कार': 'car',
  'बाइक': 'bike',
  'होम': 'home',
  'हाउस': 'house',
  'रूम': 'room',
  'होटल': 'hotel',
  'सिटी': 'city',
  'रोड': 'road',
  'स्ट्रीट': 'street',
  'टिकट': 'ticket',
  'बस': 'bus',
  'ट्रेन': 'train',
  'फ्लाइट': 'flight',
  'एयरपोर्ट': 'airport',
  'डॉक्टर': 'doctor',
  'डाक्टर': 'doctor',
  'हॉस्पिटल': 'hospital',
  'स्कूल': 'school',
  'कॉलेज': 'college',
  'क्लास': 'class',
  'कोर्स': 'course',
  'बुक': 'book',
  'रिजल्ट': 'result',
  'केयर': 'care',
  'ट्रस्ट': 'trust',
  'माइंड': 'mind',
  'मूड': 'mood',
  'स्ट्रेस': 'stress',
  'रिलैक्स': 'relax',
  'फोकस': 'focus',
  'चांस': 'chance',
  'रिस्क': 'risk',
  'लक': 'luck',
  'एक्सपर्ट': 'expert',
  'गाइड': 'guide',
  'हेल्प': 'help',
  'डिलीवरी': 'delivery',
  'एड्रेस': 'address',
  'लोकेशन': 'location'
};

/**
 * Splits leading and trailing punctuation from core word.
 * Handles ASCII punctuation and Devanagari danda (।, ॥).
 */
function splitPunctuation(str) {
  if (!str) return { leading: '', core: '', trailing: '' };
  const match = str.match(/^([^\p{L}\p{M}\p{N}]*)([\p{L}\p{M}\p{N}\-_]+)?([^\p{L}\p{M}\p{N}]*)$/u);
  if (!match) {
    return { leading: '', core: str, trailing: '' };
  }
  return {
    leading: match[1] || '',
    core: match[2] || '',
    trailing: match[3] || ''
  };
}

/**
 * Normalizes a single word string using:
 * 1. User glossary rules (highest priority, whole-word match)
 * 2. Hinglish dictionary (if enableEnglishInLatin is true)
 * 3. Fallback to original text
 *
 * Keeps attached punctuation (commas, periods, dandas) intact.
 */
function normalizeWordText(wordStr, glossaryRules = [], enableEnglishInLatin = true) {
  if (!wordStr || typeof wordStr !== 'string') return wordStr;

  const { leading, core, trailing } = splitPunctuation(wordStr);
  if (!core) return wordStr;

  // 1. Check user glossary first (case-insensitive on core)
  if (Array.isArray(glossaryRules) && glossaryRules.length > 0) {
    const coreLower = core.toLowerCase();
    const glossaryMatch = glossaryRules.find(
      (rule) =>
        rule &&
        rule.from &&
        (rule.from === core || rule.from.toLowerCase() === coreLower)
    );
    if (glossaryMatch && glossaryMatch.to) {
      return `${leading}${glossaryMatch.to}${trailing}`;
    }
  }

  // 2. Check Hinglish dictionary (if enabled)
  if (enableEnglishInLatin) {
    // Exact match in dictionary
    if (HINGLISH_DICT[core]) {
      return `${leading}${HINGLISH_DICT[core]}${trailing}`;
    }
    // Lowercase match
    const coreLower = core.toLowerCase();
    if (HINGLISH_DICT[coreLower]) {
      return `${leading}${HINGLISH_DICT[coreLower]}${trailing}`;
    }
  }

  return wordStr;
}

module.exports = {
  HINGLISH_DICT,
  splitPunctuation,
  normalizeWordText
};
