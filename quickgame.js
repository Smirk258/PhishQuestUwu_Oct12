/**
 * File: quickgame.js
 * Feature: Quick Game Mode (Endless Procedural Practice)
 * Purpose: Unlocks once a player earns a perfect 10/10 on all 30 mission scenarios.
 *          Procedurally generates non-repeating phishing & safe scenarios across all
 *          6 categories (email, links, website, chat, popup, wifi), grades picks
 *          including "Nothing suspicious" safe rounds, and displays inline explanations.
 */
/* PhishQuest Quick Game: endless practice, no points.
   Unlocks when all 30 mission scenarios have a perfect 10/10. */
(function () {
'use strict';

// Randomization helpers for scenario generation and shuffling.
const rand = n => Math.floor(Math.random() * n);
const pick = a => a[rand(a.length)];
const chance = p => Math.random() < p;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const some = (a, n) => shuffle(a).slice(0, n);

/* ---------- Made-up organisations (none are real) ---------- */
const ORGS = [
  { name: 'LumaPay', word: 'lumapay', dom: 'lumapay.ph', kind: 'e-wallet', color: '#2563eb' },
  { name: 'ShopTala', word: 'shoptala', dom: 'shoptala.com.ph', kind: 'online shop', color: '#ea580c' },
  { name: 'Kargo Dali', word: 'kargodali', dom: 'kargodali.ph', kind: 'courier', color: '#b45309' },
  { name: 'Bayanihan Savings', word: 'bayanihansavings', dom: 'bayanihansavings.com', kind: 'bank', color: '#047857' },
  { name: 'Mabini State University', word: 'mabinistate', dom: 'mabinistate.edu.ph', kind: 'university', color: '#7c2d12' },
  { name: 'StreamBayo', word: 'streambayo', dom: 'streambayo.com', kind: 'streaming service', color: '#be123c' },
  { name: 'Liwanag Electric', word: 'liwanagelectric', dom: 'liwanagelectric.ph', kind: 'power company', color: '#a16207' },
  { name: 'TaraNet Mobile', word: 'taranet', dom: 'taranet.com.ph', kind: 'mobile network', color: '#6d28d9' },
  { name: 'CloudKubo', word: 'cloudkubo', dom: 'cloudkubo.com', kind: 'file storage', color: '#0369a1' },
  { name: 'GameSari', word: 'gamesari', dom: 'gamesari.net', kind: 'game store', color: '#4338ca' },
  { name: 'MediSigla Clinic', word: 'medisigla', dom: 'medisigla.ph', kind: 'clinic', color: '#0f766e' },
  { name: 'LakbayAir', word: 'lakbayair', dom: 'lakbayair.com', kind: 'airline', color: '#1d4ed8' }
];
const PEOPLE = ['Andrea', 'Paolo', 'Bianca', 'Joshua', 'Kyla', 'Miguel', 'Trisha', 'Nathan', 'Camille', 'Rafael', 'Jasmine', 'Carlo', 'Angelica', 'Vince'];

/** Generate a deceptive lookalike hostname (extra words, subdomain spoofing, typosquat, TLD swap, or homoglyph). */
function fakeDomain(o) {
  const w = o.word;
  const doubled = (() => { const i = 1 + rand(w.length - 2); return w.slice(0, i) + w[i] + w.slice(i); })();
  const swaps = [['o', '0'], ['l', '1'], ['i', '1'], ['m', 'rn']].filter(s => w.includes(s[0]));
  const list = [
    { host: `${w}-${pick(['secure', 'verify', 'support', 'rewards', 'update', 'helpdesk'])}.${pick(['com', 'net', 'co', 'info'])}`, why: 'extra words were added to the name, which makes it a completely different domain' },
    { host: `${w}.${pick(['account-check', 'login-portal', 'user-verify', 'web-confirm'])}.${pick(['xyz', 'top', 'site', 'click'])}`, why: 'the organisation name is only a subdomain; the real owner is the part just before the ending' },
    { host: `${doubled}.com`, why: 'one letter is doubled' },
    { host: `${w}.${pick(['xyz', 'top', 'live', 'buzz', 'icu'])}`, why: 'the ending is different from the official one' }
  ];
  if (swaps.length) { const s = pick(swaps); list.push({ host: `${w.replace(s[0], s[1])}.com`, why: `'${s[1]}' is used to imitate '${s[0]}'` }); }
  return pick(list.filter(x => x.host !== o.dom));
}

const known = o => `The official website of ${o.name} (${o.kind}) is <b>${o.dom}</b>.`;
const spot = (flag, name, text) => flag ? { flag: true, name, why: text } : { flag: false, name, safe: text };
const money = () => '₱' + pick([49, 85, 120, 250, 399, 780, 1250, 3400]).toLocaleString('en-US');
const ref = () => pick(['TX', 'REF', 'ORD', 'ACC', 'CASE']) + '-' + (100000 + rand(900000));
const clock = () => `${1 + rand(11)}:${String(rand(60)).padStart(2, '0')} ${pick(['AM', 'PM'])}`;

/* About one round in four has no red flags at all. The player answers those with the
   "Nothing suspicious" button, so selecting nothing and pressing Check still shows the
   "Nothing selected yet" warning. */
const SAFE_ROUNDS = true;

/* Chooses which parts are red flags.
   `strong` parts prove a scam; `extra` parts only appear together with a strong one. */
function chooseFlags(strong, extra) {
  if (SAFE_ROUNDS && chance(0.25)) return new Set();
  return new Set([...some(strong, 1 + rand(Math.min(2, strong.length))), ...extra.filter(() => chance(0.4))]);
}

/* ---------- 1. Email ---------- */
/** Generate a randomized email phishing (or safe) scenario with sender, link, ask, and subject hotspots. */
function genEmail() {
  const o = pick(ORGS), you = pick(PEOPLE);
  const f = chooseFlags(['from', 'link', 'ask'], ['subject', 'replyto']);
  const fake = fakeDomain(o);
  const topic = pick([
    { s: 'Your monthly statement is ready', b: 'A new statement for your account has been prepared.', btn: 'View statement', path: 'statements' },
    { s: 'We updated our privacy notice', b: 'We have made some changes to how we describe our privacy practices.', btn: 'Read the changes', path: 'privacy' },
    { s: `Receipt for ${money()}`, b: 'Thank you. Your payment has been recorded.', btn: 'See receipt', path: 'receipts' },
    { s: 'Scheduled maintenance this weekend', b: 'Some services may be slow on Sunday from 1 AM to 3 AM.', btn: 'Maintenance details', path: 'status' },
    { s: 'A new sign-in to your account', b: 'We noticed a sign-in from a new device. If this was you, no action is needed.', btn: 'Review activity', path: 'security' }
  ]);
  const urgent = pick(['FINAL WARNING: account closes tonight', 'Act within 1 hour or lose access', 'URGENT: your account is suspended', 'Last chance to stop a penalty']);
  const ask = pick([
    { t: 'Reply to this email with your password so we can keep your account open.', n: 'Password request', w: 'No organisation needs you to send your password by email.' },
    { t: 'Send us the 6-digit code we just texted you to finish the check.', n: 'OTP request', w: 'A one-time code is a key to your account. Anyone asking for it is trying to get in.' },
    { t: `Pay a ${money()} release fee to the personal wallet number in our next message.`, n: 'Payment to a personal number', w: 'Real organisations do not collect fees through a personal wallet number.' },
    { t: 'Attach a clear photo of both sides of your ATM card in your reply.', n: 'Card photo request', w: 'A photo of your card gives away the details needed to use it.' }
  ]);
  const normal = pick(['If you have questions, contact us through our official website.', 'We will never ask for your password or one-time code.', 'You can also check this by opening our app yourself.']);
  const local = pick(['no-reply', 'notices', 'support', 'service']);
  const email = {
    fromName: o.name, fromAddr: `${local}@${f.has('from') ? fake.host : o.dom}`,
    to: `${you.toLowerCase()}@gmail.com`, time: clock(),
    subject: f.has('subject') ? urgent : topic.s,
    greeting: `Hi ${you},`,
    body: [{ text: topic.b }, { text: f.has('ask') ? ask.t : normal, hs: 'ask' }],
    button: { text: topic.btn, url: `https://${f.has('link') ? fakeDomain(o).host : 'www.' + o.dom}/${topic.path}` },
    signature: `${o.name} ${pick(['Team', 'Customer Care', 'Notifications'])}`
  };
  const hotspots = {
    from: spot(f.has('from'), 'Sender address', f.has('from') ? `The official domain is ${o.dom}. In '${fake.host}', ${fake.why}.` : `This address uses the official domain, ${o.dom}.`),
    subject: spot(f.has('subject'), 'Subject line', f.has('subject') ? 'A threat with a very short deadline is meant to rush you.' : 'This is a calm, ordinary subject.'),
    ask: spot(f.has('ask'), f.has('ask') ? ask.n : 'Closing advice', f.has('ask') ? ask.w : 'This line asks for nothing sensitive.'),
    cta: spot(f.has('link'), 'Button link', f.has('link') ? `Hovering shows a link that is not on ${o.dom}.` : `The link stays on the official domain, ${o.dom}.`),
    greeting: spot(false, 'Greeting', 'A greeting with your name is normal, though it does not prove an email is safe.'),
    signature: spot(false, 'Signature', 'A sign-off is easy to copy and is not evidence either way.')
  };
  if (f.has('replyto')) {
    email.replyTo = `${o.word}.desk@${pick(['mail-inbox.top', 'quickreply.site', 'freepost.click'])}`;
    hotspots.replyto = spot(true, 'Reply-To address', 'Your reply would go to a different, unrelated domain.');
  }
  return { type: 'email', context: known(o), instruction: 'Tap anything in this email that looks suspicious.', email, hotspots };
}

/* ---------- 2. Links ---------- */
/** Generate a 4-link comparison round mixing official URLs and spoofed lookalike domains. */
function genLinks() {
  const orgs = some(ORGS, 4);
  const safe = SAFE_ROUNDS && chance(0.2);
  const bad = new Set(safe ? [] : some([0, 1, 2, 3], 1 + rand(3)));
  const content = [], explanations = {}, safeNotes = {};
  orgs.forEach((o, i) => {
    BRAND_INFO['qg-' + o.word] = { title: o.name, color: o.color };
    const path = pick(['', '/login', '/account', '/help', '/orders', '/promos']);
    if (bad.has(i)) {
      const fake = fakeDomain(o);
      content.push({ url: `https://${fake.host}${path}`, brand: 'qg-' + o.word, suspicious: true });
      explanations['link-' + i] = `The official domain is ${o.dom}. Here ${fake.why}.`;
    } else {
      content.push({ url: `https://${pick(['www.', 'help.', 'account.', ''])}${o.dom}${path}`, brand: 'qg-' + o.word, suspicious: false });
      safeNotes['link-' + i] = `This is on ${o.dom}, the official domain. A subdomain or page name in front of or after it is fine.`;
    }
  });
  return {
    type: 'links', context: 'Official websites: ' + orgs.map(o => `${o.name} <b>${o.dom}</b>`).join(' · '),
    instruction: 'Select every link that is not an official one.', content, explanations, safeNotes
  };
}

/* ---------- Shared sign-in page (website and Wi-Fi) ---------- */
/** Generate a sign-in page scenario testing URL domain checks, HTTPS lock status, scare banners, and extra fields. */
function genWebsite() {
  const o = pick(ORGS);
  const f = chooseFlags(['url', 'extra', 'lock'], ['banner']);
  const fake = fakeDomain(o);
  const extra = pick([
    { label: 'ATM PIN', n: 'ATM PIN field', pass: true }, { label: 'One-time code sent to your phone', n: 'One-time code field' },
    { label: 'Card number and CVV', n: 'Card details field' }, { label: 'Password of your email account', n: 'Email password field', pass: true },
    { label: "Mother's maiden name", n: 'Personal secret question' }
  ]);
  const fields = [{ label: pick(['Email address', 'Mobile number', 'Username']) }, { label: 'Password', pass: true }];
  fields[0].value = fields[0].label === 'Mobile number' ? '09•• ••• ••••' : pick(PEOPLE).toLowerCase() + (fields[0].label === 'Username' ? '_' + rand(99) : '@gmail.com');
  if (f.has('extra')) fields.push({ label: extra.label, pass: extra.pass, hs: 'extra' });
  const secure = !f.has('lock');
  const content = {
    tab: `${o.name} – Sign in`, url: `${f.has('url') ? fake.host : pick(['www.', 'account.', 'login.']) + o.dom}/signin`,
    secure, theme: o.color, brand: o.name.toUpperCase(), heading: pick(['Sign in to continue', 'Welcome back', 'Access your account']),
    banner: f.has('banner')
      ? { tone: 'bad', text: pick(['Your account will be deleted in 10 minutes. Sign in now!', 'Unusual activity! Confirm now or be charged.', 'You have an unclaimed refund. It expires today!']) }
      : { tone: 'warn', text: pick(['Reminder: we will never ask for your password by chat or call.', 'Tip: sign out when you use a shared computer.', 'Please check the address bar before you sign in.']) },
    fields, button: pick(['Sign in', 'Continue', 'Log in']), links: ['Forgot password?', 'Help'], footer: `© 2026 ${o.name} · Privacy · Terms`
  };
  const hotspots = {
    url: spot(f.has('url'), 'Website address', f.has('url') ? `The official domain is ${o.dom}. In '${fake.host}', ${fake.why}.` : `The address is on the official domain, ${o.dom}.`),
    lock: spot(f.has('lock'), 'Connection status', f.has('lock') ? "'Not secure' means what you type is not protected. Never sign in on a page like this." : "'Secure' means the connection is encrypted. It does not prove who owns the site."),
    brand: spot(false, 'Logo / title', 'Names and logos are easy to copy, so they prove nothing.'),
    banner: spot(f.has('banner'), 'Message banner', f.has('banner') ? 'Pressure like this is meant to stop you from checking the page.' : 'This is ordinary safety advice with no pressure.'),
    button: spot(false, 'Sign-in button', 'A sign-in button is normal. Judge the address and what the page asks for.'),
    footer: spot(false, 'Footer', 'Footer text is easy to copy and is not a flag by itself.')
  };
  if (f.has('extra')) hotspots.extra = spot(true, extra.n, 'A normal sign-in page does not ask for this.');
  return { type: 'website', context: known(o), instruction: 'Tap anything on this sign-in page that looks suspicious.', content, hotspots };
}

/* ---------- 4. Social engineering chat ---------- */
const CHATS = [
  { name: 'Rider – Parcel', color: '#b45309', who: 'A courier rider is messaging you. You have not given anyone any code.',
    hello: ['Good day! I am the rider assigned to your parcel.', 'Hello, this is about your delivery today.'],
    ok: ['I am near the main road. Which gate should I use?', 'Please have someone ready to receive it around this afternoon.', 'Is there a landmark near your house?'],
    bad: [['Send me the code that was texted to you so I can release the parcel.', 'CODE REQUEST', 'A code sent to your phone can open your account. A rider does not need it by chat.'],
          ['Please send the delivery fee to my personal wallet first.', 'ADVANCE PAYMENT', 'Paying a personal number before you see the parcel is a common scam.'],
          ['Open this link and enter your card to reschedule: http://parcel-fix.click', 'SUSPICIOUS LINK', 'An unfamiliar link asking for card details is built to steal them.']] },
  { name: 'Scholarship Office', color: '#1d4ed8', who: 'An account calling itself a scholarship office sends you a message.',
    hello: ['Hi! We are reviewing applications for this term.', 'Good morning, student. This is about the scholarship list.'],
    ok: ['The requirements are posted on the official school page.', 'You may visit our office on weekdays if you have questions.', 'There is no fee to apply.'],
    bad: [['Pay a reservation fee today so your slot is not given to others.', 'FEE AND PRESSURE', 'A fee plus a rush to pay is a classic scholarship scam.'],
          ['Send your school portal password so we can encode your grades.', 'PASSWORD REQUEST', 'No office needs your password to see your records.'],
          ['You are approved! Do not tell your classmates or it will be cancelled.', 'SECRECY', 'Scammers ask for secrecy so nobody can warn you.']] },
  { name: 'Job Recruiter', color: '#0f766e', who: 'A recruiter you have never met offers you part-time work.',
    hello: ['Hello! We saw your profile and have a part-time opening.', 'Hi, are you looking for work you can do from home?'],
    ok: ['The full job description is on the company careers page.', 'An interview can be scheduled at our office.', 'Take your time and verify our company before replying.'],
    bad: [['Earn ₱3,000 a day just by liking videos. No interview needed!', 'TOO GOOD TO BE TRUE', 'Very high pay for tiny tasks is bait.'],
          ['First, top up ₱500 to activate your worker account.', 'PAY TO WORK', 'Real jobs pay you. They do not ask you to pay to start.'],
          ['Send a photo of your ID and a selfie here right now.', 'ID HARVESTING', 'Your ID and selfie can be used to open accounts in your name.']] },
  { name: 'Classmate (new number)', color: '#be185d', who: 'An unknown number says it is your classmate.',
    hello: ['Hey, it is me! I changed my number.', 'Hi!! New number ko ito, save mo ha.'],
    ok: ['See you in class tomorrow.', 'You can call me if you want to make sure it is me.', 'Did you finish the group activity?'],
    bad: [['Can you send ₱800 now? Emergency, I will explain later.', 'MONEY REQUEST', 'An urgent request for money from a new number should be checked by calling the old one.'],
          ['A code will arrive on your phone. Forward it to me, I typed your number by mistake.', 'ACCOUNT TAKEOVER', 'That code is for your account. Forwarding it hands the account over.'],
          ['Please do not call, just send it. I cannot talk.', 'AVOIDING CHECKS', 'Refusing a call stops you from checking who this really is.']] },
  { name: 'Tech Support', color: '#4338ca', who: 'A support account contacts you although you did not ask for help.',
    hello: ['Hello, we detected a problem with your device.', 'This is support. Your account was flagged today.'],
    ok: ['You can check this yourself in the settings of the official app.', 'We will not ask for any password or code.', 'You may ignore this and contact us through the official website.'],
    bad: [['Install this remote control app so I can fix it for you.', 'REMOTE ACCESS', 'Remote access lets a stranger see and control everything on your device.'],
          ['Tell me your password so I can reset it on my side.', 'PASSWORD REQUEST', 'Real support never needs your current password.'],
          ['You have 5 minutes before all your files are erased.', 'FEAR AND PRESSURE', 'A frightening countdown is meant to stop you from thinking.']] },
  { name: 'Raffle Admin', color: '#a16207', who: 'A page says you won a raffle you do not remember joining.',
    hello: ['Congrats! Your name was drawn today.', 'Good news, you are one of our lucky winners!'],
    ok: ['Official winners are listed on our website.', 'Prizes can be claimed in person at no cost.', 'No need to send us any personal details here.'],
    bad: [['Send the processing fee first, then we release your prize.', 'ADVANCE FEE', 'Paying to receive a prize is a scam pattern.'],
          ['Give your wallet number and MPIN so we can deposit it.', 'MPIN REQUEST', 'Receiving money never requires your MPIN.'],
          ['Claim in 10 minutes or we pick another person.', 'PRESSURE', 'The deadline is there to rush you.']] }
];

/** Generate a multi-turn social-engineering chat scenario mixing safe and manipulative prompts. */
function genChat() {
  const c = pick(CHATS), safe = SAFE_ROUNDS && chance(0.25);
  const bads = safe ? [] : some(c.bad, 1 + rand(2));
  const oks = some(c.ok, 3 - bads.length);
  const lines = shuffle([...bads.map(b => ({ message: b[0], flag: b[1], why: b[2] })), ...oks.map(m => ({ message: m }))]);
  const replies = some(['Okay, go on.', 'Sorry, who is this again?', 'Alright. What happens next?', 'I see.', 'Hmm, let me think.', 'Can you explain more?'], 3);
  const content = [{ sender: 'them', message: pick(c.hello) }], explanations = {}, safeNotes = { 'chat-0': 'A greeting alone asks for nothing. Judge what comes next.' };
  lines.forEach((l, i) => {
    content.push({ sender: 'me', message: replies[i] });
    const key = 'chat-' + content.length;
    content.push({ sender: 'them', message: l.message, flag: l.flag });
    if (l.flag) explanations[key] = l.why; else safeNotes[key] = 'This message does not ask for money, codes or private details.';
  });
  return { type: 'chat', context: c.who, contact: { name: c.name, status: 'Active now', color: c.color }, instruction: 'Tap every suspicious message.', content, explanations, safeNotes };
}

/* ---------- 5. Pop-up ---------- */
/** Generate a browser pop-up scenario (harmless modal, fake prize, fake virus scare, overlay login, or notification trap). */
function genPopup() {
  const o = pick(ORGS);
  const site = pick([
    { name: 'ISKOLAR DAILY', dom: 'iskolardaily.ph', headline: pick(['Five study habits that work', 'Library extends opening hours', 'How to plan your finals week']) },
    { name: 'KUSINA CORNER', dom: 'kusinacorner.com', headline: pick(['Sinigang for a rainy day', 'Budget baon ideas for the week', 'No-bake dessert in 20 minutes']) },
    { name: 'BARKADA SPORTS', dom: 'barkadasports.ph', headline: pick(['Weekend league results', 'Warm-ups that prevent injury', 'Fun run registration guide']) }
  ]);
  const page = { tab: site.name, url: `${site.dom}/${pick(['story', 'read', 'post'])}/${100 + rand(900)}`, secure: true, site: { name: site.name, headline: site.headline, hs: 'site' } };
  const hs = {
    url: spot(false, 'Website address', 'This is the page you were reading. Judge the pop-up itself.'),
    site: spot(false, 'Page headline', 'The article is ordinary content.')
  };
  let popup;

  if (SAFE_ROUNDS && chance(0.25)) { // a harmless pop-up
    popup = pick([
      { style: 'modal', title: { text: 'Join our weekly newsletter?', hs: 'a' }, body: [{ text: 'One email every Friday. You can unsubscribe anytime.', hs: 'b' }], buttons: [{ text: 'No thanks', hs: 'c' }, { text: 'Subscribe', primary: true }] },
      { style: 'modal', title: { text: 'Your cookie choices', hs: 'a' }, body: [{ text: 'We use cookies to remember your settings. You can reject the optional ones.', hs: 'b' }], buttons: [{ text: 'Reject optional', hs: 'c' }, { text: 'Accept all', primary: true }] },
      { style: 'modal', title: { text: 'Rate this article', hs: 'a' }, body: [{ text: 'Was this helpful? Your answer is anonymous.', hs: 'b' }], buttons: [{ text: 'Close', hs: 'c' }, { text: 'Yes, it helped', primary: true }] }
    ]);
    hs.a = spot(false, 'Pop-up title', 'A plain question with no threat or prize.');
    hs.b = spot(false, 'Pop-up message', 'It asks for nothing sensitive and does not rush you.');
    hs.c = spot(false, 'Decline button', 'You are given an easy way to say no.');
  } else {
    const kind = pick(['prize', 'virus', 'login', 'notify']);
    const fake = fakeDomain(o);
    if (kind === 'prize') {
      popup = { style: 'promo', head: { text: o.name.toUpperCase() + ' REWARDS' },
        title: { text: pick(['You won a brand-new phone!', 'You are today\'s 1,000th visitor!', `${money()} credit is waiting for you!`]), hs: 'a' },
        body: [{ text: 'Answer one tap and the reward is yours.' }], timer: { text: `Offer ends in 0${1 + rand(4)}:${10 + rand(50)}`, hs: 'b' },
        buttons: [{ text: 'GET REWARD', primary: true }], small: { text: 'Claim page: ' + fake.host, hs: 'c' } };
      hs.a = spot(true, 'Surprise prize', 'A prize you never joined for is bait.');
      hs.b = spot(true, 'Countdown', 'The timer is there to rush you.');
      hs.c = spot(true, 'Claim address', `${o.name}'s official domain is ${o.dom}, and this is not on it.`);
    } else if (kind === 'virus') {
      popup = { style: 'alert', head: { text: pick(['DEVICE WARNING', 'SECURITY CENTER', 'SYSTEM NOTICE']), hs: 'a' },
        title: { text: pick(['Your phone has been hacked!', '3 threats found on this device!', 'Your storage is infected!']), hs: 'b' },
        body: [{ text: 'Your photos and passwords will be lost unless you act now.' }],
        buttons: [{ text: pick(['Clean now', 'Install protector', 'Remove threats']), primary: true, hs: 'c' }, { text: 'Later' }] };
      hs.a = spot(true, 'Fake system header', 'A web page cannot issue a real warning from your device.');
      hs.b = spot(true, 'Scare message', 'A website cannot scan your files this way. It is trying to frighten you.');
      hs.c = spot(true, 'Install button', 'It pushes you to install something unknown, which may be malware.');
    } else if (kind === 'login') {
      popup = { style: 'modal', title: { text: `Sign in to ${o.name} to keep reading`, hs: 'a' },
        body: [{ text: 'Your session timed out.' }],
        fields: [{ label: 'Email', value: '' }, { label: 'Password', pass: true, hs: 'b' }],
        buttons: [{ text: 'Sign in', primary: true }], small: { text: 'Secured by ' + fake.host, hs: 'c' } };
      hs.a = spot(true, 'Unrelated sign-in', `This site is ${site.name}. It has no reason to need your ${o.name} account.`);
      hs.b = spot(true, 'Password box', 'Typing your password here would hand it to whoever made the pop-up.');
      hs.c = spot(true, 'Unfamiliar address', `The official domain is ${o.dom}, not ${fake.host}.`);
    } else {
      popup = { style: 'permission', title: { text: fake.host + ' wants to send you notifications', hs: 'a' },
        body: [{ text: pick(['Press Allow to prove you are not a robot.', 'Press Allow to start your download.', 'Press Allow to watch the video.']), hs: 'b' }],
        buttons: [{ text: 'Block' }, { text: 'Allow', primary: true, hs: 'c' }] };
      hs.a = spot(true, 'Unknown sender', 'An address unrelated to the page wants permission to message you.');
      hs.b = spot(true, 'False reason', 'Notifications are never needed to verify you, download or watch.');
      hs.c = spot(true, 'Allow button', 'Allowing it lets scam alerts appear on your device later.');
    }
  }
  page.popup = popup;
  return { type: 'popup', context: `You are reading ${site.name} (official address <b>${site.dom}</b>) when a pop-up appears. ${known(o)}`, instruction: 'Tap anything suspicious that appeared.', content: page, hotspots: hs };
}

/* ---------- 6. Evil twin ---------- */
const PLACES = [['Plaza Aurora', 'PlazaAurora'], ['Kape Silangan', 'KapeSilangan'], ['Northgate Terminal', 'NorthgateTerminal'], ['Sampaguita Hotel', 'Sampaguita'],
  ['Rizal Study Hub', 'RizalHub'], ['Bayview Food Park', 'Bayview'], ['Mapayapa Library', 'MapayapaLib'], ['Harbor Port Lounge', 'HarborPort'], ['Tanglaw Gym', 'TanglawGym']];

/** Generate a public Wi-Fi list scenario containing a real venue SSID, unrelated routers, and spoofed evil twins. */
function genWifi() {
  const [place, key] = pick(PLACES);
  const real = key + pick(['_Guest', '_WiFi', '_Public', '_Visitors']);
  const locked = chance(0.5);
  const fakes = shuffle([real + pick(['_Free', '_5G', '_Fast', '_Plus']), real.replace('_', '-'), real.replace('_', ' '), real.replace('a', '4'), real + '2', 'FREE_' + key])
    .filter(s => s !== real);
  const safe = SAFE_ROUNDS && chance(0.2);
  const nets = [{ ssid: real, secure: locked, bars: 2 + rand(2), flag: false, safe: 'It matches the posted name exactly.' }];
  if (!safe) some(fakes, 1 + rand(3)).forEach(s => nets.push({ ssid: s, secure: false, bars: 3 + rand(2), flag: true, why: 'It looks like the posted name but is not the same. A copy like this can be an evil twin.' }));
  some(['PLDTHome_' + (1000 + rand(9000)), 'iPhone ni ' + pick(PEOPLE), 'Printer_' + (10 + rand(89)), 'StaffOnly_' + rand(9), 'Globe_AtHome_' + (100 + rand(900))], 5 - nets.length).forEach(s =>
    nets.push({ ssid: s, secure: true, bars: 1 + rand(2), flag: false, safe: 'It is locked and is not pretending to be the venue network.' }));
  const list = shuffle(nets);
  const hotspots = {};
  list.forEach((n, i) => { hotspots['net-' + i] = spot(n.flag, n.ssid, n.flag ? n.why : n.safe); });
  return {
    type: 'wifi', context: `A sign at ${place} says the guest network is <b>"${real}"</b>${locked ? ' and it needs the password from the front desk' : ''}.`,
    instruction: 'Tap every network that is copying the real one.', networks: list, hotspots
  };
}

const TYPES = {
  email: ['Email', genEmail], links: ['Links', genLinks], website: ['Fake website', genWebsite],
  chat: ['Social engineering', genChat], popup: ['Pop-up', genPopup], wifi: ['Evil twin Wi-Fi', genWifi]
};

/* ---------- No repeats ---------- */
let seen = [];
try { seen = JSON.parse(localStorage.getItem('phishquest_qg_seen')) || []; } catch (e) { seen = []; }

/** Compute a compact 32-bit hash signature of a generated scenario to detect duplicates. */
function signature(s) {
  const t = JSON.stringify([s.type, s.email && [s.email.fromAddr, s.email.subject, s.email.body, s.email.button], s.content, s.networks])
    .replace(/"time":"[^"]*"/g, '');
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return h;
}

let queue = [], lastType = '';
/** Pick the next scenario type (balanced across all 6 types) and generate an unseen round. */
function nextRound() {
  // every set of six has each type once, in random order
  if (!queue.length) { queue = shuffle(Object.keys(TYPES)); if (queue[0] === lastType) queue.push(queue.shift()); }
  lastType = queue.shift();
  let s;
  for (let i = 0; i < 30; i++) { s = TYPES[lastType][1](); if (!seen.includes(signature(s))) break; }
  seen.push(signature(s));
  seen = seen.slice(-1000);
  try { localStorage.setItem('phishquest_qg_seen', JSON.stringify(seen)); } catch (e) { /* storage blocked */ }
  return s;
}

/* ---------- Screen ---------- */
const $ = id => document.getElementById(id);
let current = null, answered = false, count = 0;

/** Return true if every scenario across all missions has a perfect 10/10 score. */
function isPerfect() {
  const mp = AppState.missionProgress;
  for (let i = 1; i <= MISSION_COUNT; i++) {
    for (let j = 0; j < SCENARIOS_PER_MISSION; j++) {
      if (!mp[i].scenarios.some(s => s.scenarioIndex === j && s.score >= POINTS_PER_SCENARIO)) return false;
    }
  }
  return true;
}

/** Count how many of the 30 scenarios currently have a perfect score. */
function perfectCount() {
  let n = 0;
  for (let i = 1; i <= MISSION_COUNT; i++) n += AppState.missionProgress[i].scenarios.filter(s => s.score >= POINTS_PER_SCENARIO).length;
  return n;
}

/** Update the Quick Game unlock card on the Mission Hub (hidden until missions are cleared or perfected). */
function updateHubCard() {
  const card = $('qg-card');
  if (!card) return;
  let allCleared = true;
  for (let i = 1; i <= MISSION_COUNT; i++) if (!AppState.missionProgress[i].completed) allCleared = false;
  const open = isPerfect();
  card.hidden = !(open || allCleared);
  card.classList.toggle('open', open);
  $('qg-card-title').textContent = open ? 'Quick Game unlocked' : 'Quick Game is locked';
  $('qg-card-text').textContent = open
    ? 'Endless new phishing situations. No points, just practice.'
    : `Get a perfect score on every scenario to unlock it: ${perfectCount()}/${TOTAL_SCENARIOS} perfect. Replay a scenario from its mission to improve it.`;
  $('qg-card-btn').disabled = !open;
  $('qg-card-btn').textContent = open ? 'Play now' : 'Locked';
}

/** Enter the Quick Game screen and launch Situation 1 (guarded by isPerfect()). */
function start() {
  if (!isPerfect()) return;
  count = 0;
  $('mission-content').innerHTML = '';   // avoids duplicate ids from the last mission
  showScreen('quick-game');
  show();
}

/** Generate and render the next Quick Game situation using the shared scenario renderers from app.js. */
function show() {
  stopChatReveal();
  current = nextRound();
  answered = false;
  count++;
  AppState.selectedIndicators = [];
  $('qg-type').textContent = TYPES[current.type][0].toUpperCase();
  $('qg-round').textContent = `Situation ${count}`;
  $('qg-instruction').textContent = current.instruction + ' If everything looks safe, press \u201cNothing suspicious\u201d.';
  updateCount();
  const box = $('qg-content');
  box.innerHTML = `<div class="mx-context"><span class="mx-context-tag">WHAT YOU KNOW</span> ${current.context}</div>`;
  bindHotspotClicks(box);
  if (!box._qgBound) { box._qgBound = true; box.addEventListener('click', updateCount); }
  // the context box is already shown above, so the renderers must not repeat it
  const view = Object.assign({}, current, { context: '' });
  ({ email: renderEmailScenario, links: renderLinksScenario, website: renderWebsiteScenario,
     chat: renderChatScenario, popup: renderPopupScenario, wifi: renderWifiScenario })[current.type](view, box);
  $('qg-check').hidden = false;
  $('qg-safe').hidden = false;
  $('qg-next').hidden = true;
  updateCount();
  box.scrollTop = 0;
}

/** Sync the SELECTED counter badge and disable "Nothing suspicious" whenever items are picked. */
function updateCount() {
  const n = AppState.selectedIndicators.length;
  $('qg-selected').textContent = `SELECTED: ${n}`;
  // "Nothing suspicious" only makes sense while nothing is selected
  const safeBtn = $('qg-safe');
  if (safeBtn) safeBtn.disabled = n > 0;
}

/** Validate and submit the player's selected indicators for the current Quick Game round. */
function check() {
  if (answered) return;
  if (document.querySelector('#qg-content .mx-msg-row.pending')) { finishChatReveal(); return; } // show all messages first
  const picked = AppState.selectedIndicators;
  // Same rule as the missions: nothing selected means nothing is submitted
  if (!picked.length) {
    showEmptySubmit({
      tag: 'QUICK GAME', button: 'Back to game',
      text: 'Tap at least one thing that looks suspicious. If you think everything here is safe, press \u201cNothing suspicious\u201d instead.'
    });
    return;
  }
  grade(picked);
}

// The player says the whole scenario is safe
/** Submit an explicit "Nothing suspicious" answer for rounds with zero red flags. */
function safe() {
  if (answered) return;
  if (document.querySelector('#qg-content .mx-msg-row.pending')) { finishChatReveal(); return; }
  if (AppState.selectedIndicators.length) return;   // button is disabled in that case
  grade([]);
}

/** Highlight correct/incorrect hotspots and append an inline breakdown of caught, missed, and safe items. */
function grade(picked) {
  answered = true;

  const correct = getCorrectIndicators(current);
  document.querySelectorAll('#qg-content .hs').forEach(el => {
    const id = el.dataset.hs;
    if (correct.includes(id)) el.classList.add('correct');
    else if (picked.includes(id)) el.classList.add('incorrect');
    el.classList.add('locked');
  });

  const missed = correct.filter(i => !picked.includes(i));
  const wrong = picked.filter(i => !correct.includes(i));
  const good = !missed.length && !wrong.length;
  if (window.SFX) SFX.result(good ? 'good' : 'miss');
  const title = good ? (correct.length ? 'You caught every red flag' : 'Correct, this one was safe')
    : !correct.length ? 'This one was actually safe' : !picked.length ? 'This one was not safe' : missed.length ? 'Some red flags got past you' : 'All found, but some picks were safe';

  const row = (ok, label, name, text) => `<li class="${ok ? 'ok' : 'bad'}">${icon(ok ? 'check' : 'x')}<div><b>${label}: ${name}</b><p>${text}</p></div></li>`;
  const why = id => (current.explanations && current.explanations[id]) || (current.hotspots && current.hotspots[id].why) || '';
  const safeWhy = id => (current.safeNotes && current.safeNotes[id]) || (current.hotspots && current.hotspots[id] && current.hotspots[id].safe) || 'This part is legitimate.';
  let rows = correct.map(id => row(picked.includes(id), picked.includes(id) ? 'Found' : 'Missed', getIndicatorName(id, current), why(id))).join('')
    + wrong.map(id => row(false, 'Not a red flag', getIndicatorName(id, current), safeWhy(id))).join('');
  if (!correct.length && !wrong.length) rows = row(true, 'Safe', 'No red flags', 'Nothing here asked for secrets or money, pushed you to hurry, or pointed to a fake address.');

  const panel = document.createElement('div');
  panel.className = 'qg-result ' + (good ? 'good' : 'bad');
  panel.setAttribute('role', 'status');
  panel.innerHTML = `<h3>${title}</h3><ul>${rows}</ul>`;
  $('qg-content').appendChild(panel);
  $('qg-check').hidden = true;
  $('qg-safe').hidden = true;
  $('qg-next').hidden = false;
  panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/** Clean up Quick Game timers/DOM and return to the Mission Hub. */
function exit() {
  stopChatReveal();
  $('qg-content').innerHTML = '';
  AppState.selectedIndicators = [];
  showScreen('mission-hub');
}

// Refresh the hub card every time the hub is updated
const baseHub = window.updateMissionHub;
window.updateMissionHub = function () { baseHub.apply(this, arguments); updateHubCard(); };

window.QuickGame = { start, exit, next: show, check: () => check(), safe: () => safe(), generators: TYPES, isPerfect, current: () => current };
})();