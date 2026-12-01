import { useStore, setState } from './store'

// English text is the key. Anything missing here falls back to English.
const BN = {
  "Welcome back": "আবার স্বাগতম",
  "Register your shop": "আপনার দোকান রেজিস্টার করুন",
  "Create your account": "অ্যাকাউন্ট খুলুন",
  "Reset your PIN": "পিন রিসেট করুন",
  "Shop owner app: take jobs, print, get paid.": "দোকান মালিকের অ্যাপ: কাজ নিন, প্রিন্ট করুন, টাকা পান।",
  "Send from home. Print next door. No queue.": "বাসা থেকে পাঠান। পাশের দোকানে প্রিন্ট। কোনো লাইন নেই।",
  "Log in": "লগ ইন",
  "Sign up": "সাইন আপ",
  "Enter your phone number and 4-digit PIN.": "আপনার ফোন নম্বর আর ৪ সংখ্যার পিন দিন।",
  "Shop phone number": "দোকানের ফোন নম্বর",
  "Forgot PIN?": "পিন ভুলে গেছেন?",
  "We'll text you a code, you choose a 4-digit PIN, then you set your shop's address on the map.": "আমরা একটি কোড পাঠাব, আপনি ৪ সংখ্যার পিন বেছে নেবেন, তারপর ম্যাপে দোকানের ঠিকানা দেবেন।",
  "We'll text you a code to check it's your number. Then you choose a 4-digit PIN.": "নম্বরটি আপনার কিনা দেখতে আমরা একটি কোড পাঠাব। তারপর ৪ সংখ্যার পিন বেছে নিন।",
  "We'll text a one-time code to your number. Then you choose a new PIN.": "আপনার নম্বরে একটি ওয়ান-টাইম কোড যাবে। তারপর নতুন পিন বেছে নিন।",
  "Owner name": "মালিকের নাম",
  "Your name": "আপনার নাম",
  "Send SMS code": "এসএমএস কোড পাঠান",
  "Back to log in": "লগ ইনে ফিরুন",
  "Demo: no real SMS is sent. Your code this time is": "ডেমো: আসল এসএমএস যায় না। এবারের কোড",
  "Use code from SMS": "এসএমএসের কোড বসান",
  "Send a new code": "নতুন কোড পাঠান",
  "Enter the one-time code sent to": "এই নম্বরে পাঠানো কোডটি দিন:",
  "Number verified. Choose a 4-digit PIN. You will use it to log in.": "নম্বর যাচাই হয়েছে। ৪ সংখ্যার পিন বেছে নিন। এটা দিয়েই লগ ইন করবেন।",
  "Number verified. Choose a new 4-digit PIN.": "নম্বর যাচাই হয়েছে। নতুন ৪ সংখ্যার পিন বেছে নিন।",
  "Next: shop address": "পরের ধাপ: দোকানের ঠিকানা",
  "Create account": "অ্যাকাউন্ট খুলুন",
  "Save PIN and log in": "পিন সেভ করে লগ ইন",
  "Last step: where is your shop? Type the address, or tap \"I'm at my shop\" to use your phone's exact location. Customers get directions to this pin. It stays saved until you change it in Profile.": "শেষ ধাপ: আপনার দোকান কোথায়? ঠিকানা লিখুন, অথবা ফোনের সঠিক লোকেশন নিতে \"আমি দোকানে আছি\" চাপুন। গ্রাহকরা এই পিনেই পথ দেখবে। প্রোফাইল থেকে না বদলানো পর্যন্ত এটা সেভ থাকবে।",
  "Yes, this is my shop": "হ্যাঁ, এটাই আমার দোকান",
  "Shop address": "দোকানের ঠিকানা",
  "House, road, area, city": "বাড়ি, রোড, এলাকা, শহর",
  "Find on map": "ম্যাপে খুঁজুন",
  "I'm at my shop": "আমি দোকানে আছি",
  "Finding you…": "খোঁজা হচ্ছে…",
  "Type your address to see it on the map.": "ম্যাপে দেখতে ঠিকানা লিখুন।",
  "Exact pin from your phone:": "ফোন থেকে সঠিক পিন:",
  "This browser cannot share your location. Type the address instead.": "এই ব্রাউজার লোকেশন দিতে পারে না। ঠিকানা লিখুন।",
  "Location permission was not given. Type the address instead.": "লোকেশনের অনুমতি দেওয়া হয়নি। ঠিকানা লিখুন।",
  "This number already has an account. Log in with your PIN instead.": "এই নম্বরে আগেই অ্যাকাউন্ট আছে। পিন দিয়ে লগ ইন করুন।",
  "No account found for this number. Sign up first.": "এই নম্বরে কোনো অ্যাকাউন্ট নেই। আগে সাইন আপ করুন।",
  "That code is not right. Check the SMS and try again.": "কোডটি ঠিক নয়। এসএমএস দেখে আবার চেষ্টা করুন।",
  "Choose 4 digits.": "৪টি সংখ্যা দিন।",
  "The two PINs don't match. Try again.": "দুটি পিন মেলেনি। আবার চেষ্টা করুন।",
  "That PIN is too easy to guess. Pick another one.": "এই পিন খুব সহজ। অন্য একটি বেছে নিন।",
  "Wrong PIN. Try again, or tap \"Forgot PIN\".": "ভুল পিন। আবার চেষ্টা করুন, বা \"পিন ভুলে গেছেন?\" চাপুন।",
  "PIN": "পিন",
  // customer nav + home
  Home: 'হোম', Shops: 'দোকান', Files: 'ফাইল', History: 'ইতিহাস', Profile: 'প্রোফাইল',
  Hi: 'হ্যালো', 'Print without the queue': 'লাইন ছাড়াই প্রিন্ট',
  'Send a file from home, see the exact price, and pick it up on your way.': 'বাসা থেকে ফাইল পাঠান, সঠিক দাম দেখুন, আর যাওয়ার পথে তুলে নিন।',
  'Upload file': 'ফাইল আপলোড', 'Scan a page': 'পাতা স্ক্যান', 'Make a CV': 'সিভি বানান',
  'Active jobs': 'চলমান কাজ', 'Your shops': 'আপনার দোকান', Open: 'খোলা', Closed: 'বন্ধ',
  'Shops see you as': 'দোকান আপনাকে দেখে', 'Your files are removed from the shop 24 hours after printing.': 'প্রিন্টের ২৪ ঘণ্টা পর দোকান থেকে আপনার ফাইল মুছে যায়।',
  // history
  'Print jobs': 'প্রিন্ট কাজ', 'Spent, all shops': 'মোট খরচ', Today: 'আজ', Yesterday: 'গতকাল',
  'Newest first': 'নতুনগুলো আগে', Shared: 'পাঠানো', 'No files shared yet.': 'এখনো কোনো ফাইল পাঠানো হয়নি।',
  'Waiting for shop': 'দোকানের অপেক্ষায়', 'Returned by shop': 'দোকান ফেরত দিয়েছে', 'Approve summary': 'সারসংক্ষেপ অনুমোদন করুন',
  'Approved, ready to print': 'অনুমোদিত, প্রিন্টের অপেক্ষায়', 'Printed, ready to pay': 'প্রিন্ট হয়েছে, টাকা দিন', Done: 'সম্পন্ন', Cancelled: 'বাতিল',
  // profile (both)
  'Your account': 'আপনার অ্যাকাউন্ট', Name: 'নাম', 'Phone number': 'ফোন নম্বর', 'Member since': 'সদস্য হয়েছেন',
  Language: 'ভাষা', 'App language': 'অ্যাপের ভাষা', Security: 'নিরাপত্তা', 'Change PIN': 'পিন পরিবর্তন',
  'Current PIN': 'বর্তমান পিন', 'New PIN': 'নতুন পিন', 'Type it again': 'আবার লিখুন', 'Save new PIN': 'নতুন পিন সেভ করুন',
  Cancel: 'বাতিল', 'Sign out': 'সাইন আউট', Save: 'সেভ', Edit: 'এডিট', 'PIN changed.': 'পিন বদলানো হয়েছে।',
  'Wrong current PIN.': 'বর্তমান পিন ভুল।', "The two PINs don't match.": 'দুটি পিন মেলেনি।', 'That PIN is too easy to guess.': 'এই পিন খুব সহজ।',
  'Privacy': 'গোপনীয়তা', 'Shops only see your first name and the last 3 digits of your number.': 'দোকান শুধু আপনার নামের প্রথম অংশ আর নম্বরের শেষ ৩ ডিজিট দেখে।',
  'Saved': 'সেভ হয়েছে', 'Jobs': 'কাজ', 'Spent': 'খরচ', 'Shops used': 'দোকান',
  // shop
  Queue: 'কিউ', Ledger: 'হিসাব', Shop: 'দোকান', "Today's queue": 'আজকের কিউ', "Today's ledger": 'আজকের হিসাব', 'Shop setup': 'দোকান সেটআপ',
  'On duty': 'চালু', 'Off duty': 'বন্ধ', 'Needs you': 'আপনার কাজ', 'Waiting for customer': 'গ্রাহকের অপেক্ষায়', 'Done today': 'আজ সম্পন্ন',
  'No jobs yet today.': 'আজ এখনো কোনো কাজ নেই।', 'Price list': 'দামের তালিকা', 'Shop details': 'দোকানের তথ্য',
  'Shop profile': 'দোকানের প্রোফাইল', Owner: 'মালিক', 'Shop name': 'দোকানের নাম', Area: 'এলাকা', Address: 'ঠিকানা',
  'Opening hours': 'খোলার সময়', Printer: 'প্রিন্টার', Rating: 'রেটিং', 'This week': 'এই সপ্তাহ', 'Jobs done': 'কাজ শেষ', Earned: 'আয়',
  'New: check and send summary': 'নতুন: দেখে সারসংক্ষেপ পাঠান', 'Waiting for customer OK': 'গ্রাহকের সম্মতির অপেক্ষা', 'Sent back to customer': 'গ্রাহককে ফেরত',
  'Customer OK: print now': 'গ্রাহক রাজি: এখন প্রিন্ট করুন', 'Printed: take payment': 'প্রিন্ট শেষ: টাকা নিন', Paid: 'পরিশোধিত',
  'Send summary to customer': 'গ্রাহককে সারসংক্ষেপ পাঠান', "Undo, something's wrong": 'ফেরত দিন, কিছু ভুল আছে', 'Approve and print': 'অনুমোদন ও প্রিন্ট',
  'Confirm payment': 'পেমেন্ট নিশ্চিত করুন', Timeline: 'সময়রেখা', 'Print view': 'প্রিন্ট ভিউ',
  'Only this file is open. Other customers’ files stay hidden until you finish.': 'শুধু এই ফাইলটি খোলা। কাজ শেষ না হওয়া পর্যন্ত অন্য গ্রাহকদের ফাইল লুকানো থাকবে।',
  'Exit print view': 'প্রিন্ট ভিউ বন্ধ করুন', 'Printing': 'প্রিন্ট হচ্ছে', sheets: 'শিট', pages: 'পৃষ্ঠা', copies: 'কপি',
  'End the day and save': 'দিন শেষ করে সেভ করুন', 'Past days': 'আগের দিনগুলো', 'earned today, recorded automatically': 'আজকের আয়, নিজে থেকেই হিসাব হয়েছে',
  Cash: 'নগদ', 'Shop location': 'দোকানের লোকেশন', 'Saved. Customers get directions here until you change it.': 'সেভ করা আছে। আপনি না বদলানো পর্যন্ত গ্রাহকরা এখানেই পথ দেখবে।', 'Moved shop? Change address': 'দোকান সরিয়েছেন? ঠিকানা বদলান', 'Save new location': 'নতুন লোকেশন সেভ করুন', 'No payments yet today.': 'আজ এখনো কোনো পেমেন্ট নেই।',
}

export function useLang(side) {
  return useStore((s) => s.lang?.[side] || 'en')
}
export function setLang(side, v) {
  setState((s) => ({ lang: { ...(s.lang || {}), [side]: v } }))
}
export function useT(side) {
  const lang = useLang(side)
  return (k) => (lang === 'bn' ? BN[k] ?? k : k)
}
const BN_DIGITS = '০১২৩৪৫৬৭৮৯'
export const bnNum = (lang, v) => (lang === 'bn' ? String(v).replace(/\d/g, (d) => BN_DIGITS[d]) : String(v))
