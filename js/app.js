// App entry: imports Firebase v9+ modular SDK via CDN and wires the UI.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, collection, collectionGroup, query, where, getDocs,
  onSnapshot, serverTimestamp, orderBy
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";

// Init Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ---- UI elements ----
const scheduleView = document.getElementById('scheduleView');
const announcementsView = document.getElementById('announcementsView');
const speakersView = document.getElementById('speakersView');
const adminView = document.getElementById('adminView');
const ticketsView = document.getElementById('ticketsView');

const navSchedule = document.getElementById('navSchedule');
const navAnnouncements = document.getElementById('navAnnouncements');
const navSpeakers = document.getElementById('navSpeakers');
const navAdmin = document.getElementById('navAdmin');
const navTickets = document.getElementById('navTickets');

const btnLogin = document.getElementById('btnLogin');
const btnLogout = document.getElementById('btnLogout');
const userDisplay = document.getElementById('userDisplay');
const authModal = document.getElementById('authModal');
const doSignin = document.getElementById('doSignin');
const doSignup = document.getElementById('doSignup');
const closeAuth = document.getElementById('closeAuth');
const emailEl = document.getElementById('authEmail');
const passEl = document.getElementById('authPass');

const announcementsList = document.getElementById('announcementsList');
const speakersGrid = document.getElementById('speakersGrid');
const sessionsList = document.getElementById('sessionsList');
const sessionsSkeleton = document.getElementById('sessionsSkeleton');
const bookmarksCount = document.getElementById('bookmarksCount');

// Admin inputs
const evName = document.getElementById('evName');
const evDesc = document.getElementById('evDesc');
const evStart = document.getElementById('evStart');
const evEnd = document.getElementById('evEnd');
const btnCreateEvent = document.getElementById('btnCreateEvent');

const sessEventId = document.getElementById('sessEventId');
const sessTitle = document.getElementById('sessTitle');
const sessStart = document.getElementById('sessStart');
const sessEnd = document.getElementById('sessEnd');
const sessSpeakerId = document.getElementById('sessSpeakerId');
const sessDesc = document.getElementById('sessDesc');
const btnCreateSession = document.getElementById('btnCreateSession');

const annMsg = document.getElementById('annMsg');
const annEventId = document.getElementById('annEventId');
const btnCreateAnn = document.getElementById('btnCreateAnn');

const pollEventId = document.getElementById('pollEventId');
const pollSessionId = document.getElementById('pollSessionId');
const pollQ = document.getElementById('pollQ');
const pollOptions = document.getElementById('pollOptions');
const pollMulti = document.getElementById('pollMulti');
const btnCreatePoll = document.getElementById('btnCreatePoll');

// NEW: Create Speaker inputs
const spName = document.getElementById('spName');
const spTitle = document.getElementById('spTitle');
const spBio = document.getElementById('spBio');
const spAvatar = document.getElementById('spAvatar');
const btnCreateSpeaker = document.getElementById('btnCreateSpeaker');

// Search / filters / bookmarks-only
const searchBox = document.getElementById('searchBox');
const trackFilter = document.getElementById('trackFilter');
const onlyBookmarks = document.getElementById('onlyBookmarks');

// Tickets
const ticketsList = document.getElementById('ticketsList');
const ticketsEmpty = document.getElementById('ticketsEmpty');

// Session Modal
const sessionModal = document.getElementById('sessionModal');
const sessionBanner = document.getElementById('sessionBanner');
const sessionTitle = document.getElementById('sessionTitle');
const sessionMeta = document.getElementById('sessionMeta');
const sessionSpeaker = document.getElementById('sessionSpeaker');
const sessionDesc = document.getElementById('sessionDesc');
const sessionSpeakerAvatar = document.getElementById('sessionSpeakerAvatar');
const addToCalendar = document.getElementById('addToCalendar');
const shareSessionBtn = document.getElementById('shareSession');
const closeSessionBtn = document.getElementById('closeSession');

// Theme toggle
const toggleThemeBtn = document.getElementById('toggleTheme');
const rootEl = document.documentElement;
function applyTheme(mode){
  rootEl.setAttribute('data-theme', mode);
  if (toggleThemeBtn) toggleThemeBtn.textContent = mode === 'dark' ? '☀️' : '🌙';
  localStorage.setItem('theme', mode);
}
applyTheme(localStorage.getItem('theme') || 'light');
toggleThemeBtn?.addEventListener('click', () => {
  const next = (rootEl.getAttribute('data-theme') === 'dark') ? 'light' : 'dark';
  applyTheme(next);
});

// Routing
function show(view) {
  [scheduleView, announcementsView, speakersView, adminView, ticketsView].forEach(v => v.classList.add('hidden'));
  view.classList.remove('hidden');
}
navSchedule.onclick = () => show(scheduleView);
navAnnouncements.onclick = () => show(announcementsView);
navSpeakers.onclick = () => show(speakersView);
navAdmin.onclick = () => show(adminView);
navTickets.onclick = () => { watchMyTickets(); show(ticketsView); };

// Auth modal
btnLogin.onclick = () => authModal.classList.remove('hidden');
closeAuth.onclick = () => authModal.classList.add('hidden');
doSignin.onclick = async () => {
  try { await signInWithEmailAndPassword(auth, emailEl.value, passEl.value); authModal.classList.add('hidden'); }
  catch (e) { alert(e.message); }
};
doSignup.onclick = async () => {
  try {
    const cred = await createUserWithEmailAndPassword(auth, emailEl.value, passEl.value);
    await setDoc(doc(db, 'users', cred.user.uid), { email: cred.user.email, admin: false, bookmarks: [] });
    authModal.classList.add('hidden');
  } catch (e) { alert(e.message); }
};
btnLogout.onclick = async () => { await signOut(auth); };

// State
let currentUser = null;
let userDoc = null;
let speakersCache = {};
let ticketsUnsub = null;

// Helpers: toast
function toast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  setTimeout(()=>t.classList.add('hidden'), 2000);
}

// ---- Seeded banner + track inference helpers ----
function hashSeed(str = "") {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h |= 0; }
  return Math.abs(h);
}
function getBannerUrl(title = "", seed = 1) {
  const t = title.toLowerCase();
  const topics = [
    { k: ["ai","machine learning","ml","artificial intelligence"], q: "artificial intelligence,technology,neon" },
    { k: ["security","cyber","zero trust","privacy"],           q: "cybersecurity,network,technology" },
    { k: ["cloud","serverless","kubernetes","docker"],          q: "cloud computing,data center" },
    { k: ["firebase","firestore","auth"],                       q: "developer,code,web app" },
    { k: ["design","ux","ui"],                                  q: "design,workshop,creative" },
    { k: ["networking","meetup","coffee"],                      q: "networking,event,people" },
    { k: ["keynote","opening","closing","plenary"],             q: "stage,conference,audience" },
    { k: ["data","analytics","bi"],                             q: "data visualization,charts" },
    { k: ["dev","developer","coding","javascript","python"],    q: "programming,code,screen" },
  ];
  let query = "technology,conference";
  for (const {k, q} of topics) if (k.some(word => t.includes(word))) { query = q; break; }
  const sig = seed % 10000;
  return {
    primary: `https://source.unsplash.com/1200x500/?${encodeURIComponent(query)}&sig=${sig}`,
    fallback: `https://picsum.photos/seed/${seed}/1200/500`
  };
}
function inferTrack(title = "") {
  const t = title.toLowerCase();
  if (/(ai|machine learning|ml|artificial intelligence)/.test(t)) return "AI";
  if (/(security|cyber|privacy|zero trust)/.test(t)) return "Security";
  if (/(cloud|serverless|kubernetes|docker)/.test(t)) return "Cloud";
  if (/(firebase|firestore|auth)/.test(t)) return "Firebase";
  return "";
}

const fmt = new Intl.DateTimeFormat(undefined,{dateStyle:'medium', timeStyle:'short'});

// Announcements
onSnapshot(query(collection(db, 'announcements'), orderBy('createdAt', 'desc')), (qs) => {
  announcementsList.innerHTML = '';
  qs.forEach(docSnap => {
    const a = docSnap.data();
    const el = document.createElement('div');
    el.className = 'p-3 bg-white rounded shadow';
    el.innerHTML = `<div class="text-sm text-gray-500">${a.createdAt?.toDate?.().toLocaleString?.() || ''}</div>
                    <div class="font-medium">${a.message}</div>`;
    announcementsList.appendChild(el);
  });
});

// Speakers grid + cache
onSnapshot(collection(db, 'speakers'), (qs) => {
  speakersGrid.innerHTML = '';
  speakersCache = {};
  qs.forEach(docSnap => {
    const s = docSnap.data();
    speakersCache[docSnap.id] = { id: docSnap.id, ...s };
    const card = document.createElement('div');
    card.className = 'p-4 bg-white rounded-xl shadow';
    card.innerHTML = `
      <img src="${s.avatarUrl || 'https://placehold.co/600x400?text=Speaker'}" class="w-full h-40 object-cover rounded-lg mb-3">
      <div class="font-semibold">${s.name || 'TBA'}</div>
      <div class="text-sm text-gray-600 mb-2">${s.title || ''}</div>
      <p class="text-sm">${s.bio || ''}</p>
    `;
    speakersGrid.appendChild(card);
  });
});

// Schedule cache & rendering with filters
let allSessions = []; // [{evId, id, s, sp}]
async function renderSchedule() {
  sessionsSkeleton?.classList.remove('hidden');
  sessionsList.innerHTML = '';
  allSessions = [];

  const eventsQs = await getDocs(collection(db, 'events'));
  const fetches = [];
  eventsQs.forEach(evDoc => {
    fetches.push(getDocs(collection(db, 'events', evDoc.id, 'sessions'))
      .then(sessQs => ({ evId: evDoc.id, sessions: sessQs })));
  });
  const groups = await Promise.all(fetches);

  groups.forEach(({ evId, sessions }) => {
    sessions.forEach(sessDoc => {
      const s = sessDoc.data();
      const sp = s.speakerId ? speakersCache[s.speakerId] : null;
      if (!s.track) s.track = inferTrack(s.title || "");
      allSessions.push({ evId, id: sessDoc.id, s, sp });
    });
  });

  drawFiltered();
  sessionsSkeleton?.classList.add('hidden');
}

function drawFiltered() {
  const q = (searchBox?.value || '').toLowerCase().trim();
  const track = (trackFilter?.value || '').toLowerCase();
  const onlyBM = !!onlyBookmarks?.checked;

  sessionsList.innerHTML = '';

  let items = allSessions.filter(({ s, sp }) => {
    const hay = `${s.title||''} ${s.description||''} ${s.track||''} ${sp?.name||''}`.toLowerCase();
    const passQ = !q || hay.includes(q);
    const passT = !track || (s.track||'').toLowerCase() === track;
    return passQ && passT;
  });

  if (onlyBM && currentUser) {
    const bookmarks = (userDoc?.bookmarks || []);
    const set = new Set(bookmarks); // "eventId:sessionId"
    items = items.filter(({ evId, id }) => set.has(`${evId}:${id}`));
  }

  if (!items.length) {
    sessionsList.innerHTML = `<div class="p-6 text-center text-gray-600">No matching sessions.</div>`;
    return;
  }

  items.forEach(({ evId, id, s, sp }) => {
    const seed = hashSeed(`${evId}-${id}-${s.title||''}`);
    const { primary, fallback } = getBannerUrl(s.title || "", seed);
    const banner = s.bannerUrl || primary;

    const start = s.startsAt ? fmt.format(new Date(s.startsAt.seconds * 1000)) : '';
    const end   = s.endsAt   ? fmt.format(new Date(s.endsAt.seconds * 1000))   : '';

    const card = document.createElement('div');
    card.className = 'p-4 bg-white rounded-xl shadow cursor-pointer';
    card.setAttribute('data-ids', `${evId}|${id}`);
    card.innerHTML = `
      <img loading="lazy" src="${banner}" alt="Session cover"
           class="w-full h-36 md:h-44 object-cover rounded-lg mb-3"
           onerror="this.src='${fallback}'">
      <div class="flex justify-between items-start gap-3">
        <div class="flex gap-3 items-start">
          <img loading="lazy" src="${sp?.avatarUrl || 'https://placehold.co/80x80?text=S'}" class="w-16 h-16 rounded-lg object-cover">
          <div>
            <div class="text-xs text-gray-500">Event: ${evId}</div>
            <h3 class="text-lg font-semibold">${s.title || ''}</h3>
            <div class="text-sm text-gray-600">${start} — ${end}</div>
            ${sp ? `<div class="text-sm mt-1">Speaker: <span class="font-medium">${sp.name}</span> · <span class="text-gray-600">${sp.title || ''}</span></div>` : ''}
            <p class="mt-2 text-sm">${s.description || ''}</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <button class="register px-2 py-1 rounded bg-green-600 text-white" data-ids="${evId}|${id}">Register</button>
              <button class="bookmark px-2 py-1 rounded bg-gray-100" data-ids="${evId}|${id}">🔖 Bookmark</button>
              <button class="qa px-2 py-1 rounded bg-gray-100" data-ids="${evId}|${id}">Q&A</button>
              <button class="poll px-2 py-1 rounded bg-gray-100" data-ids="${evId}|${id}">Polls</button>
              <button class="fb px-2 py-1 rounded bg-gray-100" data-ids="${evId}|${id}">Feedback</button>
              <button class="details px-2 py-1 rounded bg-gray-100" data-ids="${evId}|${id}">Details</button>
              <button class="share px-2 py-1 rounded bg-gray-100" data-ids="${evId}|${id}">Share</button>
            </div>
          </div>
        </div>
      </div>
      <div class="panel mt-3 hidden"></div>
    `;

    // clicking the card (not action buttons) opens details
    card.addEventListener('click', (e) => {
      const isButton = e.target.closest('button');
      if (!isButton) {
        const startT = s.startsAt ? fmt.format(new Date(s.startsAt.seconds*1000)) : '';
        const endT   = s.endsAt   ? fmt.format(new Date(s.endsAt.seconds*1000))   : '';
        openSessionModal(evId, id, s, sp, banner, startT, endT);
      }
    });

    sessionsList.appendChild(card);
  });

  // wire actions
  sessionsList.querySelectorAll('.register').forEach(btn => btn.onclick = () => quickRegister(btn));
  sessionsList.querySelectorAll('.bookmark').forEach(btn => btn.onclick = () => toggleBookmark(btn));
  sessionsList.querySelectorAll('.qa').forEach(btn => btn.onclick = () => openQA(btn));
  sessionsList.querySelectorAll('.poll').forEach(btn => btn.onclick = () => openPolls(btn));
  sessionsList.querySelectorAll('.fb').forEach(btn => btn.onclick = () => openFeedback(btn));
  sessionsList.querySelectorAll('.details').forEach(btn => btn.onclick = (e) => {
    e.stopPropagation();
    const [evId, sessionId] = btn.dataset.ids.split('|');
    const item = allSessions.find(x => x.evId===evId && x.id===sessionId);
    const seed = hashSeed(`${evId}-${sessionId}-${item?.s?.title||''}`);
    const { primary } = getBannerUrl(item?.s?.title||'', seed);
    const start = item?.s?.startsAt ? fmt.format(new Date(item.s.startsAt.seconds*1000)) : '';
    const end   = item?.s?.endsAt   ? fmt.format(new Date(item.s.endsAt.seconds*1000))   : '';
    openSessionModal(evId, sessionId, item.s, item.sp, item.s.bannerUrl || primary, start, end);
  });
  sessionsList.querySelectorAll('.share').forEach(btn => btn.onclick = (e) => {
    e.stopPropagation();
    const link = makeSessionLink(btn.dataset.ids);
    shareOrCopy(link);
  });
}

// Bookmarks
async function loadBookmarks() {
  if (!currentUser) { bookmarksCount.textContent = '0'; return; }
  const userRef = doc(db, 'users', currentUser.uid);
  const snap = await getDoc(userRef);
  const data = snap.data() || {};
  bookmarksCount.textContent = (data.bookmarks || []).length;
}
async function toggleBookmark(btn) {
  if (!currentUser) return alert('Please sign in');
  const [evId, sessionId] = btn.dataset.ids.split('|');
  const userRef = doc(db, 'users', currentUser.uid);
  const snap = await getDoc(userRef);
  const data = snap.data() || { bookmarks: [] };
  const key = evId + ':' + sessionId;
  let list = data.bookmarks || [];
  if (list.includes(key)) { list = list.filter(x => x !== key); toast('Removed bookmark'); }
  else { list.push(key); toast('Bookmarked'); }
  await updateDoc(userRef, { bookmarks: list });
  loadBookmarks();
  drawFiltered();
}

// Quick Register
async function quickRegister(btn) {
  const [evId] = btn.dataset.ids.split('|');
  if (!currentUser) { alert('Please sign in first'); return; }
  await addDoc(collection(db, 'registrations'), {
    eventId: evId, userId: currentUser.uid, ticketType: 'General', status: 'confirmed', createdAt: serverTimestamp()
  });
  toast('Registered for event');
  watchMyTickets();
}

// Q&A
async function openQA(btn) {
  const wrapper = btn.closest('.p-4');
  const panel = wrapper.querySelector('.panel');
  panel.classList.remove('hidden');
  const [evId, sessionId] = btn.dataset.ids.split('|');
  panel.innerHTML = `
    <div class="border-t pt-3">
      <h4 class="font-semibold mb-2">Q&A</h4>
      <div class="flex gap-2 mb-2">
        <input id="qText" class="flex-1 border rounded p-2" placeholder="Ask a question...">
        <button id="askBtn" class="px-3 py-1 rounded bg-indigo-600 text-white">Ask</button>
      </div>
      <div id="qList" class="space-y-2"></div>
    </div>`;
  const qList = panel.querySelector('#qList');
  const askBtn = panel.querySelector('#askBtn');
  const qInput = panel.querySelector('#qText');
  askBtn.onclick = async () => {
    if (!currentUser) return alert('Please sign in');
    const ref = collection(db, 'events', evId, 'sessions', sessionId, 'questions');
    await addDoc(ref, { text: qInput.value, userId: currentUser.uid, createdAt: serverTimestamp(), upvotes: 0 });
    qInput.value = '';
  };
  onSnapshot(query(collection(db, 'events', evId, 'sessions', sessionId, 'questions'), orderBy('createdAt','desc')), (qs) => {
    qList.innerHTML = '';
    qs.forEach(d => {
      const q = d.data();
      const item = document.createElement('div');
      item.className = 'p-2 bg-gray-50 rounded flex justify-between items-center';
      item.innerHTML = `<div>${q.text}</div><div class="text-xs text-gray-500">${q.createdAt?.toDate?.().toLocaleString?.()||''}</div>`;
      qList.appendChild(item);
    });
  });
}

// Polls
async function openPolls(btn) {
  const wrapper = btn.closest('.p-4');
  const panel = wrapper.querySelector('.panel');
  panel.classList.remove('hidden');
  const [evId, sessionId] = btn.dataset.ids.split('|');
  panel.innerHTML = `
    <div class="border-t pt-3">
      <h4 class="font-semibold mb-2">Polls</h4>
      <div id="pollsList" class="space-y-3"></div>
    </div>`;
  const pollsList = panel.querySelector('#pollsList');

  onSnapshot(collection(db, 'events', evId, 'sessions', sessionId, 'polls'), (qs) => {
    pollsList.innerHTML = '';
    qs.forEach(pDoc => {
      const p = pDoc.data();
      const wrap = document.createElement('div');
      wrap.className = 'p-3 bg-gray-50 rounded';
      wrap.innerHTML = `
        <div class="font-medium mb-2">${p.question}</div>
        <div class="space-y-1"></div>
        <button class="voteBtn mt-2 px-3 py-1 rounded bg-indigo-600 text-white">Vote</button>`;
      const optionsWrap = wrap.querySelector('.space-y-1');
      (p.options || []).forEach(opt => {
        const row = document.createElement('label');
        row.className = 'flex items-center gap-2';
        row.innerHTML = `<input type="${p.allowMultiple ? 'checkbox' : 'radio'}" name="opt-${pDoc.id}" value="${opt.id}"> ${opt.text} <span class="text-xs text-gray-500 ml-auto">(${opt.count || 0})</span>`;
        optionsWrap.appendChild(row);
      });
      const voteBtn = wrap.querySelector('.voteBtn');
      voteBtn.onclick = async () => {
        if (!currentUser) return alert('Please sign in');
        const sel = Array.from(wrap.querySelectorAll('input:checked')).map(i => i.value);
        if (!sel.length) return alert('Select an option');
        await setDoc(doc(db, 'events', evId, 'sessions', sessionId, 'polls', pDoc.id, 'votes', currentUser.uid), {
          selected: sel, userId: currentUser.uid
        });
        const newOpts = (p.options || []).map(o => ({...o, count: (o.count||0) + (sel.includes(o.id) ? 1 : 0)}));
        await updateDoc(doc(db, 'events', evId, 'sessions', sessionId, 'polls', pDoc.id), { options: newOpts });
      };
      pollsList.appendChild(wrap);
    });
  });
}

// Feedback
async function openFeedback(btn) {
  const wrapper = btn.closest('.p-4');
  const panel = wrapper.querySelector('.panel');
  panel.classList.remove('hidden');
  const [evId, sessionId] = btn.dataset.ids.split('|');
  panel.innerHTML = `
    <div class="border-t pt-3">
      <h4 class="font-semibold mb-2">Feedback</h4>
      <div class="flex gap-2 mb-2">
        <input id="rating" type="number" min="1" max="5" class="w-24 border rounded p-2" placeholder="1-5">
        <input id="fbText" class="flex-1 border rounded p-2" placeholder="Comment">
        <button id="sendFb" class="px-3 py-1 rounded bg-indigo-600 text-white">Send</button>
      </div>
      <div id="fbList" class="space-y-2"></div>
    </div>`;
  const rating = panel.querySelector('#rating');
  const fbText = panel.querySelector('#fbText');
  const sendFb = panel.querySelector('#sendFb');
  const fbList = panel.querySelector('#fbList');
  sendFb.onclick = async () => {
    if (!currentUser) return alert('Please sign in');
    await addDoc(collection(db, 'events', evId, 'sessions', sessionId, 'feedback'), {
      rating: Number(rating.value||0), comment: fbText.value, userId: currentUser.uid, createdAt: serverTimestamp()
    });
    rating.value = ''; fbText.value = '';
  };
  onSnapshot(query(collection(db, 'events', evId, 'sessions', sessionId, 'feedback'), orderBy('createdAt','desc')), (qs) => {
    fbList.innerHTML = '';
    qs.forEach(d => {
      const f = d.data();
      const item = document.createElement('div');
      item.className = 'p-2 bg-gray-50 rounded';
      item.innerHTML = `<div class="font-medium">⭐ ${f.rating}</div><div class="text-sm">${f.comment||''}</div>`;
      fbList.appendChild(item);
    });
  });
}

// Tickets (My Tickets)
function watchMyTickets(){
  ticketsList.innerHTML = '';
  ticketsEmpty.classList.add('hidden');
  if (ticketsUnsub) { ticketsUnsub(); ticketsUnsub = null; }
  if (!currentUser) { ticketsEmpty.classList.remove('hidden'); return; }

  const qRegs = query(collection(db, 'registrations'), where('userId','==', currentUser.uid), orderBy('createdAt','desc'));
  ticketsUnsub = onSnapshot(qRegs, (qs)=>{
    ticketsList.innerHTML = '';
    if (qs.empty) { ticketsEmpty.classList.remove('hidden'); return; }
    ticketsEmpty.classList.add('hidden');
    qs.forEach(d=>{
      const r = d.data();
      const row = document.createElement('div');
      row.className = 'p-4 bg-white rounded-xl shadow flex items-center justify-between';
      row.innerHTML = `
        <div>
          <div class="font-semibold">Event: ${r.eventId}</div>
          <div class="text-sm text-gray-600">Ticket: ${r.ticketType || 'General'} · Status: ${r.status || 'confirmed'}</div>
        </div>
        <button class="px-3 py-1 rounded bg-gray-100">Copy ID</button>
      `;
      row.querySelector('button').onclick = () => navigator.clipboard?.writeText(d.id);
      ticketsList.appendChild(row);
    });
  });
}

// Session details modal helpers
function makeSessionLink(ids){ const url = new URL(location.href); url.searchParams.set('session', ids.replace('|', ':')); return url.toString(); }
function shareOrCopy(link){ if (navigator.share) navigator.share({ title: 'Join this session', url: link }).catch(()=>{}); else { navigator.clipboard?.writeText(link); toast('Link copied'); } }
function makeICS({ title, description, startISO, endISO, url }) {
  const uid = `${Date.now()}@eventify`;
  const dt = (d)=>d.replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const ics = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Eventify//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',
    'BEGIN:VEVENT',`UID:${uid}`,`DTSTAMP:${dt(new Date().toISOString())}`,
    `DTSTART:${dt(startISO)}`,`DTEND:${dt(endISO)}`,
    `SUMMARY:${(title||'Session').replace(/\n/g,' ')}`,
    `DESCRIPTION:${((description||'') + '\\n' + (url||'')).replace(/\n/g,' ')}`,
    'END:VEVENT','END:VCALENDAR'
  ].join('\r\n');
  return new Blob([ics], { type: 'text/calendar' });
}
function openSessionModal(evId, sessionId, s, sp, bannerUrl, startText, endText){
  sessionBanner.style.background = `center/cover no-repeat url('${bannerUrl}')`;
  sessionTitle.textContent = s.title || '';
  sessionMeta.textContent = `${startText || ''} — ${endText || ''}`;
  sessionSpeaker.innerHTML = sp ? `Speaker: <strong>${sp.name}</strong> · <span class="text-gray-600">${sp.title||''}</span>` : '';
  sessionDesc.textContent = s.description || '';
  sessionSpeakerAvatar.src = sp?.avatarUrl || 'https://placehold.co/80x80?text=S';

  const startISO = s.startsAt ? new Date(s.startsAt.seconds*1000).toISOString() : new Date().toISOString();
  const endISO   = s.endsAt   ? new Date(s.endsAt.seconds*1000).toISOString() : new Date(Date.now()+60*60*1000).toISOString();
  const icsBlob = makeICS({ title: s.title, description: s.description, startISO, endISO, url: makeSessionLink(`${evId}|${sessionId}`) });
  const icsUrl = URL.createObjectURL(icsBlob);
  addToCalendar.href = icsUrl;
  addToCalendar.download = `${(s.title||'session').toLowerCase().replace(/\s+/g,'-')}.ics`;

  shareSessionBtn.onclick = () => shareOrCopy(makeSessionLink(`${evId}|${sessionId}`));

  sessionModal.classList.remove('hidden'); sessionModal.classList.add('flex');
  closeSessionBtn.onclick = () => {
    sessionModal.classList.add('hidden'); sessionModal.classList.remove('flex');
    URL.revokeObjectURL(icsUrl);
  };
  sessionModal.addEventListener('click', (e)=>{ if(e.target === sessionModal) closeSessionBtn.click(); }, { once: true });
}

// ---------- Admin Actions ----------
btnCreateEvent.onclick = async () => {
  if (!userDoc?.admin) return alert('Admins only');
  const ref = await addDoc(collection(db, 'events'), {
    name: evName.value, description: evDesc.value,
    startAt: new Date(evStart.value), endAt: new Date(evEnd.value),
    tickets: [{type:'General', price:0, limit:1000}],
    createdAt: serverTimestamp()
  });
  alert('Event created: ' + ref.id);
  renderSchedule();
};

btnCreateSession.onclick = async () => {
  if (!userDoc?.admin) return alert('Admins only');
  if (!sessEventId.value) return alert('Please enter Event ID');
  const ref = await addDoc(collection(db, 'events', sessEventId.value, 'sessions'), {
    title: sessTitle.value, description: sessDesc.value,
    startsAt: new Date(sessStart.value), endsAt: new Date(sessEnd.value),
    speakerId: sessSpeakerId.value||null, createdAt: serverTimestamp()
  });
  alert('Session created: ' + ref.id);
  renderSchedule();
};

btnCreateAnn.onclick = async () => {
  if (!userDoc?.admin) return alert('Admins only');
  await addDoc(collection(db, 'announcements'), {
    message: annMsg.value, eventId: annEventId.value||null, createdAt: serverTimestamp()
  });
  annMsg.value = ''; annEventId.value = '';
  alert('Announcement sent');
};

btnCreatePoll.onclick = async () => {
  if (!userDoc?.admin) return alert('Admins only');
  if (!pollEventId.value || !pollSessionId.value) return alert('Enter Event ID and Session ID');
  const options = pollOptions.value.split(',').map((t,i)=>({id: 'o'+(i+1), text: t.trim(), count: 0})).filter(o=>o.text);
  await addDoc(collection(db, 'events', pollEventId.value, 'sessions', pollSessionId.value, 'polls'), {
    question: pollQ.value, options, allowMultiple: pollMulti.checked, createdAt: serverTimestamp()
  });
  alert('Poll created');
};

// NEW: Create Speaker handler
btnCreateSpeaker.onclick = async () => {
  if (!userDoc?.admin) return alert('Admins only');
  if (!spName.value) return alert('Enter speaker name');
  const payload = {
    name: spName.value.trim(),
    title: spTitle.value.trim() || '',
    bio: spBio.value.trim() || '',
    avatarUrl: spAvatar.value.trim() || '',
    createdAt: serverTimestamp()
  };
  const ref = await addDoc(collection(db, 'speakers'), payload);
  // reset form
  spName.value = ''; spTitle.value = ''; spBio.value = ''; spAvatar.value = '';
  alert(`Speaker created. ID: ${ref.id}\n\nCopy this ID into the Session form's "Speaker ID" field.`);
};

// Auth state
onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (user) {
    userDisplay.textContent = user.email;
    btnLogin.classList.add('hidden'); btnLogout.classList.remove('hidden');
    const snap = await getDoc(doc(db, 'users', user.uid));
    userDoc = snap.exists() ? snap.data() : null;
    if (userDoc?.admin) navAdmin.classList.remove('hidden'); else { navAdmin.classList.add('hidden'); if (!adminView.classList.contains('hidden')) show(scheduleView); }
    loadBookmarks();
    watchMyTickets();
  } else {
    userDisplay.textContent = '';
    btnLogin.classList.remove('hidden'); btnLogout.classList.add('hidden');
    navAdmin.classList.add('hidden'); userDoc = null;
    show(scheduleView); bookmarksCount.textContent = '0';
    watchMyTickets();
  }
});

// Hook filters
searchBox?.addEventListener('input', drawFiltered);
trackFilter?.addEventListener('change', drawFiltered);
onlyBookmarks?.addEventListener('change', drawFiltered);

// Initial render
renderSchedule();

// Deep-link open (?session=eventId:sessionId) after initial render
(async function openFromUrlOnce(){
  await new Promise(r => setTimeout(r, 500));
  const param = new URL(location.href).searchParams.get('session');
  if (!param) return;
  const [evId, sessionId] = param.split(':');
  const item = allSessions.find(x => x.evId===evId && x.id===sessionId);
  if (item) {
    const seed = hashSeed(`${evId}-${sessionId}-${item.s.title||''}`);
    const { primary } = getBannerUrl(item.s.title||'', seed);
    const start = item.s.startsAt ? fmt.format(new Date(item.s.startsAt.seconds*1000)) : '';
    const end   = item.s.endsAt   ? fmt.format(new Date(item.s.endsAt.seconds*1000))   : '';
    openSessionModal(evId, sessionId, item.s, item.sp, item.s.bannerUrl || primary, start, end);
  }
})();
