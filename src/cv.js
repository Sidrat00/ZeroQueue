// CV "AI" writer. In the prototype this is a template engine that polishes the
// customer's answers; the production app sends the answers to an LLM.
const cap = (s = '') => s.trim().replace(/^./, (m) => m.toUpperCase())
const list = (s = '') => s.split(/[,\n،]+/).map((x) => cap(x)).filter(Boolean)

export const CV_SAMPLE = {
  en: { name: 'Nafisa Rahman', phone: '01755-321217', email: 'nafisa.r@example.com', address: 'Merul Badda, Dhaka', goal: 'junior web developer', degree: 'BSc in Computer Science (ongoing)', school: 'BRAC University', year: '2026', result: 'CGPA 3.72', degree2: 'HSC, Science', school2: 'Viqarunnisa Noon College', year2: '2021', result2: 'GPA 5.00', experience: 'Teaching assistant for programming course, built a library website for my department', skills: 'JavaScript, React, Python, MS Office, communication', languages: 'Bangla, English' },
  bn: { name: 'নাফিসা রহমান', phone: '01755-321217', email: 'nafisa.r@example.com', address: 'মেরুল বাড্ডা, ঢাকা', goal: 'জুনিয়র ওয়েব ডেভেলপার', degree: 'বিএসসি, কম্পিউটার সায়েন্স (চলমান)', school: 'ব্র্যাক বিশ্ববিদ্যালয়', year: '২০২৬', result: 'সিজিপিএ ৩.৭২', degree2: 'এইচএসসি, বিজ্ঞান', school2: 'ভিকারুননিসা নূন কলেজ', year2: '২০২১', result2: 'জিপিএ ৫.০০', experience: 'প্রোগ্রামিং কোর্সে টিচিং অ্যাসিস্ট্যান্ট, বিভাগের জন্য লাইব্রেরি ওয়েবসাইট তৈরি', skills: 'জাভাস্ক্রিপ্ট, রিঅ্যাক্ট, পাইথন, এমএস অফিস, যোগাযোগ দক্ষতা', languages: 'বাংলা, ইংরেজি' },
}

export const CV_QUESTIONS = {
  en: [
    ['name', 'Your full name'], ['phone', 'Phone number'], ['email', 'Email'], ['address', 'Where do you live?'],
    ['goal', 'What job do you want?'], ['degree', 'Latest degree or class'], ['school', 'Institution'], ['year', 'Year'], ['result', 'Result'],
    ['degree2', 'Previous degree (optional)'], ['school2', 'Institution'], ['year2', 'Year'], ['result2', 'Result'],
    ['experience', 'Work, tuition or projects (separate with commas)'], ['skills', 'Skills (separate with commas)'], ['languages', 'Languages'],
  ],
  bn: [
    ['name', 'আপনার পুরো নাম'], ['phone', 'ফোন নম্বর'], ['email', 'ইমেইল'], ['address', 'ঠিকানা'],
    ['goal', 'কোন চাকরি চান?'], ['degree', 'সর্বশেষ ডিগ্রি'], ['school', 'প্রতিষ্ঠান'], ['year', 'সাল'], ['result', 'ফলাফল'],
    ['degree2', 'আগের ডিগ্রি (ঐচ্ছিক)'], ['school2', 'প্রতিষ্ঠান'], ['year2', 'সাল'], ['result2', 'ফলাফল'],
    ['experience', 'কাজ, টিউশন বা প্রজেক্ট (কমা দিয়ে আলাদা করুন)'], ['skills', 'দক্ষতা (কমা দিয়ে)'], ['languages', 'ভাষা'],
  ],
}

export function writeCV(a, lang) {
  const bn = lang === 'bn'
  const skills = list(a.skills)
  const objective = bn
    ? `${a.goal || 'একটি চ্যালেঞ্জিং পদে'} হিসেবে কাজ করতে আগ্রহী একজন পরিশ্রমী ও দায়িত্বশীল ${a.degree ? a.degree.split(/[,(]/)[0].trim() + ' শিক্ষার্থী' : 'প্রার্থী'}। ${skills.slice(0, 3).join(', ')} বিষয়ে দক্ষতা কাজে লাগিয়ে প্রতিষ্ঠানের লক্ষ্য অর্জনে অবদান রাখতে চাই।`
    : `Motivated and dependable ${a.degree ? a.degree.split(/[,(]/)[0].trim() + ' student' : 'candidate'} seeking a position as a ${a.goal || 'team member'}. Brings hands-on skills in ${skills.slice(0, 3).join(', ') || 'a range of areas'} and is eager to learn quickly and contribute to the team's goals from day one.`
  const edu = [[a.degree, a.school, a.year, a.result], [a.degree2, a.school2, a.year2, a.result2]].filter((e) => e[0])
  const exp = list(a.experience).map((e) => (bn ? e : e.replace(/^(Built|Made|Did)\b/i, (m) => ({ built: 'Designed and built', made: 'Created', did: 'Completed' }[m.toLowerCase()]))))
  return {
    lang, name: a.name, contact: [a.phone, a.email, a.address].filter(Boolean).join('  ·  '),
    headings: bn ? { obj: 'ক্যারিয়ারের লক্ষ্য', edu: 'শিক্ষাগত যোগ্যতা', exp: 'অভিজ্ঞতা ও প্রজেক্ট', skills: 'দক্ষতা', lang: 'ভাষা', ref: 'রেফারেন্স', refText: 'চাহিদা অনুযায়ী প্রদান করা হবে।' }
      : { obj: 'Career objective', edu: 'Education', exp: 'Experience and projects', skills: 'Skills', lang: 'Languages', ref: 'References', refText: 'Available on request.' },
    objective, edu, exp, skills, languages: list(a.languages),
  }
}
