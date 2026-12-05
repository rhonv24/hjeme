/* Hjem — family app. Data: Supabase (auth, Postgres, storage, realtime). Weather: open-meteo. */
(() => {
const C = window.HJEM_CONFIG || {};
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const H8 = 8 * 3600e3, pad = n => String(n).padStart(2, '0');
const dkey = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const tkey = () => dkey(new Date());
const addDays = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return dkey(d); };
const fmtD = (k, o) => new Date(k + 'T12:00').toLocaleDateString('en-GB', o || {weekday:'short', day:'numeric', month:'short'});
const hm = s => (s || '').slice(11, 16);
const PREFS = ['Quick (≤30 min)', 'Kid-approved', 'No pork', 'Vegetarian', 'Fish', 'Cosy', 'Budget', 'One-pot'];
const LPREFS = ['No pork', 'Nut-free', 'No-cook', 'Picky eater', 'Warm (thermos)'];
/* Simple, pork- and nut-free matpakke ideas that work without Claude. Grapes and cherry tomatoes are halved for small children. */
const LUNCHES = [
  {title:'Rainbow wrap', minutes:5, why:'Colourful, easy to hold, no crumbs', ingredients:['tortilla', 'cream cheese', 'chicken slices (kyllingpålegg)', 'cucumber', 'grated carrot'], steps:['Spread cream cheese on the tortilla', 'Add chicken, cucumber strips and carrot', 'Roll tightly and cut into 4 pinwheels'], tip:'Wrap in baking paper so the rolls hold their shape.'},
  {title:'Knekkebrød with brunost and apple', minutes:3, why:'A Norwegian classic that stays crisp', ingredients:['knekkebrød', 'butter', 'brunost', 'apple'], steps:['Butter two knekkebrød and add thin brunost slices', 'Slice the apple and squeeze over a little lemon'], tip:'Lemon on the apple stops it going brown before lunch.'},
  {title:'Mini pancakes and banana', minutes:2, why:'Use leftover weekend lapper', ingredients:['small pancakes (lapper)', 'banana', 'natural yoghurt'], steps:['Pack 3–4 cold lapper', 'Add a banana and a small pot of yoghurt to dip'], tip:'Make a double batch on Sunday and freeze them in pairs.'},
  {title:'Bread with makrell i tomat', minutes:4, why:'Omega-3 that most kids like', ingredients:['wholegrain bread', 'makrell i tomat', 'cucumber', 'pepper'], steps:['Spread mackerel on two slices of bread', 'Add cucumber and pepper sticks on the side'], tip:'Put the mackerel slice on top so the bread stays dry.'},
  {title:'Pasta salad', minutes:5, why:'Leftover pasta becomes tomorrow’s lunch', ingredients:['cooked pasta', 'sweetcorn', 'peas', 'chicken', 'crème fraîche dressing'], steps:['Mix cold pasta, corn, peas and chicken pieces', 'Stir in a spoon of dressing and pack with a fork'], tip:'Cook extra pasta at dinner the night before.'},
  {title:'Egg muffins', minutes:3, why:'Bake six on Sunday, pack two a day', ingredients:['eggs', 'spinach', 'grated cheese', 'pepper'], steps:['Whisk eggs with spinach, cheese and diced pepper', 'Bake in a muffin tin at 180°C for 15 minutes', 'Pack two with bread or crackers'], tip:'They keep 3 days in the fridge.'},
  {title:'Hummus dip box', minutes:5, why:'Dipping makes vegetables more fun', ingredients:['hummus', 'pita bread', 'pepper', 'cherry tomatoes', 'cucumber'], steps:['Spoon hummus into a small pot', 'Cut pita into triangles and vegetables into sticks', 'Halve the cherry tomatoes lengthwise'], tip:'Check the barnehage’s sesame rules — hummus contains tahini.'},
  {title:'Cheese, crackers and grapes', minutes:3, why:'Kid-sized “lunsjbrett”', ingredients:['crackers', 'cheese (Norvegia)', 'grapes', 'carrot'], steps:['Cut cheese into cubes', 'Halve the grapes lengthwise', 'Pack with crackers and carrot sticks'], tip:'Halved grapes are much safer for under-fives.'},
  {title:'Rundstykke with egg', minutes:4, why:'Filling and easy to eat', ingredients:['rundstykke', 'boiled egg', 'mayonnaise or butter', 'cucumber'], steps:['Slice a boiled egg', 'Fill a buttered rundstykke with egg and cucumber'], tip:'Boil several eggs at once — they keep 5 days.'},
  {title:'Yoghurt jar with berries', minutes:3, why:'Sweet but not sugary', ingredients:['natural yoghurt', 'frozen berries', 'nut-free granola', 'knekkebrød'], steps:['Put frozen berries in the bottom of a jar', 'Add yoghurt; pack granola separately', 'Add a knekkebrød on the side'], tip:'Frozen berries thaw by lunch and keep the yoghurt cool.'},
  {title:'Chicken and cheese sandwich', minutes:4, why:'Simple and reliable', ingredients:['bread', 'butter', 'chicken slices (kyllingpålegg)', 'cheese', 'pepper'], steps:['Make a sandwich with chicken and cheese', 'Cut into four squares', 'Add pepper strips'], tip:'Most kyllingpålegg is pork-free, but check the label.'},
  {title:'Warm leftover soup', minutes:3, why:'Cosy on cold barnehage days', ingredients:['leftover soup or pasta', 'bread roll', 'thermos'], steps:['Fill the thermos with boiling water for 2 minutes', 'Empty it and add piping hot leftovers', 'Pack a bread roll'], tip:'Pre-heating the thermos keeps food warm until lunch.'}
];
const LEGACY = {'#0f7a6c':'#0f6b5f', '#2f6fb5':'#2b5a94', '#a2563c':'#8c4a32', '#6b5b95':'#5f4b86', '#8a6d1f':'#6b5418', '#3d7a3a':'#2f6a2e', '#9b3f63':'#8a3558'};
const COLORS = ['#0f6b5f', '#2b5a94', '#8c4a32', '#5f4b86', '#6b5418', '#2f6a2e', '#8a3558'];
const S = {events:[], rem:[], msgs:[], stories:[], meals:[], cmsBy:{}, likesBy:{}, invites:[], family:[], weather:null, ps:{}, meId:null, email:'',
  tab:'today', sel:tkey(), month:tkey().slice(0, 7), prefs:new Set(['Kid-approved', 'No pork']), ideas:[], busy:false, view:null, openIdea:-1,
  lists:[], items:[], sub:'dinner', openList:null, prices:{}, priceBusy:false, fillBusy:false,
  lprefs:new Set(['No pork', 'Nut-free']), lunchIdx:0, lunchAI:[], lunchBusy:false, openLunch:-1};
const urls = {};
const store = {get(k, d){try{return JSON.parse(localStorage.getItem(k)) ?? d}catch(e){return d}}, set(k, v){try{localStorage.setItem(k, JSON.stringify(v))}catch(e){}}};
const seen = new Set(store.get('hjem.seen', [])), rung = new Set(store.get('hjem.rung', []));
let lastRead = store.get('hjem.read', 0);
const ACCENTS = {teal:['Teal', '#0f7a6c'], fjord:['Fjord', '#2f5f9e'], heather:['Heather', '#7a4f86'], birch:['Birch', '#4f6b4a'], sand:['Sand', '#9a5b2e']};
function applyLook(){ const r = document.documentElement, m = store.get('hjem.mode', 'auto'), a = store.get('hjem.accent', 'teal');
  if (m === 'auto') delete r.dataset.theme; else r.dataset.theme = m; r.dataset.accent = ACCENTS[a] ? a : 'teal';
  const dark = m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = dark ? '#0e1418' : '#f2f4f3'; }
applyLook(); matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyLook);
{ const jt = new URLSearchParams(location.search).get('join'); if (jt) { store.set('hjem.join', jt); history.replaceState(null, '', location.pathname + location.hash); } }

function toast(t){ const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2800); }
const nm = id => (S.ps[id] && S.ps[id].name) || 'Someone';
const first = id => nm(id).split(' ')[0];
function colorOf(id){ const p = S.ps[id]; if (p && p.color && LEGACY[p.color.toLowerCase()]) return LEGACY[p.color.toLowerCase()]; if (p && p.color) return p.color; let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; }
function avi(id, sz){ const ini = nm(id).split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || '?';
  return `<span class="av ini" style="width:${sz}px;height:${sz}px;background:${esc(colorOf(id))};font-size:${Math.round(sz * .4)}px">${esc(ini)}</span>`; }

/* ---------- Supabase ---------- */
if (!C.supabaseUrl || /YOUR-/.test(C.supabaseUrl) || !window.supabase) { gate('setup'); return; }
const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:false}});
const q = async p => { const {data, error} = await p; if (error) throw error; return data; };

async function w(fn, ok){ try { await fn(); if (ok) toast(ok); return true; }
  catch (e) { toast('Couldn’t save — ' + ((e && e.message) || 'try again')); return false; } }

const T = {
  events: async () => { S.events = (await q(sb.from('events').select('*').order('start_at').limit(600))).map(e => ({id:e.id, title:e.title, day:e.day, start:e.start_at, end:e.end_at || '', allDay:e.all_day, note:e.note || '', source:e.source, by:e.created_by})); },
  reminders: async () => { S.rem = (await q(sb.from('reminders').select('*').order('due').limit(300))).map(r => ({id:r.id, text:r.text, day:r.day, due:r.due, done:r.done, by:r.created_by})); },
  messages: async () => { S.msgs = (await q(sb.from('messages').select('*').order('created_at', {ascending:false}).limit(200))).map(m => ({id:m.id, text:m.body, recipe:m.recipe || null, by:m.created_by, at:Date.parse(m.created_at)})).reverse(); },
  stories: async () => {
    S.stories = (await q(sb.from('stories').select('*').gt('expires_at', new Date().toISOString()).order('created_at', {ascending:false}).limit(100)))
      .map(s => ({id:s.id, path:s.path, caption:s.caption || '', by:s.created_by, at:Date.parse(s.created_at), expiresAt:Date.parse(s.expires_at)}));
    const need = S.stories.map(s => s.path).filter(p => !urls[p]);
    if (need.length) { const r = await q(sb.storage.from('snaps').createSignedUrls(need, 9 * 3600)); r.forEach(x => { if (x.signedUrl) urls[x.path] = x.signedUrl; }); }
    await T.story_comments(); await T.story_likes();
  },
  story_likes: async () => { const ids = S.stories.map(s => s.id); S.likesBy = {}; if (!ids.length) return;
    (await q(sb.from('story_likes').select('story_id,user_id').in('story_id', ids))).forEach(l => { (S.likesBy[l.story_id] ||= []).push(l.user_id); }); },
  event_invites: async () => { S.invites = await q(sb.from('event_invites').select('event_id,user_id,status,invited_by')); },
  story_comments: async () => { const ids = S.stories.map(s => s.id); S.cmsBy = {}; if (!ids.length) return;
    (await q(sb.from('story_comments').select('*').in('story_id', ids).order('created_at'))).forEach(c => { (S.cmsBy[c.story_id] ||= []).push({id:c.id, text:c.body, by:c.created_by}); }); },
  meals: async () => { S.meals = (await q(sb.from('meals').select('*').order('day', {ascending:false}).limit(60))).map(m => ({id:m.id, title:m.title, minutes:m.minutes, day:m.day, recipe:m.recipe || null, by:m.created_by})); },
  shopping_lists: async () => { S.lists = (await q(sb.from('shopping_lists').select('id,title,assigned_to,due_day,created_by,created_at,updated_at').order('created_at', {ascending:false}).limit(100)))
    .map(l => ({id:l.id, title:l.title, to:l.assigned_to, due:l.due_day, by:l.created_by, at:Date.parse(l.created_at), upd:Date.parse(l.updated_at)})); },
  shopping_items: async () => { S.items = (await q(sb.from('shopping_items').select('*').order('created_at').limit(2000)))
    .map(i => ({id:i.id, list:i.list_id, name:i.name, qty:i.qty || '', src:i.source || '', done:i.done, doneBy:i.done_by, by:i.created_by})); },
  profiles: async () => { S.ps = {}; (await q(sb.from('profiles').select('*'))).forEach(p => S.ps[p.id] = p); },
  family: async () => { S.family = (await q(sb.from('family').select('email').order('added_at'))).map(f => f.email); }
};
async function load(t){ try { await T[t](); } catch (e) { console.warn(t, e); } schedule(); }
async function loadAll(){ await Promise.all(Object.keys(T).map(t => T[t]().catch(e => console.warn(t, e)))); schedule(); }
const timers = {};
function soon(t){ clearTimeout(timers[t]); timers[t] = setTimeout(() => load(t === 'story_comments' ? 'story_comments' : t), 250); }

/* ---------- gate: sign-in, family check, name ---------- */
function gate(kind, extra){
  const g = $('#gate'); g.hidden = false;
  const box = h => { $('#gateBox').innerHTML = `<div class="logo big">hjem<b></b></div>` + h; };
  if (kind === 'setup') return box(`<p>Almost there — add your Supabase project URL and key to <b>config.js</b>, then reload.</p>`);
  if (kind === 'error') return box(`<p>Something went wrong: ${esc(extra)}</p><button class="btn" onclick="location.reload()">Try again</button>`);
  if (kind === 'email') { const invited = !!store.get('hjem.join', ''); const up = extra === 'signup' || (invited && extra !== 'signin!');
    box(`${invited ? '<p><b>You’ve been invited to join the family on Hjem.</b></p>' : ''}<p class="mute">${up ? 'Create your Hjem account.' : 'Sign in to Hjem.'}</p><form class="form" id="gF">
      <input type="email" name="e" required autocomplete="email" placeholder="you@example.com" value="${esc(store.get('hjem.email', ''))}">
      <input type="password" name="p" required minlength="8" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'Choose a password (8+ characters)' : 'Password'}">
      <button class="btn">${up ? 'Create account' : 'Sign in'}</button>
      <button type="button" class="btn ghost" id="gSw">${up ? 'I already have an account' : 'New here? Create an account'}</button></form>
      ${up ? '' : '<p class="mute small">Forgot your password? Ask whoever set up Hjem to reset it.</p>'}`);
    $('#gSw').onclick = () => gate('email', up ? 'signin!' : 'signup');
    $('#gF').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), em = String(f.get('e')).trim().toLowerCase(), pw = String(f.get('p'));
      const b = e.target.querySelector('.btn'); b.disabled = true; b.textContent = up ? 'Creating…' : 'Signing in…'; store.set('hjem.email', em);
      const {data, error} = up ? await sb.auth.signUp({email:em, password:pw}) : await sb.auth.signInWithPassword({email:em, password:pw});
      if (error) { b.disabled = false; b.textContent = up ? 'Create account' : 'Sign in';
        toast(/invalid login/i.test(error.message) ? 'Wrong email or password' : /already registered/i.test(error.message) ? 'That email already has an account — sign in instead' : error.message); return; }
      if (!data.session) { box(`<p>Your account was created, but Supabase is waiting for an email confirmation. Turn off <b>Confirm email</b> in Supabase (Authentication → Sign In / Providers → Email), then sign in.</p><button class="btn" onclick="location.reload()">Back to sign in</button>`); return; }
      enter(data.session); }; return; }
  if (kind === 'notfamily') { box(`${extra === 'badlink' ? '<p><b>That invite link has expired or was already used.</b></p>' : ''}<p>You’re signed in as <b>${esc(S.email)}</b>, but this email isn’t on the family list yet. Ask someone in the family to send you a new invite link, then try again.</p><button class="btn" onclick="location.reload()">Try again</button><button class="btn ghost" id="gOut">Sign out</button>`);
    $('#gOut').onclick = () => sb.auth.signOut().then(() => location.reload()); return; }
  if (kind === 'name') { box(`<p class="mute">What should the family call you?</p><form class="form" id="gF"><input name="n" required maxlength="40" placeholder="Your first name"><button class="btn">Continue</button></form>`);
    $('#gF').onsubmit = async e => { e.preventDefault(); const n = new FormData(e.target).get('n').trim();
      if (await w(() => q(sb.from('profiles').upsert({id:S.meId, name:n, color:colorOf(S.meId)})))) { await load('profiles'); start(); } }; }
}

let started = false;
async function enter(session){
  S.meId = session.user.id; S.email = session.user.email || '';
  let ok; try { ok = await q(sb.rpc('is_family')); } catch (e) { return gate('error', e.message); }
  const jt = store.get('hjem.join', ''); let bad = false;
  if (jt) { if (!ok) { try { ok = await q(sb.rpc('accept_invite', {p_token:jt})); } catch (e) { ok = false; } bad = !ok; } store.set('hjem.join', ''); }
  if (!ok && !bad) { try { ok = await q(sb.rpc('claim_family')); } catch (e) { ok = false; } } // first person in starts the family
  if (!ok) return gate('notfamily', bad ? 'badlink' : '');
  await loadAll();
  if (!S.ps[S.meId] || !S.ps[S.meId].name) return gate('name');
  start();
}
function start(){
  $('#gate').hidden = true; if (started) return; started = true;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
  const ch = sb.channel('hjem');
  ['events', 'reminders', 'messages', 'stories', 'story_comments', 'story_likes', 'event_invites', 'meals', 'profiles', 'family', 'shopping_lists', 'shopping_items'].forEach(t => ch.on('postgres_changes', {event:'*', schema:'public', table:t}, () => soon(t)));
  ch.subscribe();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadAll(); weather(); } });
  setInterval(tick, 30000); setTimeout(tick, 2000); setInterval(weather, 30 * 60e3); weather();
  go(location.hash.slice(1) || 'today');
}

/* ---------- weather (open-meteo, no key) ---------- */
const WK = c => c <= 1 ? 'sun' : c === 2 ? 'partly' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : 'rain';
const WN = {sun:'sunny', partly:'partly cloudy', cloud:'cloudy', fog:'fog', rain:'rain', snow:'snow', storm:'thunder'};
const WT = c => ({0:'Clear', 1:'Mostly clear', 2:'Partly cloudy', 3:'Overcast', 45:'Fog', 48:'Icy fog', 51:'Light drizzle', 53:'Drizzle', 55:'Heavy drizzle', 56:'Freezing drizzle', 57:'Freezing drizzle', 61:'Light rain', 63:'Rain', 65:'Heavy rain', 66:'Freezing rain', 67:'Freezing rain', 71:'Light snow', 73:'Snow', 75:'Heavy snow', 77:'Snow grains', 80:'Rain showers', 81:'Rain showers', 82:'Heavy showers', 85:'Snow showers', 86:'Heavy snow showers', 95:'Thunderstorm', 96:'Thunderstorm', 99:'Thunderstorm'})[c] || '';
async function weather(){
  const lat = C.lat ?? 59.9139, lon = C.lon ?? 10.7522;
  try { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5`);
    const j = await r.json(); const d = j.daily;
    S.weather = {place:C.place || 'Oslo', updatedAt:new Date().toISOString(), now:{t:j.current.temperature_2m, kind:WK(j.current.weather_code), text:WT(j.current.weather_code)},
      days:d.time.map((t, i) => ({date:t, hi:d.temperature_2m_max[i], lo:d.temperature_2m_min[i], kind:WK(d.weather_code[i])}))};
    schedule(); } catch (e) { console.warn('weather', e); }
}
function wxIcon(k){
  const cloud = (tx, ty, sc) => `<path transform="translate(${tx} ${ty}) scale(${sc})" d="M14 31a7 7 0 0 1-.5-13.9a10 10 0 0 1 19.4-1.6a7.5 7.5 0 1 1 1.6 15.5z" fill="var(--cloud)" stroke="var(--cloudline)" stroke-width="1.6" stroke-linejoin="round"/>`;
  const sun = (cx, cy, r) => `<g stroke="var(--sun)" stroke-width="2.4" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(d => { const t = d * Math.PI / 180, a = r + 3, b2 = r + 7; return `<line x1="${(cx + a * Math.cos(t)).toFixed(1)}" y1="${(cy + a * Math.sin(t)).toFixed(1)}" x2="${(cx + b2 * Math.cos(t)).toFixed(1)}" y2="${(cy + b2 * Math.sin(t)).toFixed(1)}"/>`; }).join('')}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--sun)"/>`;
  const drops = `<g stroke="var(--rain)" stroke-width="2.6" stroke-linecap="round"><line x1="17" y1="36" x2="15" y2="42"/><line x1="25" y1="36" x2="23" y2="42"/><line x1="33" y1="36" x2="31" y2="42"/></g>`;
  const flakes = `<g fill="var(--cloud)" stroke="var(--cloudline)" stroke-width="1.2"><circle cx="16" cy="39" r="2.6"/><circle cx="24" cy="42" r="2.6"/><circle cx="32" cy="39" r="2.6"/></g>`;
  const m = {sun:sun(24, 24, 8), partly:sun(17, 16, 6) + cloud(4, 7, .9), cloud:cloud(0, 2, 1), fog:cloud(0, -3, 1) + '<g stroke="var(--cloudline)" stroke-width="2.6" stroke-linecap="round"><line x1="9" y1="36" x2="39" y2="36"/><line x1="13" y1="42" x2="35" y2="42"/></g>',
    rain:cloud(0, -4, 1) + drops, snow:cloud(0, -4, 1) + flakes, storm:cloud(0, -4, 1) + '<path d="M25 30l-5 8h5l-3 8 9-11h-5l3-5z" fill="var(--sun)" stroke="#8a5a00" stroke-width=".8"/>'};
  return `<svg viewBox="0 0 48 48" class="ic" aria-hidden="true">${m[k] || m.cloud}</svg>`; }

/* ---------- rendering ---------- */
let rq = 0;
function schedule(){ if (rq) return; rq = requestAnimationFrame(() => { rq = 0; if (started) renderAll(); }); }
function renderAll(){ header(); stories(); today(); plan(); chat(); food(); if (S.view) viewer(); if (S.openList && $('#ov').classList.contains('on') && $('#listSheet')) listSheet(S.openList, true); }

function header(){ const d = new Date();
  $('#hd').innerHTML = `${esc(d.toLocaleDateString('en-GB', {weekday:'long'}))}<br><b style="color:var(--ink)">${esc(d.toLocaleDateString('en-GB', {day:'numeric', month:'long'}))}</b>`;
  $('#meAv').innerHTML = `<button data-act="settings" aria-label="Your profile">${avi(S.meId, 38)}</button>`;
  const h = d.getHours(), g = h < 5 ? 'Good night' : h < 11 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  $('#greet').textContent = `${g}, ${first(S.meId)}`; }

const live = () => { const n = Date.now(); return S.stories.filter(s => s.expiresAt > n); };
function groups(){ const g = new Map(); live().sort((a, b) => a.at - b.at).forEach(s => { if (!g.has(s.by)) g.set(s.by, []); g.get(s.by).push(s); });
  return [...g.entries()].sort((a, b) => (b[0] === S.meId) - (a[0] === S.meId) || b[1][b[1].length - 1].at - a[1][a[1].length - 1].at); }
const src = s => urls[s.path] || '';
function stories(){ const gs = groups();
  $('#stories').innerHTML = `<button class="st add" data-act="snap"><span class="ring"><span class="in" style="font-size:30px;font-weight:300">+</span></span><span class="sn">Add</span></button>` +
    gs.map(([by, l]) => { const top = l[l.length - 1]; const all = l.every(s => seen.has(s.id));
      return `<button class="st ${all ? 'seen' : ''}" data-story="${esc(by)}"><span class="ring"><img src="${esc(src(top))}" alt=""></span><span class="sn">${esc(by === S.meId ? 'You' : first(by))}</span></button>`; }).join('') +
    (gs.length ? '' : `<div class="mute small" style="align-self:center;padding-left:4px;max-width:200px">Snaps vanish 8 hours after they're posted.</div>`); }

function evRow(e, showDay){ const t = e.allDay ? 'All day' : hm(e.start); const end = !e.allDay && e.end ? hm(e.end) : '';
  return `<button class="item glass" data-ev="${esc(e.id)}"><span class="time">${esc(t)}${showDay ? `<small>${esc(fmtD(e.day, {weekday:'short', day:'numeric'}))}</small>` : end ? `<small>${esc(end)}</small>` : ''}</span><span class="grow"><span class="ttl">${esc(e.title)}</span>${e.note ? `<br><span class="mute small">${esc(e.note)}</span>` : ''}</span>${invitesFor(e.id).some(x => x.user_id === S.meId && x.status === 'going') ? '<span class="tag st-going">Going</span>' : invitesFor(e.id).length ? `<span class="tag">${invitesFor(e.id).length + 1} people</span>` : ''}${e.source === 'ios' ? '<span class="tag">iPhone</span>' : ''}</button>`; }
function remRow(r){ return `<div class="item glass ${r.done ? 'done' : ''}"><button class="chk ${r.done ? 'done' : ''}" data-rem="${esc(r.id)}" aria-label="Mark done"></button><span class="grow"><span class="ttl">${esc(r.text)}</span><br><span class="mute small">${esc(r.due ? fmtD(r.day) + ' · ' + hm(r.due) : 'No time set')}${r.by && r.by !== S.meId ? ' · from ' + esc(first(r.by)) : ''}</span></span><button class="x" data-delrem="${esc(r.id)}" aria-label="Delete">&#x2715;</button></div>`; }
const fork = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="var(--coral)" stroke-width="2" stroke-linecap="round"><path d="M7 3v7M5 3v4.5a2 2 0 0 0 4 0V3M7 10v11M17 21V3c-2.2 1.5-3 4.5-3 8h3"/></svg>';

function today(){ const wx = S.weather;
  $('#wx').innerHTML = wx ? `<div class="card glass wx"><div><div class="t">${esc(Math.round(wx.now.t))}°</div><div class="ttl" style="font-size:18px">${esc(wx.now.text)}</div><div class="mute small">${esc(wx.place)}</div></div>${wxIcon(wx.now.kind)}
    <div class="days">${wx.days.slice(0, 5).map(d => `<div class="day" aria-label="${esc((d.date === tkey() ? 'Today' : fmtD(d.date, {weekday:'long'})) + ': ' + WN[d.kind] + ', high ' + Math.round(d.hi) + ', low ' + Math.round(d.lo))}"><b>${esc(d.date === tkey() ? 'Today' : fmtD(d.date, {weekday:'short'}))}</b>${wxIcon(d.kind)}<span><b>${esc(Math.round(d.hi))}°</b> <span class="lo">${esc(Math.round(d.lo))}°</span></span></div>`).join('')}</div></div>`
    : `<div class="card glass wx"><div><div class="ttl">Weather</div><div class="mute small">Loading the forecast…</div></div>${wxIcon('partly')}</div>`;
  const n = new Date(), now = dkey(n), nowS = now + 'T' + pad(n.getHours()) + ':' + pad(n.getMinutes());
  const up = S.events.filter(e => e.day > now || (e.day === now && (e.allDay || (e.end || e.start) >= nowS))).slice(0, 4);
  $('#nextUp').innerHTML = up.length ? up.map(e => evRow(e, true)).join('') : `<div class="empty glass">Nothing coming up. <button class="lk" data-act="newEv">Add an event</button></div>`;
  const pend = myPending(); $('#invites').hidden = !pend.length;
  $('#invList').innerHTML = pend.map(e => `<div class="item glass"><button class="grow" data-ev="${esc(e.id)}" style="text-align:left"><span class="ttl">${esc(e.title)}</span><br><span class="mute small">${esc(fmtD(e.day, {weekday:'short', day:'numeric', month:'short'}))} · ${esc(e.allDay ? 'All day' : hm(e.start))} · from ${esc(first(e.by))}</span></button><button class="btn sm" data-rsvp="${esc(e.id)}|going">Going</button><button class="btn ghost sm" data-rsvp="${esc(e.id)}|no">No</button></div>`).join('');
  const open = S.rem.filter(r => !r.done).slice(0, 4);
  $('#remToday').innerHTML = open.length ? open.map(remRow).join('') : `<div class="empty glass">All clear — no open reminders.</div>`;
  const m = S.meals.find(x => x.day === now);
  $('#tonight').innerHTML = m ? `<div class="item glass"><span class="time">${fork}</span><span class="grow"><span class="ttl" style="font-size:18px">${esc(m.title)}</span>${m.minutes ? `<br><span class="mute small">${esc(m.minutes)} min</span>` : ''}</span></div>`
    : `<div class="empty glass">Nothing planned yet. <button class="lk" data-go="dinner">Get ideas</button></div>`;
  const mine = myLists(); $('#myShop').hidden = !mine.length; $('#myLists').innerHTML = mine.map(listRow).join(''); }

function plan(){ const [y, mo] = S.month.split('-').map(Number); const f = new Date(y, mo - 1, 1); const off = (f.getDay() + 6) % 7; const start = new Date(y, mo - 1, 1 - off);
  $('#monL').textContent = f.toLocaleDateString('en-GB', {month:'long', year:'numeric'});
  const evD = new Set(S.events.map(e => e.day)), reD = new Set(S.rem.filter(r => !r.done).map(r => r.day));
  let h = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<div class="wd">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); const k = dkey(d); if (i >= 35 && d.getMonth() !== mo - 1) break;
    h += `<button class="cell ${d.getMonth() !== mo - 1 ? 'out' : ''} ${k === tkey() ? 'today' : ''} ${k === S.sel ? 'sel' : ''}" data-day="${k}">${d.getDate()}<span class="dots">${evD.has(k) ? '<i></i>' : ''}${reD.has(k) ? '<i class="r"></i>' : ''}</span></button>`; }
  $('#grid').innerHTML = h; $('#selL').textContent = S.sel === tkey() ? 'Today' : fmtD(S.sel, {weekday:'long', day:'numeric', month:'long'});
  const ev = S.events.filter(e => e.day === S.sel), rm = S.rem.filter(r => r.day === S.sel);
  $('#agenda').innerHTML = (ev.map(e => evRow(e)).join('') + rm.map(remRow).join('')) || `<div class="empty glass">A free day.</div>`;
  const all = S.rem.filter(r => !r.done); $('#remAll').innerHTML = all.length ? all.map(remRow).join('') : `<div class="empty glass">No open reminders.</div>`; }

function chat(){ let h = '', lastD = ''; const ms = S.msgs;
  if (!ms.length) h = `<div class="empty glass">Say hei to the family — messages show here for everyone.</div>`;
  ms.forEach((m, i) => { const d = dkey(m.at); if (d !== lastD) { h += `<div class="dsep">${esc(d === tkey() ? 'Today' : fmtD(d, {weekday:'long', day:'numeric', month:'short'}))}</div>`; lastD = d; }
    const me = m.by === S.meId, prev = ms[i - 1], cont = prev && prev.by === m.by && m.at - prev.at < 300000 && dkey(prev.at) === d;
    h += `<div class="msg ${me ? 'me' : ''}" style="${cont ? '' : 'margin-top:6px'}">${me ? '' : (cont ? '<span style="width:30px;flex:none"></span>' : avi(m.by, 30))}<div>${!me && !cont ? `<div class="who">${esc(first(m.by))}</div>` : ''}${m.recipe ? recipeBub(m, i) : `<div class="bub">${esc(m.text)}</div>`}</div><span class="tm">${esc(new Date(m.at).toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'}))}</span></div>`; });
  const atEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120; $('#chat').innerHTML = h;
  if (S.tab === 'chat') { if (atEnd || (chat.n !== ms.length && ms.length && ms[ms.length - 1].by === S.meId)) scrollTo(0, document.body.scrollHeight); markRead(); }
  chat.n = ms.length;
  const unread = ms.filter(m => m.at > lastRead && m.by !== S.meId).length; const b = $('#badge'); b.hidden = !unread || S.tab === 'chat'; b.textContent = unread > 9 ? '9+' : unread;
  const pb = $('#pbadge'), pn = myPending().length; pb.hidden = !pn; pb.textContent = pn; }
function recipeBub(m, i){ const r = m.recipe; return `<button class="bub rcp" data-rmsg="${i}"><span class="rk">Recipe</span><b>${esc(r.title)}</b><span class="small">${esc(r.minutes || '')} min${r.why ? ' · ' + esc(r.why) : ''}</span><span class="rl">See recipe</span></button>`; }
function recipeText(d){ const NL = String.fromCharCode(10); return d.title + ' (' + d.minutes + ' min)' + NL + NL + 'Ingredients:' + NL + (d.ingredients || []).map(x => '• ' + x).join(NL) + NL + NL + 'Steps:' + NL + (d.steps || []).map((x, i) => (i + 1) + '. ' + x).join(NL); }
function recipeSheet(d){ sheet(`<h3>${esc(d.title)}</h3><p class="mute" style="margin:-6px 0 12px">${esc(d.minutes)} min${d.why ? ' · ' + esc(d.why) : ''}</p>
  <div class="ing">${(d.ingredients || []).map(x => `<span>${esc(x)}</span>`).join('')}</div><ol class="steps">${(d.steps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
  <div class="row2"><select id="rsDay" aria-label="Day">${dayOpts(tkey())}</select><button class="btn" id="rsPlan">Plan it</button><button class="btn ghost" id="rsShare">Share</button></div>
  <div class="row2" style="margin-top:8px"><button class="btn ghost" id="rsShop">Add ingredients to a list</button></div>`, b => {
  $('#rsPlan', b).onclick = async () => { const day = $('#rsDay').value; if (await planMeal(d, day)) closeSheet(); };
  $('#rsShop', b).onclick = () => toListSheet(d.ingredients || [], d.title);
  $('#rsShare', b).onclick = () => shareOut(d); }); }
const recipeOf = d => d && d.ingredients ? {title:d.title, minutes:d.minutes, why:d.why || '', ingredients:(d.ingredients || []).slice(0, 15).map(String), steps:(d.steps || []).slice(0, 10).map(String)} : null;
async function planMeal(d, day, quiet){ const ok = await w(() => q(sb.from('meals').upsert({day, title:d.title, minutes:d.minutes || null, recipe:recipeOf(d)}, {onConflict:'day'})), quiet ? '' : 'Planned for ' + (day === tkey() ? 'tonight' : fmtD(day, {weekday:'long'}))); if (ok) load('meals'); return ok; }
async function sendRecipe(d){ const recipe = {title:d.title, minutes:d.minutes, why:d.why, ingredients:(d.ingredients || []).slice(0, 15), steps:(d.steps || []).slice(0, 10)};
  if (await w(() => q(sb.from('messages').insert({body:'Recipe: ' + d.title, recipe})), 'Sent to the family chat')) load('messages'); }
async function shareOut(d){ const text = recipeText(d); try { if (navigator.share) { await navigator.share({title:d.title, text}); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Recipe copied'); } catch (e) { toast('Couldn’t share from here'); } }
function markRead(){ const l = S.msgs[S.msgs.length - 1]; if (l && l.at > lastRead) { lastRead = l.at; store.set('hjem.read', lastRead); } }

function dayOpts(sel){ let o = ''; for (let i = 0; i < 7; i++) { const k = addDays(tkey(), i); o += `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(i === 0 ? 'Tonight' : fmtD(k, {weekday:'long'}))}</option>`; } return o; }
/* ---------- food: dinner week ---------- */
const weekDays = () => Array.from({length:7}, (_, i) => addDays(tkey(), i));
const dayName = k => k === tkey() ? 'Tonight' : fmtD(k, {weekday:'long'});
function food(){ dinner(); shop(); lunch();
  document.querySelectorAll('.food-seg [data-sub]').forEach(b => { const on = b.dataset.sub === S.sub; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('#t-food .sub').forEach(s => s.classList.toggle('on', s.id === 's-' + S.sub));
  $('#foodH').textContent = {dinner:'What’s for dinner?', shop:'Shopping lists', lunch:'Matpakke'}[S.sub];
  const n = myLists().length, c = $('#shopCnt'), fb = $('#fbadge'); c.hidden = fb.hidden = !n; c.textContent = fb.textContent = n; }
function dinner(){ let h = '';
  for (const k of weekDays()) { const m = S.meals.find(x => x.day === k);
    h += `<div class="item glass"><button class="mealbtn" data-meal="${k}"><span style="display:flex;gap:12px;align-items:center"><span class="time" style="min-width:64px;font-size:16px">${esc(k === tkey() ? 'Tonight' : fmtD(k, {weekday:'short'}))}<small>${esc(fmtD(k, {day:'numeric', month:'short'}))}</small></span><span class="grow">${m ? `<span class="ttl">${esc(m.title)}</span>${m.recipe ? '<br><span class="mute small">Recipe · tap for ingredients</span>' : ''}` : '<span class="mute">Nothing planned — tap to add</span>'}</span></span></button>${m ? `<button class="x" data-delmeal="${esc(m.id)}" aria-label="Remove ${esc(m.title)}">&#x2715;</button>` : ''}</div>`; }
  $('#week').innerHTML = h; $('#prefs').innerHTML = PREFS.map(p => `<button class="chip ${S.prefs.has(p) ? 'on' : ''}" data-pref="${esc(p)}">${esc(p)}</button>`).join('');
  const empty = weekDays().filter(k => !S.meals.some(m => m.day === k)).length, fb = $('#fillBtn');
  fb.hidden = !empty; fb.disabled = S.fillBusy; fb.innerHTML = S.fillBusy ? '<span class="spin"></span> Planning…' : `Fill ${empty === 1 ? 'the empty day' : 'the ' + empty + ' empty days'} with ideas`;
  const b = $('#ideaBtn'); b.disabled = S.busy; b.innerHTML = S.busy ? '<span class="spin"></span> Thinking…' : (S.ideas.length ? 'Suggest 4 more' : 'Suggest 4 dinners');
  $('#ideas').innerHTML = S.ideas.map((d, i) => `<div class="idea glass"><h3>${esc(d.title)}</h3><div class="mute small">${esc(d.minutes)} min · ${esc(d.why)}</div><div class="ing">${(d.ingredients || []).slice(0, 10).map(x => `<span>${esc(x)}</span>`).join('')}</div>
    ${S.openIdea === i ? `<ol>${(d.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}<div class="row2"><button class="btn ghost sm" data-idea="${i}">${S.openIdea === i ? 'Hide steps' : 'How to make it'}</button><button class="btn ghost sm" data-tolist="${i}">Add to list</button><button class="btn ghost sm" data-send="${i}">Send to chat</button><button class="btn ghost sm" data-share="${i}">Share</button></div>
    <div class="row2"><select id="ds${i}" aria-label="Day">${dayOpts(tkey())}</select><button class="btn sm" data-plan="${i}">Plan it</button></div></div>`).join(''); }
function mealSheet(day){ const m = S.meals.find(x => x.day === day);
  if (m && m.recipe) { recipeSheet(m.recipe); return; }
  sheet(`<h3>${esc(dayName(day))}</h3>${m ? `<p class="ttl" style="margin:-6px 0 12px">${esc(m.title)}</p>` : ''}
  <form class="form" id="fMeal"><label>${m ? 'Change dinner to' : 'What’s for dinner?'}<input name="t" required maxlength="120" placeholder="e.g. Taco" value=""></label><button class="btn">${m ? 'Save' : 'Plan it'}</button></form>
  <div class="row2" style="margin-top:10px"><button class="btn ghost" data-act="ideasFor">Get ideas instead</button></div>`, b => {
    $('#fMeal', b).onsubmit = async e => { e.preventDefault(); const t = new FormData(e.target).get('t').trim(); if (t && await planMeal({title:t}, day)) closeSheet(); }; }); }
async function fillWeek(){ if (S.fillBusy) return; const empty = weekDays().filter(k => !S.meals.some(m => m.day === k)); if (!empty.length) return;
  S.fillBusy = true; schedule();
  try { const {data, error} = await sb.functions.invoke('dinner', {body:{mode:'week', n:empty.length, prefs:[...S.prefs], have:$('#have').value.trim().slice(0, 160), recent:S.meals.slice(0, 14).map(m => m.title)}});
    if (error) throw error; const ideas = (data && data.ideas) || [];
    let n = 0; for (let i = 0; i < empty.length && i < ideas.length; i++) { const x = ideas[i];
      if (await planMeal({title:String(x.title || 'Dinner'), minutes:Number(x.minutes) || 30, why:String(x.why || ''), ingredients:(x.ingredients || []).map(String), steps:(x.steps || []).map(String)}, empty[i], true)) n++; }
    toast(n ? `Planned ${n} dinner${n > 1 ? 's' : ''} — tap a day to swap it` : 'No ideas came back, try again'); }
  catch (e) { toast('Dinner ideas aren’t available right now'); console.warn(e); }
  S.fillBusy = false; schedule(); }
function weekList(){ const ms = weekDays().map(k => S.meals.find(m => m.day === k)).filter(m => m && m.recipe);
  if (!ms.length) { toast('No planned dinners with recipes this week yet'); return; }
  toListSheet(ms.flatMap(m => (m.recipe.ingredients || []).map(x => ({name:x, src:m.title}))), 'Dinners this week', true); }

/* ---------- food: shopping lists ---------- */
const itemsOf = id => S.items.filter(i => i.list === id);
const openOf = id => itemsOf(id).filter(i => !i.done);
const myLists = () => S.lists.filter(l => l.to === S.meId && openOf(l.id).length);
const forWho = l => l.to ? (l.to === S.meId ? 'For you' : 'For ' + first(l.to)) : 'Anyone';
function listRow(l){ const all = itemsOf(l.id), open = openOf(l.id), pct = all.length ? Math.round((all.length - open.length) / all.length * 100) : 0;
  return `<button class="lst glass" data-list="${esc(l.id)}">${l.to ? avi(l.to, 38) : '<span class="av" style="width:38px;height:38px;display:grid;place-items:center;font-weight:800;color:var(--mute)">∗</span>'}<span class="grow"><span class="ttl">${esc(l.title)}</span><br>
  <span class="mute small">${esc(forWho(l))}${l.due ? ' · ' + esc(dayName(l.due).replace('Tonight', 'Today')) : ''} · ${open.length ? esc(open.length + ' left of ' + all.length) : all.length ? 'All done' : 'Empty'}</span><span class="bar2"><i style="width:${pct}%"></i></span></span></button>`; }
function shop(){ const act = S.lists.filter(l => openOf(l.id).length || !itemsOf(l.id).length), done = S.lists.filter(l => !act.includes(l));
  act.sort((a, b) => (b.to === S.meId) - (a.to === S.meId) || b.upd - a.upd);
  $('#lists').innerHTML = act.length ? act.map(listRow).join('') : `<div class="empty glass">No shopping lists. Make one and give it to whoever’s going to the shop — they’ll get a notification.</div>`;
  $('#doneLists').innerHTML = done.length ? `<details class="more"><summary>Finished lists (${done.length})</summary><div class="list" style="margin-top:10px">${done.slice(0, 20).map(listRow).join('')}</div></details>` : ''; }
function whoChips(sel, name){ return `<div class="chips" role="radiogroup" aria-label="Who is shopping">${[['', 'Anyone'], ...Object.keys(S.ps).filter(id => S.ps[id].name).map(id => [id, id === S.meId ? 'Me' : first(id)])]
  .map(([id, l]) => `<button type="button" class="chip who-chip ${sel === id ? 'on' : ''}" data-${name}="${esc(id)}" role="radio" aria-checked="${sel === id}">${id ? avi(id, 22) : ''}${esc(l)}</button>`).join('')}</div>`; }
function splitItems(txt){ return String(txt || '').split(/\n|,(?![^(]*\))/).map(s => s.trim()).filter(Boolean).slice(0, 60).map(s => s.slice(0, 80)); }
function newListSheet(pre){ pre = pre || {}; let who = pre.to ?? '';
  const srcs = new Map((pre.items || []).filter(x => x && x.src).map(x => [x.name.slice(0, 80), x.src]));
  const draw = () => sheet(`<h3>New shopping list</h3><form class="form" id="fList"><label>Name<input name="t" required maxlength="80" value="${esc(pre.title || '')}" placeholder="e.g. Kiwi after work"></label>
    <div class="form"><span style="font-size:14px;font-weight:700">Who’s shopping?</span>${whoChips(who, 'who')}</div>
    <label>For<select name="d"><option value="">No particular day</option>${weekDays().map(k => `<option value="${k}" ${pre.due === k ? 'selected' : ''}>${esc(dayName(k).replace('Tonight', 'Today'))}</option>`).join('')}</select></label>
    <label>Items <span class="mute small" style="font-weight:500">one per line, or separated by commas</span><textarea name="i" class="field" rows="6" style="padding:10px 12px;min-height:120px">${esc((pre.items || []).map(x => x.name || x).join('\n'))}</textarea></label>
    <button class="btn">Create list${who && who !== S.meId ? ' and notify ' + esc(first(who)) : ''}</button></form>`, b => {
    b.querySelectorAll('[data-who]').forEach(x => x.onclick = () => { const f = new FormData($('#fList', b)); pre.title = f.get('t'); pre.due = f.get('d'); pre.items = splitItems(f.get('i')); who = x.dataset.who; draw(); });
    $('#fList', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); const names = splitItems(f.get('i'));
      const btn = e.target.querySelector('.btn:last-child'); btn.disabled = true;
      let id; const ok = await w(async () => { const l = await q(sb.from('shopping_lists').insert({title:String(f.get('t')).trim(), assigned_to:who || null, due_day:f.get('d') || null}).select('id').single()); id = l.id;
        if (names.length) await q(sb.from('shopping_items').insert(names.map(n => ({list_id:id, name:n, source:srcs.get(n) || null})))); },
        who && who !== S.meId ? `List sent to ${first(who)}` : 'List created');
      if (!ok) { btn.disabled = false; return; }
      await Promise.all([load('shopping_lists'), load('shopping_items')]); listSheet(id); }; });
  draw(); }
function listSheet(id, keep){ const l = S.lists.find(x => x.id === id); if (!l) { if (keep) { S.openList = null; closeSheet(); toast('That list was deleted'); } return; }
  S.openList = id; const its = itemsOf(id), open = its.filter(i => !i.done), done = its.filter(i => i.done), pr = S.prices[id];
  const old = $('#addIt'), draft = old ? old.value : '', focus = document.activeElement === old;
  const cheap = i => { if (!pr) return ''; const h = pr.items.find(x => x.item.toLowerCase() === i.name.toLowerCase()); if (!h) return '';
    const best = Object.entries(h.prices || {}).sort((a, b) => a[1] - b[1])[0]; return best ? `<span class="pr">${esc(kr(best[1]))} · ${esc(CH[best[0]] || best[0])}</span>` : ''; };
  const row = i => `<div class="it ${i.done ? 'done' : ''}"><button class="chk ${i.done ? 'done' : ''}" data-item="${esc(i.id)}" aria-label="${i.done ? 'Untick' : 'Tick off'} ${esc(i.name)}"></button><span class="nm"><span class="nt">${esc(i.name)}${i.qty ? ' <span class="mute">· ' + esc(i.qty) + '</span>' : ''}</span>${i.src ? `<span class="src">${esc(i.src)}</span>` : ''}${i.done && i.doneBy && i.doneBy !== S.meId ? `<span class="src">Got by ${esc(first(i.doneBy))}</span>` : ''}</span>${i.done ? '' : cheap(i)}<button class="x" data-delitem="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">&#x2715;</button></div>`;
  sheet(`<div id="listSheet"><h3>${esc(l.title)}</h3><p class="mute small" style="margin:-8px 0 8px">Made by ${esc(l.by === S.meId ? 'you' : first(l.by))}${l.due ? ' · for ' + esc(dayName(l.due).replace('Tonight', 'today')) : ''}</p>
    <div class="form"><span style="font-size:14px;font-weight:700">Who’s shopping?</span>${whoChips(l.to || '', 'assign')}</div>
    <h2 class="sh2">${open.length ? open.length + ' to get' : its.length ? 'All done' : 'No items yet'}</h2>
    <form class="addrow" id="fItem"><input id="addIt" class="field" maxlength="300" placeholder="Add items — e.g. milk, bread, 6 eggs" autocomplete="off" aria-label="Add item"><button class="btn">Add</button></form>
    <div class="items">${open.map(row).join('')}</div>
    ${done.length ? `<h2 class="sh2">In the basket (${done.length})</h2><div class="items">${done.map(row).join('')}</div>` : ''}
    <h2 class="sh2">Where is it cheapest?</h2>${priceBox(id)}
    <div class="acts" style="flex-wrap:wrap">${done.length ? '<button class="btn ghost sm" data-act="clearDone">Remove ticked items</button>' : ''}<button class="btn ghost sm" data-act="shareList">Share as text</button><button class="btn ghost sm" data-dellist="${esc(id)}">Delete list</button></div></div>`, b => {
    const ai = $('#addIt', b); ai.value = draft; if (focus) ai.focus();
    $('#fItem', b).onsubmit = async e => { e.preventDefault(); const names = splitItems(ai.value); if (!names.length) return; ai.value = '';
      if (await w(() => q(sb.from('shopping_items').insert(names.map(n => ({list_id:id, name:n})))))) load('shopping_items'); else ai.value = names.join(', '); };
    b.querySelectorAll('[data-assign]').forEach(x => x.onclick = async () => { const to = x.dataset.assign || null; if (to === (l.to || null)) return;
      if (await w(() => q(sb.from('shopping_lists').update({assigned_to:to}).eq('id', id)), to && to !== S.meId ? `Given to ${first(to)} — they’ll be notified` : 'Updated')) load('shopping_lists'); }); }); }

/* ---------- prices (Kassalapp via the prices function) ---------- */
const CH = {KIWI:'Kiwi', REMA_1000:'Rema 1000', MENY_NO:'Meny', COOP_EXTRA:'Extra', COOP_PRIX:'Prix', COOP_MEGA:'Coop Mega', COOP_OBS:'Obs', SPAR_NO:'Spar', JOKER_NO:'Joker', BUNNPRIS:'Bunnpris', ODA_NO:'Oda'};
const kr = n => 'kr ' + Number(n).toLocaleString('nb-NO', {minimumFractionDigits:2, maximumFractionDigits:2});
function priceBox(id){ const pr = S.prices[id], open = openOf(id);
  if (S.priceBusy === id) return `<div class="note glass" style="display:flex;gap:10px;align-items:center"><span class="spin"></span> Checking prices at Kiwi, Rema, Meny, Extra, Spar and more…</div>`;
  if (!pr) return open.length ? `<p class="mute small" style="margin:0 2px 8px">Compares today’s prices for the same products across Norwegian chains (prices from Kassalapp; in-store stock isn’t available).</p><button class="btn ghost" data-act="prices">Compare prices for ${open.length} item${open.length > 1 ? 's' : ''}</button>` : '';
  // Compare chains fairly: only on items that every leading chain has a price for.
  const top = pr.chains.filter(c => c.found >= Math.max(1, pr.chains[0] ? pr.chains[0].found - 1 : 1)).slice(0, 6);
  const common = pr.items.filter(h => top.every(c => h.prices && h.prices[c.code]));
  const fair = top.map(c => ({...c, sum:common.reduce((s, h) => s + h.prices[c.code], 0)})).sort((a, b) => a.sum - b.sum);
  const best = fair[0], worst = fair[fair.length - 1];
  const missing = pr.items.filter(h => !h.prices || !Object.keys(h.prices).length).map(h => h.item);
  return `<div class="cmp">${common.length && best ? fair.map(c => `<div class="row ${c === best ? 'best' : ''}"><b>${esc(c.name)}</b>${c === best ? '<span class="best-tag">Cheapest</span>' : ''}<span class="amt">${esc(kr(c.sum))}</span></div>`).join('') : '<p class="mute small">Not enough matching products to compare chains.</p>'}</div>
    ${common.length && best ? `<p class="mute small" style="margin:0 2px">Compared on ${common.length} of ${pr.total} items found at all of these chains.${worst && worst !== best ? ` ${esc(best.name)} saves about ${esc(kr(worst.sum - best.sum))} over ${esc(worst.name)}.` : ''} Cheapest chain per item is shown next to each item.</p>` : ''}
    ${missing.length ? `<p class="mute small" style="margin:6px 2px 0">No match for: ${esc(missing.join(', '))}.</p>` : ''}${pr.limited ? '<p class="mute small" style="margin:6px 2px 0">Price lookups hit the hourly limit — try the rest in a minute.</p>' : ''}
    <div class="row2" style="margin-top:8px"><button class="btn ghost sm" data-act="prices">Check again</button></div>`; }
async function comparePrices(id){ const open = openOf(id).map(i => i.name); if (!open.length || S.priceBusy) return;
  S.priceBusy = id; listSheet(id, true);
  try { const {data, error} = await sb.functions.invoke('prices', {body:{items:open}}); if (error) throw error;
    if (data && data.error) throw new Error(data.error); S.prices[id] = data; }
  catch (e) { console.warn(e); let msg = ''; try { msg = (await e.context.json()).error || ''; } catch (_) {}
    toast(/KASSALAPP/.test(msg) ? 'Price comparison needs a Kassalapp key in Supabase' : 'Couldn’t check prices right now'); }
  S.priceBusy = false; if (S.openList === id) listSheet(id, true); }
function listText(id){ const l = S.lists.find(x => x.id === id), NL = String.fromCharCode(10); return l.title + NL + openOf(id).map(i => '• ' + i.name + (i.qty ? ' (' + i.qty + ')' : '')).join(NL); }

/* ---------- add ingredients to a list ---------- */
function toListSheet(ings, source, multi){ const rows = ings.map(x => typeof x === 'string' ? {name:x, src:source} : x).filter(x => x.name);
  const lists = S.lists.filter(l => openOf(l.id).length || !itemsOf(l.id).length);
  sheet(`<h3>Add to a shopping list</h3><p class="mute small" style="margin:-8px 0 10px">Untick what you already have.</p>
    <div class="items" id="pickIt">${rows.map((x, i) => `<label class="it"><input type="checkbox" checked data-i="${i}" style="width:22px;height:22px;accent-color:var(--teal)"><span class="nm">${esc(x.name)}${multi && x.src ? `<span class="src">${esc(x.src)}</span>` : ''}</span></label>`).join('')}</div>
    ${lists.length ? `<div class="form"><span style="font-size:14px;font-weight:700">Add to</span><div class="list">${lists.slice(0, 6).map(l => `<button class="lst glass" data-addto="${esc(l.id)}"><span class="grow"><span class="ttl">${esc(l.title)}</span><br><span class="mute small">${esc(forWho(l))} · ${openOf(l.id).length} items</span></span><span class="lk">Add</span></button>`).join('')}</div></div>` : ''}
    <div class="acts"><button class="btn" id="toNew">${lists.length ? 'Or start a new list' : 'Start a new list'}</button></div>`, b => {
    const picked = () => [...b.querySelectorAll('[data-i]')].filter(c => c.checked).map(c => rows[+c.dataset.i]);
    b.querySelectorAll('[data-addto]').forEach(x => x.onclick = async () => { const p = picked(); if (!p.length) return toast('Nothing ticked');
      if (await w(() => q(sb.from('shopping_items').insert(p.map(r => ({list_id:x.dataset.addto, name:r.name.slice(0, 80), source:(r.src || '').slice(0, 80) || null})))), `Added ${p.length} item${p.length > 1 ? 's' : ''}`)) { load('shopping_items'); closeSheet(); } });
    $('#toNew', b).onclick = () => { const p = picked(); newListSheet({title:source || '', items:p}); }; }); }

/* ---------- food: matpakke ---------- */
function lunch(){ $('#lprefs').innerHTML = LPREFS.map(p => `<button class="chip ${S.lprefs.has(p) ? 'on' : ''}" data-lpref="${esc(p)}">${esc(p)}</button>`).join('');
  const b = $('#lunchBtn'); b.disabled = S.lunchBusy; b.innerHTML = S.lunchBusy ? '<span class="spin"></span> Thinking…' : 'New ideas from Claude';
  const base = S.lprefs.has('Warm (thermos)') ? LUNCHES : LUNCHES.filter(x => x.title !== 'Warm leftover soup');
  const pick = S.lunchAI.length ? S.lunchAI : Array.from({length:4}, (_, i) => base[(S.lunchIdx + i) % base.length]);
  S.lunchShown = pick;
  $('#lunches').innerHTML = pick.map((d, i) => `<div class="idea glass"><h3>${esc(d.title)}</h3><div class="mute small">${esc(d.minutes)} min to pack · ${esc(d.why)}</div>
    <div class="ing">${(d.ingredients || []).map(x => `<span>${esc(x)}</span>`).join('')}</div>
    ${S.openLunch === i ? `<ol>${(d.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${d.tip ? `<div class="tip">${esc(d.tip)}</div>` : ''}
    <div class="row2"><button class="btn ghost sm" data-lunch="${i}">${S.openLunch === i ? 'Hide steps' : 'How to pack it'}</button><button class="btn ghost sm" data-ltolist="${i}">Add to list</button></div></div>`).join('')
    + (S.lunchAI.length ? `<button class="lk" data-act="lunchBasic" style="margin:6px 4px">Back to the everyday ideas</button>` : ''); }
async function lunchAI(){ if (S.lunchBusy) return; S.lunchBusy = true; schedule();
  try { const {data, error} = await sb.functions.invoke('dinner', {body:{mode:'matpakke', prefs:[...S.lprefs], recent:(S.lunchAI.length ? S.lunchAI : S.lunchShown || []).map(x => x.title)}});
    if (error) throw error; const arr = (data && data.ideas) || [];
    if (arr.length) { S.lunchAI = arr.slice(0, 4).map(x => ({title:String(x.title || 'Matpakke'), minutes:Number(x.minutes) || 5, why:String(x.why || ''), ingredients:(x.ingredients || []).map(String), steps:(x.steps || []).map(String), tip:String(x.tip || '')})); S.openLunch = -1; }
    else toast('No ideas came back, try again'); }
  catch (e) { toast('Claude’s ideas aren’t available right now'); console.warn(e); }
  S.lunchBusy = false; schedule(); }

/* ---------- story viewer ---------- */
function openStories(by){ const flat = groups().flatMap(g => g[1]); const i = flat.findIndex(s => s.by === by && !seen.has(s.id)); const j = i >= 0 ? i : flat.findIndex(s => s.by === by); if (j < 0) return;
  S.view = {list:flat.map(s => s.id), i:j}; markSeen(); viewer(); $('#view').classList.add('on'); }
const curStory = () => S.view ? S.stories.find(s => s.id === S.view.list[S.view.i]) : null;
function markSeen(){ const s = curStory(); if (s) { seen.add(s.id); store.set('hjem.seen', [...seen].slice(-300)); } }
function viewer(){ const s = curStory(); if (!s || s.expiresAt <= Date.now()) { closeView(); return; }
  const left = Math.max(0, s.expiresAt - Date.now()), hl = left >= 3600e3 ? Math.floor(left / 3600e3) + 'h left' : Math.ceil(left / 60000) + 'm left';
  const v = $('#view'), keep = v.querySelector('#cIn'), draft = keep ? keep.value : '', focus = document.activeElement === keep; const cms = S.cmsBy[s.id] || [];
  v.innerHTML = `<img class="ph" src="${esc(src(s))}" alt="${esc(s.caption || 'Family photo')}"><div class="vtop"><div class="segs">${S.view.list.map((_, i) => `<i class="${i <= S.view.i ? 'on' : ''}"></i>`).join('')}</div>
  <div class="vhd">${avi(s.by, 34)}<span class="grow">${esc(s.by === S.meId ? 'You' : first(s.by))} <span class="left">· ${esc(hl)}</span></span>${s.by === S.meId ? '<button class="x" data-act="delStory" aria-label="Delete now"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>' : ''}<button class="x" data-act="closeView" aria-label="Close" style="font-size:20px">&#x2715;</button></div></div>
  <button class="zone l" data-act="prevS" aria-label="Previous"></button><button class="zone r" data-act="nextS" aria-label="Next"></button>
  <div class="vbot">${s.caption ? `<div class="cap">${esc(s.caption)}</div>` : ''}${likeBar(s)}<div class="cms">${cms.map(c => `<div class="cm">${avi(c.by, 24)}<span><b>${esc(c.by === S.meId ? 'You' : first(c.by))}</b> ${esc(c.text)}</span></div>`).join('')}</div>
  <form id="cForm"><input id="cIn" placeholder="Comment…" maxlength="300" autocomplete="off"><button class="send" aria-label="Send comment"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form></div>`;
  const ci = $('#cIn'); ci.value = draft; if (focus) ci.focus(); const cl = v.querySelector('.cms'); cl.scrollTop = cl.scrollHeight;
  $('#cForm').onsubmit = async e => { e.preventDefault(); const t = ci.value.trim(); if (!t) return; ci.value = '';
    if (await w(() => q(sb.from('story_comments').insert({story_id:s.id, body:t})))) load('story_comments'); }; }
function likeBar(s){ const l = S.likesBy[s.id] || [], mine = l.includes(S.meId);
  const who = l.map(id => id === S.meId ? 'You' : first(id)); const txt = !l.length ? 'Be the first to like this' : who.length <= 2 ? who.join(' and ') + ' liked this' : who.slice(0, 2).join(', ') + ' and ' + (who.length - 2) + ' more liked this';
  return `<div class="likes"><button class="heart ${mine ? 'on' : ''}" data-like="${esc(s.id)}" aria-label="${mine ? 'Unlike' : 'Like'}" aria-pressed="${mine}"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg></button><span class="small">${esc(txt)}</span></div>`; }
function closeView(){ S.view = null; $('#view').classList.remove('on'); $('#view').innerHTML = ''; schedule(); }
function stepView(d){ if (!S.view) return; const n = S.view.i + d; if (n < 0) return; if (n >= S.view.list.length) { closeView(); return; } S.view.i = n; markSeen(); viewer(); }
async function removeStory(s){ try { await sb.storage.from('snaps').remove([s.path]); await q(sb.from('stories').delete().eq('id', s.id)); } catch (e) { console.warn(e); } load('stories'); }

/* ---------- sheets ---------- */
function sheet(h, mount){ const sh = $('#ov .sheet'), wasOn = $('#ov').classList.contains('on'), keep = wasOn ? sh.scrollTop : 0; $('#sheetBody').innerHTML = h; $('#ov').classList.add('on'); sh.scrollTop = keep; mount && mount($('#sheetBody')); if (!wasOn) setTimeout(() => { const f = $('#sheetX'); f && f.focus({preventScroll:true}); }, 50); }
function closeSheet(){ $('#ov').classList.remove('on'); $('#sheetBody').innerHTML = ''; S.openList = null; }
function eventForm(){ sheet(`<h3>New event</h3><form class="form" id="fEv"><label>What<input name="title" required maxlength="120" placeholder="Swimming lessons"></label><label>Day<input type="date" name="day" value="${S.sel}" required></label>
  <label class="row"><input type="checkbox" name="all"> All day</label><div class="two"><label>Starts<input type="time" name="st" value="17:00"></label><label>Ends<input type="time" name="en" value="18:00"></label></div>
  <label>Note<input name="note" maxlength="200" placeholder="Optional"></label>
  ${others().length ? `<div class="form"><span style="font-size:14px;font-weight:700">Invite</span><div class="chips">${others().map(id => `<button type="button" class="chip" data-inv="${esc(id)}">${esc(nm(id))}</button>`).join('')}</div></div>` : ''}
  <button class="btn">Add to family calendar</button></form>`, b => {
  $('#fEv', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), all = !!f.get('all'), day = f.get('day');
    const d = {title:String(f.get('title')).trim(), day, start_at:day + 'T' + (all ? '00:00' : (f.get('st') || '00:00')), end_at:all || !f.get('en') ? null : day + 'T' + f.get('en'), all_day:all, note:String(f.get('note') || '').trim() || null};
    const inv = [...b.querySelectorAll('[data-inv].on')].map(x => x.dataset.inv);
    const ok = await w(async () => { const ev = await q(sb.from('events').insert(d).select('id').single());
      if (inv.length) await q(sb.from('event_invites').insert(inv.map(u => ({event_id:ev.id, user_id:u})))); }, inv.length ? 'Added and invites sent' : 'Added to the calendar');
    if (ok) { S.sel = day; S.month = day.slice(0, 7); closeSheet(); load('events'); load('event_invites'); } }; }); }
const others = () => Object.keys(S.ps).filter(id => id !== S.meId && S.ps[id].name);
const invitesFor = eid => S.invites.filter(x => x.event_id === eid);
const myPending = () => S.invites.filter(x => x.user_id === S.meId && x.status === 'pending').map(x => S.events.find(e => e.id === x.event_id)).filter(e => e && e.day >= tkey());
const ST = {going:'Going', no:'Can’t make it', pending:'Invited'};
function remForm(){ const n = new Date(Date.now() + 3600e3); sheet(`<h3>New reminder</h3><form class="form" id="fRe"><label>Remind us to<input name="text" required maxlength="140" placeholder="Pack gym bag"></label>
  <div class="two"><label>Day<input type="date" name="day" value="${S.tab === 'plan' ? S.sel : tkey()}"></label><label>Time<input type="time" name="t" value="${pad(n.getHours())}:00"></label></div><button class="btn">Save reminder</button>
  <p class="mute small" style="margin:0">Hjem pops it up when it’s due while the app is open.</p></form>`, b => {
  $('#fRe', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), day = f.get('day') || tkey();
    if (await w(() => q(sb.from('reminders').insert({text:String(f.get('text')).trim(), day, due:day + 'T' + (f.get('t') || '09:00')})), 'Reminder saved')) { closeSheet(); load('reminders'); } }; }); }
function evDetail(id){ const e = S.events.find(x => x.id === id); if (!e) return;
  sheet(`<h3>${esc(e.title)}</h3><p class="ttl" style="margin:0 0 6px">${esc(fmtD(e.day, {weekday:'long', day:'numeric', month:'long'}))} · ${esc(e.allDay ? 'All day' : hm(e.start) + (e.end ? '–' + hm(e.end) : ''))}</p>
  ${e.note ? `<p class="mute">${esc(e.note)}</p>` : ''}<p class="mute small">${e.source === 'ios' ? 'Synced from the iPhone calendar' : 'Added by ' + esc(e.by === S.meId ? 'you' : first(e.by))}</p>
  ${(() => { const iv = invitesFor(e.id), mine = iv.find(x => x.user_id === S.meId); const uninv = others().filter(id => !iv.some(x => x.user_id === id) && id !== e.by);
    return (iv.length ? `<h2 style="margin:16px 0 8px">Invited</h2><div class="list">${iv.map(x => `<div class="item glass">${avi(x.user_id, 30)}<span class="grow">${esc(x.user_id === S.meId ? 'You' : nm(x.user_id))}</span><span class="tag st-${esc(x.status)}">${esc(ST[x.status] || x.status)}</span></div>`).join('')}</div>` : '')
    + (mine ? `<div class="acts"><button class="btn ${mine.status === 'going' ? '' : 'ghost'}" data-rsvp="${esc(e.id)}|going">Going</button><button class="btn ${mine.status === 'no' ? '' : 'ghost'}" data-rsvp="${esc(e.id)}|no">Can’t make it</button></div>` : '')
    + (uninv.length ? `<div class="chips" style="margin-top:12px">${uninv.map(id => `<button class="chip" data-invite="${esc(e.id)}|${esc(id)}">+ Invite ${esc(first(id))}</button>`).join('')}</div>` : ''); })()}
  <div class="acts"><button class="btn ghost" data-delev="${esc(e.id)}">Delete event</button></div>`); }
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isiOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function pushState(){
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isiOS() && !standalone() ? 'homescreen' : 'unsupported';
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    if (sub) return 'on'; return Notification.permission === 'denied' ? 'denied' : 'off'; } catch (e) { return 'off'; } }
function b64u(s){ const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
async function pushOn(){
  const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Notifications weren’t allowed'); return; }
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64u(C.vapidPublicKey)});
  const j = sub.toJSON();
  if (await w(() => q(sb.from('push_subscriptions').upsert({endpoint:j.endpoint, p256dh:j.keys.p256dh, auth:j.keys.auth, user_id:S.meId}, {onConflict:'endpoint'})), 'Notifications are on')) settings('notif'); }
async function pushOff(){ try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
  if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); } toast('Notifications are off'); } catch (e) { toast('Couldn’t turn them off'); } settings('notif'); }
function newToken(){ const a = crypto.getRandomValues(new Uint8Array(18)); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function inviteLink(){
  const token = newToken();
  if (!await w(() => q(sb.from('family_invites').insert({token})))) return;
  const url = location.origin + location.pathname + '?join=' + token;
  const text = 'Join our family on Hjem — our calendar, chat, snaps and dinner plans. This link works once and expires in 7 days:';
  try { if (navigator.share) { await navigator.share({title:'Join us on Hjem', text, url}); toast('Invite ready'); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast('Invite link copied — paste it in a message'); }
  catch (e) { sheet(`<h3>Invite link</h3><p class="mute">Copy this link and send it:</p><input class="field" readonly value="${esc(url)}" onfocus="this.select()">`); } }
async function settings(focus){ const me = S.ps[S.meId] || {}; const mode = store.get('hjem.mode', 'auto'), acc = store.get('hjem.accent', 'teal'); const ps = await pushState();
  const pushUI = {on:`<p class="mute small">On for this phone. You’ll hear about new messages, snaps, comments, likes, invitations and reminders.</p><button class="btn ghost" id="pOff">Turn off on this phone</button>`,
    off:`<p class="mute small">Get a notification for new messages, snaps, comments, likes, invitations and reminders.</p><button class="btn" id="pOn">Turn on notifications</button>`,
    denied:`<p class="mute small">Notifications are blocked for Hjem. Allow them in iPhone Settings → Notifications → Hjem, then come back here.</p>`,
    homescreen:`<p class="mute small">On iPhone, notifications work once Hjem is on your home screen: in Safari tap Share → Add to Home Screen, then open Hjem from the icon and turn them on here.</p>`,
    unsupported:`<p class="mute small">This browser can’t show notifications from Hjem.</p>`}[ps];
  sheet(`<h3>You & your family</h3><form class="form" id="fMe"><label>Your name<input name="n" required maxlength="40" value="${esc(me.name || '')}"></label><button class="btn ghost">Save name</button></form>
  <h2 class="sh">Look</h2><div class="seg" role="radiogroup" aria-label="Light or dark">${[['auto', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-mode="${k}" role="radio" aria-checked="${mode === k}">${l}</button>`).join('')}</div>
  <div class="sw" role="radiogroup" aria-label="Colour">${Object.entries(ACCENTS).map(([k, [l, c]]) => `<button class="${acc === k ? 'on' : ''}" data-accent="${k}" role="radio" aria-checked="${acc === k}"><i style="background:${c}"></i><span>${l}</span></button>`).join('')}</div>
  <h2 class="sh" id="notif">Notifications</h2>${pushUI}
  <h2 class="sh">Family</h2><div class="list">${S.family.map(em => `<div class="item glass"><span class="grow">${esc(em)}</span>${em.toLowerCase() === S.email.toLowerCase() ? '<span class="tag">You</span>' : `<button class="x" data-delfam="${esc(em)}" aria-label="Remove">&#x2715;</button>`}</div>`).join('')}</div>
  <button class="btn" id="invB" style="width:100%;margin-top:12px">Invite family member</button>
  <p class="mute small">Sends a personal link by Messages, WhatsApp or AirDrop. It works once and expires after 7 days.</p>
  <details class="more"><summary>Or add someone by email</summary><form class="form" id="fFam" style="margin-top:10px"><input type="email" name="e" required placeholder="name@example.com" aria-label="Email"><button class="btn ghost">Add to family</button></form></details>
  <form class="form" id="fPw" style="margin-top:18px"><label>New password<input type="password" name="p" minlength="8" required autocomplete="new-password"></label><button class="btn ghost">Change password</button></form>
  <div class="acts"><button class="btn ghost" id="out">Sign out</button></div>`, b => {
  b.querySelectorAll('[data-mode]').forEach(x => x.onclick = () => { store.set('hjem.mode', x.dataset.mode); applyLook(); settings(); });
  b.querySelectorAll('[data-accent]').forEach(x => x.onclick = () => { store.set('hjem.accent', x.dataset.accent); applyLook(); settings(); });
  $('#pOn', b) && ($('#pOn', b).onclick = pushOn); $('#pOff', b) && ($('#pOff', b).onclick = pushOff);
  $('#invB', b).onclick = inviteLink;
  $('#fMe', b).onsubmit = async e => { e.preventDefault(); const n = new FormData(e.target).get('n').trim(); if (await w(() => q(sb.from('profiles').update({name:n}).eq('id', S.meId)), 'Name saved')) load('profiles'); };
  $('#fFam', b).onsubmit = async e => { e.preventDefault(); const em = new FormData(e.target).get('e').trim().toLowerCase();
    if (await w(() => q(sb.from('family').insert({email:em})), 'Added — they can create an account now')) { await load('family'); settings(); } };
  $('#fPw', b).onsubmit = async e => { e.preventDefault(); const p = new FormData(e.target).get('p'); if (await w(() => q(sb.auth.updateUser({password:p})), 'Password changed')) e.target.reset(); };
  $('#out', b).onclick = () => sb.auth.signOut().then(() => location.reload());
  if (focus) { const t = $('#' + focus, b); if (t) t.scrollIntoView({block:'start'}); } }); }
async function shrink(file){ try { const bmp = await createImageBitmap(file, {imageOrientation:'from-image'}); const sc = Math.min(1, 1440 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', .85)); } catch (e) { return file; } }
async function snapPicked(file){ const blob = await shrink(file); const url = URL.createObjectURL(blob);
  sheet(`<h3>Share for 8 hours</h3><div class="form"><img class="prev" src="${url}" alt=""><input id="capIn" maxlength="140" placeholder="Add a caption"><button class="btn" id="shareB">Share with the family</button><p class="mute small" style="margin:0">It’s deleted 8 hours after posting.</p></div>`, b => {
  $('#shareB', b).onclick = async ev => { ev.target.disabled = true; ev.target.textContent = 'Sharing…';
    try { const path = `${S.meId}/${crypto.randomUUID()}.jpg`;
      await q(sb.storage.from('snaps').upload(path, blob, {contentType:blob.type || 'image/jpeg', upsert:false}));
      await q(sb.from('stories').insert({path, caption:$('#capIn').value.trim() || null}));
      URL.revokeObjectURL(url); closeSheet(); toast('Shared — gone in 8 hours'); load('stories'); }
    catch (e) { ev.target.disabled = false; ev.target.textContent = 'Try again'; toast('Couldn’t share the photo — ' + (e.message || '')); } }; }); }

/* ---------- dinner ideas (edge function) ---------- */
async function getIdeas(){ if (S.busy) return; S.busy = true; schedule();
  try { const {data, error} = await sb.functions.invoke('dinner', {body:{prefs:[...S.prefs], have:$('#have').value.trim().slice(0, 160), recent:S.meals.slice(0, 10).map(m => m.title)}});
    if (error) throw error; const arr = (data && data.ideas) || [];
    S.ideas = arr.slice(0, 4).map(x => ({title:String(x.title || 'Dinner'), minutes:Number(x.minutes) || 30, why:String(x.why || ''), ingredients:(x.ingredients || []).map(String), steps:(x.steps || []).map(String)}));
    S.openIdea = -1; if (!S.ideas.length) toast('No ideas came back, try again'); }
  catch (e) { toast('Dinner ideas aren’t available right now'); console.warn(e); }
  S.busy = false; schedule(); }

/* ---------- navigation & events ---------- */
function go(t){ t = String(t || '');
  let openId = null; if (t.startsWith('shop-')) { openId = t.slice(5); t = 'shop'; }
  if (['dinner', 'shop', 'lunch'].includes(t)) { S.sub = t; t = 'food'; }
  if (!['today', 'plan', 'chat', 'food'].includes(t)) t = 'today'; S.tab = t;
  if (openId) setTimeout(() => listSheet(openId), 0);
  document.querySelectorAll('section.tab').forEach(s => s.classList.toggle('on', s.id === 't-' + t));
  document.querySelectorAll('nav.bar [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === t)); $('#composer').hidden = t !== 'chat';
  const h = t === 'food' ? S.sub : t; if (location.hash !== '#' + h) history.replaceState(null, '', '#' + h); scrollTo(0, t === 'chat' ? document.body.scrollHeight : 0); if (t === 'chat') markRead(); schedule(); }
window.addEventListener('hashchange', () => started && go(location.hash.slice(1)));

document.addEventListener('click', async e => { const t = e.target.closest('button,[data-day]'); if (!t || !started) return; const D = t.dataset;
  if (D.go) return go(D.go);
  if (D.day) { S.sel = D.day; return schedule(); }
  if (D.story) return openStories(D.story);
  if (D.ev) return evDetail(D.ev);
  if (D.rem) { const r = S.rem.find(x => x.id === D.rem); if (r && await w(() => q(sb.from('reminders').update({done:!r.done}).eq('id', r.id)))) load('reminders'); return; }
  if (D.delrem) { if (await w(() => q(sb.from('reminders').delete().eq('id', D.delrem)), 'Reminder deleted')) load('reminders'); return; }
  if (D.delev) { if (await w(() => q(sb.from('events').delete().eq('id', D.delev)), 'Event deleted')) { closeSheet(); load('events'); } return; }
  if (D.delmeal) { if (await w(() => q(sb.from('meals').delete().eq('id', D.delmeal)))) load('meals'); return; }
  if (D.delfam) { if (await w(() => q(sb.from('family').delete().eq('email', D.delfam)), 'Removed')) { await load('family'); settings(); } return; }
  if (D.pref) { S.prefs.has(D.pref) ? S.prefs.delete(D.pref) : S.prefs.add(D.pref); return schedule(); }
  if (D.idea !== undefined) { S.openIdea = S.openIdea === +D.idea ? -1 : +D.idea; return schedule(); }
  if (D.plan !== undefined) { await planMeal(S.ideas[+D.plan], $('#ds' + D.plan).value); return; }
  if (D.send !== undefined) { await sendRecipe(S.ideas[+D.send]); return; }
  if (D.sub) return go(D.sub);
  if (D.meal) return mealSheet(D.meal);
  if (D.list) return listSheet(D.list);
  if (D.tolist !== undefined) { const d = S.ideas[+D.tolist]; return toListSheet(d.ingredients || [], d.title); }
  if (D.ltolist !== undefined) { const d = S.lunchShown[+D.ltolist]; return toListSheet(d.ingredients || [], 'Matpakke: ' + d.title); }
  if (D.lunch !== undefined) { S.openLunch = S.openLunch === +D.lunch ? -1 : +D.lunch; return schedule(); }
  if (D.lpref) { S.lprefs.has(D.lpref) ? S.lprefs.delete(D.lpref) : S.lprefs.add(D.lpref); return schedule(); }
  if (D.item) { const i = S.items.find(x => x.id === D.item); if (!i) return; i.done = !i.done; i.doneBy = i.done ? S.meId : null; schedule();
    if (!await w(() => q(sb.from('shopping_items').update({done:i.done, done_by:i.doneBy}).eq('id', i.id)))) load('shopping_items'); return; }
  if (D.delitem) { S.items = S.items.filter(x => x.id !== D.delitem); schedule(); await w(() => q(sb.from('shopping_items').delete().eq('id', D.delitem))); load('shopping_items'); return; }
  if (D.dellist) { if (!confirm('Delete this shopping list for everyone?')) return; if (await w(() => q(sb.from('shopping_lists').delete().eq('id', D.dellist)), 'List deleted')) { closeSheet(); load('shopping_lists'); load('shopping_items'); } return; }
  if (D.share !== undefined) { await shareOut(S.ideas[+D.share]); return; }
  if (D.rmsg !== undefined) { const m = S.msgs[+D.rmsg]; if (m && m.recipe) recipeSheet(m.recipe); return; }
  if (D.like) { const mine = (S.likesBy[D.like] || []).includes(S.meId);
    if (await w(() => q(mine ? sb.from('story_likes').delete().eq('story_id', D.like).eq('user_id', S.meId) : sb.from('story_likes').insert({story_id:D.like})))) load('story_likes'); return; }
  if (D.rsvp) { const [eid, st] = D.rsvp.split('|'); if (await w(() => q(sb.from('event_invites').update({status:st}).eq('event_id', eid).eq('user_id', S.meId)), st === 'going' ? 'See you there' : 'Got it')) { await load('event_invites'); if ($('#ov').classList.contains('on')) evDetail(eid); } return; }
  if (D.inv) { t.classList.toggle('on'); return; }
  if (D.invite) { const [eid, uid] = D.invite.split('|'); if (await w(() => q(sb.from('event_invites').insert({event_id:eid, user_id:uid})), 'Invite sent')) { await load('event_invites'); evDetail(eid); } return; }
  switch (D.act) {
    case 'snap': $('#pick').value = ''; $('#pick').click(); break;
    case 'settings': settings(); break;
    case 'newEv': eventForm(); break; case 'newRem': remForm(); break;
    case 'prevM': case 'nextM': { const [y, m] = S.month.split('-').map(Number); const d = new Date(y, m - 1 + (D.act === 'nextM' ? 1 : -1), 1); S.month = d.getFullYear() + '-' + pad(d.getMonth() + 1); schedule(); break; }
    case 'ideas': getIdeas(); break;
    case 'ideasFor': closeSheet(); S.sub = 'dinner'; schedule(); setTimeout(() => $('#ideaBtn').scrollIntoView({block:'center', behavior:'smooth'}), 60); break;
    case 'fillWeek': fillWeek(); break; case 'weekList': weekList(); break;
    case 'newList': newListSheet(); break;
    case 'prices': if (S.openList) comparePrices(S.openList); break;
    case 'clearDone': { const ids = itemsOf(S.openList).filter(i => i.done).map(i => i.id); if (ids.length && await w(() => q(sb.from('shopping_items').delete().in('id', ids)), 'Cleared')) load('shopping_items'); break; }
    case 'shareList': { const text = listText(S.openList); try { if (navigator.share) { await navigator.share({text}); break; } } catch (e) { if (e && e.name === 'AbortError') break; }
      try { await navigator.clipboard.writeText(text); toast('List copied'); } catch (e) { toast('Couldn’t share from here'); } break; }
    case 'lunchAI': lunchAI(); break;
    case 'lunchMore': S.lunchAI = []; S.lunchIdx = (S.lunchIdx + 4) % LUNCHES.length; S.openLunch = -1; schedule(); break;
    case 'lunchBasic': S.lunchAI = []; S.openLunch = -1; schedule(); break;
    case 'closeView': closeView(); break; case 'prevS': stepView(-1); break; case 'nextS': stepView(1); break;
    case 'delStory': { const s = curStory(); if (s) { closeView(); await removeStory(s); toast('Photo deleted'); } break; } } });
$('#ov').addEventListener('click', e => { if (e.target.id === 'ov') closeSheet(); });
$('#sheetX').addEventListener('click', () => closeSheet()); $('#grabBtn').addEventListener('click', () => closeSheet());
function dragClose(el, onClose, canStart){ let y0 = null, x0 = 0, dy = 0, t0 = 0, locked = false;
  el.addEventListener('touchstart', e => { if (!canStart(e)) { y0 = null; return; } y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = Date.now(); locked = false; }, {passive:true});
  el.addEventListener('touchmove', e => { if (y0 === null) return; const y = e.touches[0].clientY - y0, x = e.touches[0].clientX - x0;
    if (!locked) { if (Math.abs(y) < 8 && Math.abs(x) < 8) return; if (y <= 0 || Math.abs(x) > Math.abs(y)) { y0 = null; return; } locked = true; el.style.transition = 'none'; }
    dy = Math.max(0, y); el.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }, {passive:false});
  const end = () => { if (y0 === null || !locked) { y0 = null; return; } y0 = null; el.style.transition = 'transform .22s ease';
    if (dy > 110 || dy / Math.max(1, Date.now() - t0) > .6) { el.style.transform = 'translateY(100%)'; setTimeout(() => { el.style.transition = ''; el.style.transform = ''; onClose(); }, 200); }
    else { el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 230); } };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end); }
dragClose($('#ov .sheet'), closeSheet, e => e.target.closest('.sheethd') || $('#ov .sheet').scrollTop <= 0);
dragClose($('#view'), () => closeView(), e => !e.target.closest('.vbot form, .cms'));
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); if (S.view) closeView(); } if (S.view && e.key === 'ArrowRight') stepView(1); if (S.view && e.key === 'ArrowLeft') stepView(-1); });
$('#pick').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) snapPicked(f); });
$('#composer').addEventListener('submit', async e => { e.preventDefault(); const i = $('#msgIn'), t = i.value.trim(); if (!t) return; i.value = '';
  if (await w(() => q(sb.from('messages').insert({body:t})))) load('messages'); else i.value = t; });

function tick(){ const n = new Date(), k = dkey(n) + 'T' + pad(n.getHours()) + ':' + pad(n.getMinutes());
  for (const s of S.stories) if (s.expiresAt <= Date.now() && s.by === S.meId && !tick.gone?.has(s.id)) { (tick.gone ||= new Set()).add(s.id); removeStory(s); }
  for (const r of S.rem) { if (r.done || !r.due || rung.has(r.id)) continue; if (r.due <= k && r.day === dkey(n)) { rung.add(r.id); store.set('hjem.rung', [...rung].slice(-300)); toast('Reminder: ' + r.text); } }
  if (S.view) viewer(); schedule(); }

/* ---------- boot ---------- */
(async () => { const {data:{session}} = await sb.auth.getSession(); if (!session) return gate('email', 'signin'); enter(session); })();
})();
