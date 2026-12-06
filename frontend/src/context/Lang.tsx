import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
// English -> Tamil. Missing keys fall back to English, so screens that are not translated yet still work.
const TA: Record<string, string> = {
  'Home': 'முகப்பு', 'Blood Banks': 'இரத்த வங்கிகள்', 'Become a Donor': 'கொடையாளராகுங்கள்', 'Donor Login': 'கொடையாளர் உள்நுழைவு', 'Dashboard': 'டாஷ்போர்டு', 'Request Blood': 'இரத்தம் தேவை', 'Staff': 'பணியாளர்கள்',
  'AI-Powered Emergency Response': 'AI உதவியுடன் அவசரகால பதில்', 'Every Second Matters.': 'ஒவ்வொரு நொடியும் முக்கியம்.', 'Every Donor Counts.': 'ஒவ்வொரு கொடையாளரும் முக்கியம்.',
  'An intelligent emergency blood response platform connecting patients, compatible donors and blood banks in real time.': 'நோயாளிகள், பொருத்தமான இரத்த கொடையாளர்கள் மற்றும் இரத்த வங்கிகளை உடனுக்குடன் இணைக்கும் அறிவார்ந்த அவசரகால இரத்த உதவி தளம்.',
  'Request Emergency Blood': 'அவசர இரத்தம் கோருங்கள்', 'How it works': 'எப்படி செயல்படுகிறது', 'From emergency to donor in minutes': 'அவசரத்திலிருந்து கொடையாளர் வரை சில நிமிடங்களில்',
  'Who can donate to your patient?': 'உங்கள் நோயாளிக்கு யார் இரத்தம் வழங்கலாம்?', 'Medical emergency right now?': 'இப்போது மருத்துவ அவசரமா?', 'Call the national emergency number first.': 'முதலில் தேசிய அவசர எண்ணை அழைக்கவும்.', 'Call 108': '108-ஐ அழைக்கவும்',
  'No account needed.': 'கணக்கு தேவையில்லை.', 'Who is requesting?': 'யார் கோருகிறார்கள்?', 'Your name': 'உங்கள் பெயர்', 'Your phone': 'உங்கள் தொலைபேசி எண்', 'Patient details': 'நோயாளி விவரங்கள்', 'Patient name': 'நோயாளியின் பெயர்', 'Relationship': 'உறவு',
  'Blood group': 'இரத்த வகை', 'Units required': 'தேவையான யூனிட்', 'Priority': 'முன்னுரிமை', 'Hospital': 'மருத்துவமனை', 'Hospital name': 'மருத்துவமனை பெயர்', 'Hospital address': 'மருத்துவமனை முகவரி', 'Hospital latitude': 'அட்சரேகை', 'Hospital longitude': 'தீர்க்கரேகை',
  'Speak your emergency': 'உங்கள் அவசரத்தை பேசுங்கள்', 'Listening… tap to stop': 'கேட்கிறது… நிறுத்த தட்டவும்', 'Extract details': 'விவரங்களை எடு', 'Review request': 'கோரிக்கையை சரிபார்க்க', 'Confirm & submit': 'உறுதி செய்து சமர்ப்பிக்க', 'Edit': 'திருத்து',
  'I am at the hospital (use GPS)': 'நான் மருத்துவமனையில் இருக்கிறேன் (GPS பயன்படுத்து)', 'Find hospital on map': 'வரைபடத்தில் மருத்துவமனையைத் தேடு',
  'Units confirmed by hospital:': 'மருத்துவமனை உறுதிசெய்த யூனிட்:', 'No donor has accepted yet. If this is an emergency, please call 108 now and check nearby blood banks.': 'இதுவரை எந்த கொடையாளரும் ஏற்கவில்லை. இது அவசரம் என்றால் உடனே 108-ஐ அழைத்து அருகிலுள்ள இரத்த வங்கிகளைப் பாருங்கள்.',
  'Find nearby blood banks': 'அருகிலுள்ள இரத்த வங்கிகளைக் காண்க'
};
type L = 'en' | 'ta'; const C = createContext<{ lang: L; t: (k: string) => string; toggleLang: () => void }>({ lang: 'en', t: k => k, toggleLang: () => {} });
export const useLang = () => useContext(C);
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<L>(() => (localStorage.getItem('ua_lang') === 'ta' ? 'ta' : 'en'));
  useEffect(() => { document.documentElement.lang = lang; try { localStorage.setItem('ua_lang', lang); } catch { /* ignore */ } }, [lang]);
  return <C.Provider value={{ lang, t: k => (lang === 'ta' && TA[k]) || k, toggleLang: () => setLang(l => (l === 'en' ? 'ta' : 'en')) }}>{children}</C.Provider>;
}
