// Regional data for location-aware tips. Everything here runs on the device.
// Seasons follow the India Meteorological Department's broad pattern
// (summer Mar–May/Jun, south-west monsoon Jun–Sep, north-east monsoon
// Oct–Dec in Tamil Nadu, winter Dec–Feb in the north and east).

export const COUNTRIES = ['IN', 'BD', 'NP', 'LK', 'AE', 'SA', 'QA', 'SG', 'MY', 'GB', 'US', 'CA', 'AU', 'OTHER']

// code, names (en / hi / bn), broad climate zone
export const STATES = {
  IN: [
    ['AN', 'Andaman and Nicobar Islands', 'अंडमान और निकोबार द्वीपसमूह', 'আন্দামান ও নিকোবর দ্বীপপুঞ্জ', 'south'],
    ['AP', 'Andhra Pradesh', 'आंध्र प्रदेश', 'অন্ধ্রপ্রদেশ', 'south'],
    ['AR', 'Arunachal Pradesh', 'अरुणाचल प्रदेश', 'অরুণাচল প্রদেশ', 'northeast'],
    ['AS', 'Assam', 'असम', 'আসাম', 'northeast'],
    ['BR', 'Bihar', 'बिहार', 'বিহার', 'east'],
    ['CH', 'Chandigarh', 'चंडीगढ़', 'চণ্ডীগড়', 'north'],
    ['CT', 'Chhattisgarh', 'छत्तीसगढ़', 'ছত্তিশগড়', 'central'],
    ['DN', 'Dadra and Nagar Haveli and Daman and Diu', 'दादरा और नगर हवेली और दमन और दीव', 'দাদরা ও নগর হাভেলি এবং দমন ও দিউ', 'west'],
    ['DL', 'Delhi', 'दिल्ली', 'দিল্লি', 'north'],
    ['GA', 'Goa', 'गोवा', 'গোয়া', 'west'],
    ['GJ', 'Gujarat', 'गुजरात', 'গুজরাট', 'west'],
    ['HR', 'Haryana', 'हरियाणा', 'হরিয়ানা', 'north'],
    ['HP', 'Himachal Pradesh', 'हिमाचल प्रदेश', 'হিমাচল প্রদেশ', 'north'],
    ['JK', 'Jammu and Kashmir', 'जम्मू और कश्मीर', 'জম্মু ও কাশ্মীর', 'north'],
    ['JH', 'Jharkhand', 'झारखंड', 'ঝাড়খণ্ড', 'east'],
    ['KA', 'Karnataka', 'कर्नाटक', 'কর্ণাটক', 'south'],
    ['KL', 'Kerala', 'केरल', 'কেরালা', 'south'],
    ['LA', 'Ladakh', 'लद्दाख', 'লাদাখ', 'north'],
    ['LD', 'Lakshadweep', 'लक्षद्वीप', 'লাক্ষাদ্বীপ', 'south'],
    ['MP', 'Madhya Pradesh', 'मध्य प्रदेश', 'মধ্যপ্রদেশ', 'central'],
    ['MH', 'Maharashtra', 'महाराष्ट्र', 'মহারাষ্ট্র', 'west'],
    ['MN', 'Manipur', 'मणिपुर', 'মণিপুর', 'northeast'],
    ['ML', 'Meghalaya', 'मेघालय', 'মেঘালয়', 'northeast'],
    ['MZ', 'Mizoram', 'मिज़ोरम', 'মিজোরাম', 'northeast'],
    ['NL', 'Nagaland', 'नागालैंड', 'নাগাল্যান্ড', 'northeast'],
    ['OR', 'Odisha', 'ओडिशा', 'ওড়িশা', 'east'],
    ['PY', 'Puducherry', 'पुडुचेरी', 'পুদুচেরি', 'south'],
    ['PB', 'Punjab', 'पंजाब', 'পাঞ্জাব', 'north'],
    ['RJ', 'Rajasthan', 'राजस्थान', 'রাজস্থান', 'north'],
    ['SK', 'Sikkim', 'सिक्किम', 'সিকিম', 'northeast'],
    ['TN', 'Tamil Nadu', 'तमिलनाडु', 'তামিলনাড়ু', 'south'],
    ['TG', 'Telangana', 'तेलंगाना', 'তেলেঙ্গানা', 'south'],
    ['TR', 'Tripura', 'त्रिपुरा', 'ত্রিপুরা', 'northeast'],
    ['UP', 'Uttar Pradesh', 'उत्तर प्रदेश', 'উত্তরপ্রদেশ', 'north'],
    ['UK', 'Uttarakhand', 'उत्तराखंड', 'উত্তরাখণ্ড', 'north'],
    ['WB', 'West Bengal', 'पश्चिम बंगाल', 'পশ্চিমবঙ্গ', 'east'],
  ],
  BD: [
    ['BAR', 'Barishal', 'बरिशाल', 'বরিশাল', 'bd'],
    ['CTG', 'Chattogram', 'चट्टोग्राम', 'চট্টগ্রাম', 'bd'],
    ['DHA', 'Dhaka', 'ढाका', 'ঢাকা', 'bd'],
    ['KHU', 'Khulna', 'खुलना', 'খুলনা', 'bd'],
    ['MYM', 'Mymensingh', 'मैमनसिंह', 'ময়মনসিংহ', 'bd'],
    ['RAJ', 'Rajshahi', 'राजशाही', 'রাজশাহী', 'bd'],
    ['RAN', 'Rangpur', 'रंगपुर', 'রংপুর', 'bd'],
    ['SYL', 'Sylhet', 'सिलहट', 'সিলেট', 'bd'],
  ],
}
const LANG_COL = { en: 1, hi: 2, bn: 3 }

export function stateName(country, code, locale) {
  const row = STATES[country]?.find((s) => s[0] === code)
  return row ? row[LANG_COL[locale] || 1] : null
}

export function countryName(code, locale) {
  if (!code || code === 'OTHER') return null
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(code) } catch { return code }
}

/** Best guess of the country from the phone's timezone, for pre-filling the profile. */
export function guessCountry() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const byTz = { 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dhaka': 'BD', 'Asia/Kathmandu': 'NP', 'Asia/Katmandu': 'NP', 'Asia/Colombo': 'LK', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Europe/London': 'GB', 'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU' }
    if (byTz[tz]) return byTz[tz]
    if (tz.startsWith('America/')) return /Toronto|Vancouver|Edmonton|Winnipeg|Halifax/.test(tz) ? 'CA' : 'US'
  } catch { /* ignore */ }
  return ''
}

function zoneOf(member) {
  if (member.country === 'IN') return STATES.IN.find((s) => s[0] === member.state)?.[4] || 'india'
  if (member.country === 'BD') return 'bd'
  if (member.country === 'NP') return 'north'
  return null
}

/** Current season for this member's region: 'heat' | 'monsoon' | 'cold' | null. */
export function seasonFor(member, date = new Date()) {
  const m = date.getMonth() + 1
  const zone = zoneOf(member)
  if (!zone) return null
  if (zone === 'bd') return m >= 3 && m <= 5 ? 'heat' : m >= 6 && m <= 10 ? 'monsoon' : m === 12 || m <= 1 ? 'cold' : null
  if (member.state === 'TN' || member.state === 'PY') return m >= 3 && m <= 5 ? 'heat' : m >= 10 && m <= 12 ? 'monsoon' : null
  if (zone === 'south') return m >= 3 && m <= 5 ? 'heat' : m >= 6 && m <= 9 ? 'monsoon' : null
  if (zone === 'northeast') return m >= 5 && m <= 9 ? 'monsoon' : m === 12 || m <= 2 ? 'cold' : null
  if (zone === 'india') return m >= 4 && m <= 6 ? 'heat' : m >= 7 && m <= 9 ? 'monsoon' : null
  // north / central / west / east
  if (m >= 4 && m <= 6) return 'heat'
  if (m >= 7 && m <= 9) return 'monsoon'
  if ((m === 12 || m <= 2) && zone !== 'west') return 'cold'
  return null
}

/** Key for a regional fruit-and-veg idea (text in messages: regional.food.<key>). */
export function foodKeyFor(member) {
  const zone = zoneOf(member)
  return zone && zone !== 'india' ? zone : member.country === 'IN' ? 'india' : null
}
