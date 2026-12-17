// Places for Panchang and birth charts: state and division capitals plus
// major cities abroad. Coordinates to ~1 km, which moves sunrise by seconds.

// id, en, hi, bn, lat, lon, tz
const ROWS = [
  ['delhi', 'New Delhi', 'नई दिल्ली', 'নয়াদিল্লি', 28.6139, 77.209, 'Asia/Kolkata'],
  ['mumbai', 'Mumbai', 'मुंबई', 'মুম্বই', 19.076, 72.8777, 'Asia/Kolkata'],
  ['kolkata', 'Kolkata', 'कोलकाता', 'কলকাতা', 22.5726, 88.3639, 'Asia/Kolkata'],
  ['chennai', 'Chennai', 'चेन्नई', 'চেন্নাই', 13.0827, 80.2707, 'Asia/Kolkata'],
  ['bengaluru', 'Bengaluru', 'बेंगलुरु', 'বেঙ্গালুরু', 12.9716, 77.5946, 'Asia/Kolkata'],
  ['hyderabad', 'Hyderabad', 'हैदराबाद', 'হায়দরাবাদ', 17.385, 78.4867, 'Asia/Kolkata'],
  ['ahmedabad', 'Ahmedabad', 'अहमदाबाद', 'আহমেদাবাদ', 23.0225, 72.5714, 'Asia/Kolkata'],
  ['pune', 'Pune', 'पुणे', 'পুনে', 18.5204, 73.8567, 'Asia/Kolkata'],
  ['jaipur', 'Jaipur', 'जयपुर', 'জয়পুর', 26.9124, 75.7873, 'Asia/Kolkata'],
  ['lucknow', 'Lucknow', 'लखनऊ', 'লখনউ', 26.8467, 80.9462, 'Asia/Kolkata'],
  ['varanasi', 'Varanasi', 'वाराणसी', 'বারাণসী', 25.3176, 82.9739, 'Asia/Kolkata'],
  ['patna', 'Patna', 'पटना', 'পাটনা', 25.5941, 85.1376, 'Asia/Kolkata'],
  ['bhubaneswar', 'Bhubaneswar', 'भुवनेश्वर', 'ভুবনেশ্বর', 20.2961, 85.8245, 'Asia/Kolkata'],
  ['guwahati', 'Guwahati', 'गुवाहाटी', 'গুয়াহাটি', 26.1445, 91.7362, 'Asia/Kolkata'],
  ['bhopal', 'Bhopal', 'भोपाल', 'ভোপাল', 23.2599, 77.4126, 'Asia/Kolkata'],
  ['ujjain', 'Ujjain', 'उज्जैन', 'উজ্জয়িনী', 23.1765, 75.7885, 'Asia/Kolkata'],
  ['raipur', 'Raipur', 'रायपुर', 'রায়পুর', 21.2514, 81.6296, 'Asia/Kolkata'],
  ['ranchi', 'Ranchi', 'रांची', 'রাঁচি', 23.3441, 85.3096, 'Asia/Kolkata'],
  ['chandigarh', 'Chandigarh', 'चंडीगढ़', 'চণ্ডীগড়', 30.7333, 76.7794, 'Asia/Kolkata'],
  ['dehradun', 'Dehradun', 'देहरादून', 'দেহরাদুন', 30.3165, 78.0322, 'Asia/Kolkata'],
  ['shimla', 'Shimla', 'शिमला', 'শিমলা', 31.1048, 77.1734, 'Asia/Kolkata'],
  ['srinagar', 'Srinagar', 'श्रीनगर', 'শ্রীনগর', 34.0837, 74.7973, 'Asia/Kolkata'],
  ['leh', 'Leh', 'लेह', 'লেহ', 34.1526, 77.5771, 'Asia/Kolkata'],
  ['thiruvananthapuram', 'Thiruvananthapuram', 'तिरुवनंतपुरम', 'তিরুবনন্তপুরম', 8.5241, 76.9366, 'Asia/Kolkata'],
  ['panaji', 'Panaji', 'पणजी', 'পানাজি', 15.4909, 73.8278, 'Asia/Kolkata'],
  ['vijayawada', 'Vijayawada', 'विजयवाड़ा', 'বিজয়ওয়াড়া', 16.5062, 80.648, 'Asia/Kolkata'],
  ['itanagar', 'Itanagar', 'ईटानगर', 'ইটানগর', 27.0844, 93.6053, 'Asia/Kolkata'],
  ['imphal', 'Imphal', 'इंफाल', 'ইম্ফল', 24.817, 93.9368, 'Asia/Kolkata'],
  ['shillong', 'Shillong', 'शिलांग', 'শিলং', 25.5788, 91.8933, 'Asia/Kolkata'],
  ['aizawl', 'Aizawl', 'आइजोल', 'আইজল', 23.7271, 92.7176, 'Asia/Kolkata'],
  ['kohima', 'Kohima', 'कोहिमा', 'কোহিমা', 25.6751, 94.1086, 'Asia/Kolkata'],
  ['gangtok', 'Gangtok', 'गंगटोक', 'গ্যাংটক', 27.3389, 88.6065, 'Asia/Kolkata'],
  ['agartala', 'Agartala', 'अगरतला', 'আগরতলা', 23.8315, 91.2868, 'Asia/Kolkata'],
  ['siliguri', 'Siliguri', 'सिलीगुड़ी', 'শিলিগুড়ি', 26.7271, 88.3953, 'Asia/Kolkata'],
  ['puducherry', 'Puducherry', 'पुडुचेरी', 'পুদুচেরি', 11.9416, 79.8083, 'Asia/Kolkata'],
  ['portblair', 'Sri Vijaya Puram', 'श्री विजयपुरम', 'শ্রী বিজয়পুরম', 11.6234, 92.7265, 'Asia/Kolkata'],
  ['kavaratti', 'Kavaratti', 'कवरत्ती', 'কাভারত্তি', 10.5593, 72.6358, 'Asia/Kolkata'],
  ['daman', 'Daman', 'दमन', 'দমন', 20.3974, 72.8328, 'Asia/Kolkata'],
  ['dhaka', 'Dhaka', 'ढाका', 'ঢাকা', 23.8103, 90.4125, 'Asia/Dhaka'],
  ['chattogram', 'Chattogram', 'चट्टोग्राम', 'চট্টগ্রাম', 22.3569, 91.7832, 'Asia/Dhaka'],
  ['khulna', 'Khulna', 'खुलना', 'খুলনা', 22.8456, 89.5403, 'Asia/Dhaka'],
  ['rajshahi', 'Rajshahi', 'राजशाही', 'রাজশাহী', 24.3745, 88.6042, 'Asia/Dhaka'],
  ['sylhet', 'Sylhet', 'सिलहट', 'সিলেট', 24.8949, 91.8687, 'Asia/Dhaka'],
  ['barishal', 'Barishal', 'बरिशाल', 'বরিশাল', 22.701, 90.3535, 'Asia/Dhaka'],
  ['rangpur', 'Rangpur', 'रंगपुर', 'রংপুর', 25.7439, 89.2752, 'Asia/Dhaka'],
  ['mymensingh', 'Mymensingh', 'मैमनसिंह', 'ময়মনসিংহ', 24.7471, 90.4203, 'Asia/Dhaka'],
  ['kathmandu', 'Kathmandu', 'काठमांडू', 'কাঠমান্ডু', 27.7172, 85.324, 'Asia/Kathmandu'],
  ['colombo', 'Colombo', 'कोलंबो', 'কলম্বো', 6.9271, 79.8612, 'Asia/Colombo'],
  ['dubai', 'Dubai', 'दुबई', 'দুবাই', 25.2048, 55.2708, 'Asia/Dubai'],
  ['riyadh', 'Riyadh', 'रियाद', 'রিয়াদ', 24.7136, 46.6753, 'Asia/Riyadh'],
  ['doha', 'Doha', 'दोहा', 'দোহা', 25.2854, 51.531, 'Asia/Qatar'],
  ['singapore', 'Singapore', 'सिंगापुर', 'সিঙ্গাপুর', 1.3521, 103.8198, 'Asia/Singapore'],
  ['kualalumpur', 'Kuala Lumpur', 'कुआलालंपुर', 'কুয়ালালামপুর', 3.139, 101.6869, 'Asia/Kuala_Lumpur'],
  ['london', 'London', 'लंदन', 'লন্ডন', 51.5074, -0.1278, 'Europe/London'],
  ['newyork', 'New York', 'न्यूयॉर्क', 'নিউ ইয়র্ক', 40.7128, -74.006, 'America/New_York'],
  ['sanfrancisco', 'San Francisco', 'सैन फ्रांसिस्को', 'সান ফ্রান্সিসকো', 37.7749, -122.4194, 'America/Los_Angeles'],
  ['toronto', 'Toronto', 'टोरंटो', 'টরন্টো', 43.6532, -79.3832, 'America/Toronto'],
  ['sydney', 'Sydney', 'सिडनी', 'সিডনি', -33.8688, 151.2093, 'Australia/Sydney'],
]
export const CITIES = ROWS.map((r) => ({ id: r[0], names: { en: r[1], hi: r[2], bn: r[3] }, lat: r[4], lon: r[5], tz: r[6] }))
const BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c]))
export const cityById = (id) => BY_ID[id] || null
export const cityName = (city, locale) => city?.names?.[locale] || city?.names?.en || city?.name || ''
export const DEFAULT_CITY = 'delhi'

const STATE_CITY = {
  IN: { AN: 'portblair', AP: 'vijayawada', AR: 'itanagar', AS: 'guwahati', BR: 'patna', CH: 'chandigarh', CT: 'raipur', DN: 'daman', DL: 'delhi', GA: 'panaji', GJ: 'ahmedabad', HR: 'chandigarh', HP: 'shimla', JK: 'srinagar', JH: 'ranchi', KA: 'bengaluru', KL: 'thiruvananthapuram', LA: 'leh', LD: 'kavaratti', MP: 'bhopal', MH: 'mumbai', MN: 'imphal', ML: 'shillong', MZ: 'aizawl', NL: 'kohima', OR: 'bhubaneswar', PY: 'puducherry', PB: 'chandigarh', RJ: 'jaipur', SK: 'gangtok', TN: 'chennai', TG: 'hyderabad', TR: 'agartala', UP: 'lucknow', UK: 'dehradun', WB: 'kolkata' },
  BD: { BAR: 'barishal', CTG: 'chattogram', DHA: 'dhaka', KHU: 'khulna', MYM: 'mymensingh', RAJ: 'rajshahi', RAN: 'rangpur', SYL: 'sylhet' },
}
const COUNTRY_CITY = { IN: 'delhi', BD: 'dhaka', NP: 'kathmandu', LK: 'colombo', AE: 'dubai', SA: 'riyadh', QA: 'doha', SG: 'singapore', MY: 'kualalumpur', GB: 'london', US: 'newyork', CA: 'toronto', AU: 'sydney' }
const TZ_CITY = Object.fromEntries(CITIES.slice().reverse().map((c) => [c.tz, c.id]))
TZ_CITY['Asia/Kolkata'] = 'delhi'
TZ_CITY['Asia/Calcutta'] = 'delhi'
TZ_CITY['Asia/Dhaka'] = 'dhaka'

/** The city the Panchang page shows by default for a timezone, or null when the zone has none. */
export const cityForTz = (tz) => (TZ_CITY[tz] ? BY_ID[TZ_CITY[tz]] || null : null)

/** City id for a family member (birth city, then state capital, then country). */
export function cityIdFor(member, { birth = false } = {}) {
  if (birth && member?.birthCity && BY_ID[member.birthCity]) return member.birthCity
  const s = STATE_CITY[member?.country]?.[member?.state]
  if (s) return s
  if (COUNTRY_CITY[member?.country]) return COUNTRY_CITY[member.country]
  return null
}

/** Best guess from the phone's timezone. */
export function guessCityId() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (TZ_CITY[tz]) return TZ_CITY[tz]
  } catch { /* ignore */ }
  return DEFAULT_CITY
}

export function deviceTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' }
}

