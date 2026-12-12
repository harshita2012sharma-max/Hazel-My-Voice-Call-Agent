// lines.js — Hazel jo kuch bhi bolti hai, sab yahan. Wording badalni ho to sirf yeh file edit karo.
// Rule: chhote sentences, cheerful, Hinglish, saaf.

export const L = {
  wake: 'Haan ji? Boliye!',
  askCommand: 'Bolo, kisko call karun?',
  confirm: (name, msg, whenText) => whenText === 'abhi'
    ? `Okay! ${name} ko abhi call karungi aur bolungi: ${msg}. Sahi hai?`
    : `Okay! ${name} ko ${whenText} call karungi aur bolungi: ${msg}. Sahi hai?`,
  askAgainYesNo: 'Haan ya nahi? Ek baar phir boliye.',
  whatsWrong: 'Achha, kya galat hai? Poori baat phir se boliye.',
  scheduled: 'Done! Call set ho gayi. Time pe main kar dungi.',
  callingNow: (name) => `${name} ko call laga rahi hoon!`,
  delivered: (name) => `Yay! ${name} ne call uthaya aur message pahunch gaya.`,
  noAnswer: (name) => `${name} ne call nahi uthaya.`,
  retryLater: 'Main 10 minute baad phir try karungi.',
  gaveUp: 'Dobara bhi nahi uthaya. Aap khud ek baar call kar lena.',
  failed: (reason) => `Oops, call nahi lagi. ${reason}`,
  notFound: 'Ye naam contacts mein nahi mila. Kaun?',
  whichOne: (names) => `Kaun wale? ${names.join(' ya ')}?`,
  askMessage: (name) => `${name} ko kya bolun?`,
  tooLong: 'Message thoda lamba hai. Chhota karke boliye na.',
  pastTime: 'Ye time to nikal gaya. Kab karun?',
  duplicate: (name, whenText) => `${name} ki ${whenText} ki call pehle se hai. Ek aur lagaun?`,
  listEmpty: 'Abhi koi call scheduled nahi hai.',
  list: (items) => `${items.length} call${items.length > 1 ? 's' : ''} baaki hain: `
    + items.map((i) => `${i.contactName}, ${i.whenText}`).join('. ') + '.',
  cancelled: (name) => `${name} wali call cancel kar di.`,
  nothingToCancel: 'Cancel karne ke liye koi call nahi mili.',
  missed: (name, whenText) => `Oh no, ${name} wali ${whenText} ki call miss ho gayi. Abhi kar doon?`,
  confirmContact: (name, phone) => `${name} ka number ${phone.split('').join(' ')} save karun?`,
  contactSaved: (name) => `${name} save ho gaya!`,
  badNumber: 'Number sahi nahi laga. 10 digit wala number boliye.',
  noNet: 'Net nahi chal raha. Internet on karke phir boliye.',
  didntGet: 'Sorry, samajh nahi aaya. Ek baar phir boliye?',
  didntHear: 'Kuch sunai nahi diya.',
  serverBusy: 'Thoda ruk ke phir boliye, main abhi busy hoon.',
  bye: 'Bye bye! Zaroorat ho to bulana.',
  micBlocked: 'Mujhe mic ki permission chahiye. Settings mein allow kar do na.',
  pinWrong: 'PIN galat hai. Settings mein sahi PIN daaliye.',
  setupNeeded: 'Pehle Settings mein Hazel ka setup kar lo.',
};
