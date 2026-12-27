/* Hjem: Trips add-on (family trip planner). Loads after app.js and uses the app's own sign-in. */
(() => {
const C = window.HJEM_CONFIG || {};
if (!C.supabaseUrl || !window.supabase) return;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const dkey = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const tkey = () => dkey(new Date());
const addDays = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return dkey(d); };
const fmtD = (k, o) => new Date(k + 'T12:00').toLocaleDateString('en-GB', o || {weekday:'short', day:'numeric', month:'short'});
const store = {get(k, d){try{return JSON.parse(localStorage.getItem(k)) ?? d}catch(e){return d}}, set(k, v){try{localStorage.setItem(k, JSON.stringify(v))}catch(e){}}};
const SBKEY = 'sb-' + new URL(C.supabaseUrl).hostname.split('.')[0] + '-auth-token';
const session = () => store.get(SBKEY, null);
// Borrow the app's session (the app keeps it fresh), so two clients never compete to refresh it
const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {accessToken: async () => (session() || {}).access_token || null});
const q = async p => { const {data, error} = await p; if (error) throw error; return data; };
function toast(t){ const el = $('#toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2800); }
async function w(fn, ok){ try { await fn(); if (ok) toast(ok); return true; } catch (e) { console.warn(e); toast('Couldn’t save — ' + ((e && e.message) || 'try again')); return false; } }
const S = {trips:[], stops:[], titems:[], psub:store.get('hjem.psub', 'cal'), tripId:store.get('hjem.trip', null), tsheet:null, tsug:null};
let started = false;
function sheet(h, mount){ const ov = $('#ov'), sh = $('#ov .sheet'), wasOn = ov.classList.contains('on'), keep = wasOn ? sh.scrollTop : 0;
  $('#sheetBody').innerHTML = '<span data-tripsheet hidden></span>' + h; ov.classList.add('on'); sh.scrollTop = keep; mount && mount($('#sheetBody'));
  if (!wasOn) setTimeout(() => { const f = $('#sheetX'); f && f.focus({preventScroll:true}); }, 50); }
function closeSheet(){ $('#ov').classList.remove('on'); $('#sheetBody').innerHTML = ''; S.tsheet = null; }
const mySheetOpen = () => $('#ov').classList.contains('on') && !!$('#sheetBody [data-tripsheet]');
const T = {
  trips: async () => { S.trips = await q(sb.from('trips').select('*').order('start_date', {ascending:true, nullsFirst:false}).limit(50)); },
  trip_stops: async () => { S.stops = await q(sb.from('trip_stops').select('*').order('position').limit(500)); },
  trip_items: async () => { S.titems = await q(sb.from('trip_items').select('*').order('created_at').limit(2000)); }
};
let rq = 0;
function schedule(){ if (rq) return; rq = requestAnimationFrame(() => { rq = 0; if (started) tripsView(); }); }
async function load(t){ try { await T[t](); } catch (e) { console.warn(t, e); } schedule(); }
async function loadAll(){ await Promise.all(Object.keys(T).map(t => T[t]().catch(e => console.warn(t, e)))); schedule(); }
function openPlan(sub){ S.psub = sub; store.set('hjem.psub', sub); const nb = $('nav.bar [data-go=plan]'); if (nb && !nb.classList.contains('on')) nb.click(); schedule(); }
const MODES = {train:'Train', local:'Local train', bus:'Bus', flight:'Flight', car:'Car', ferry:'Ferry'};
const MICO = {
  train:'<path d="M7 3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM4 10h16M8 21l2-4M16 21l-2-4"/><circle cx="8.5" cy="13.5" r="1"/><circle cx="15.5" cy="13.5" r="1"/>',
  local:'<path d="M7 3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM4 10h16M8 21l2-4M16 21l-2-4"/><circle cx="8.5" cy="13.5" r="1"/><circle cx="15.5" cy="13.5" r="1"/>',
  bus:'<path d="M6 3h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 11h16M7 18v3M17 18v3"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/>',
  flight:'<path d="M10.5 21l1.5-5 6 2 2-2-6-4V6.5a1.5 1.5 0 0 0-3 0V12l-6 4 2 2 6-2"/>',
  car:'<path d="M5 16V11l2-5h10l2 5v5M3 16h18M7 16v3M17 16v3"/><circle cx="7.5" cy="13" r="1"/><circle cx="16.5" cy="13" r="1"/>',
  ferry:'<path d="M3 17c2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0M5 14l1-5h12l1 5M9 9V5h6v4"/>'};
const micon = m => `<svg class="mi" viewBox="0 0 24 24" aria-hidden="true">${MICO[m] || MICO.train}</svg>`;
const durTxt = m => m === null || m === undefined || m === '' ? '' : (m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm');
const tripOf = () => S.trips.find(t => t.id === S.tripId) || S.trips[0] || null;
const stopsOf = id => S.stops.filter(s => s.trip_id === id).sort((a, b) => a.position - b.position || String(a.created_at).localeCompare(String(b.created_at)));
const itemsAt = (sid, kind) => S.titems.filter(i => i.stop_id === sid && (!kind || i.kind === kind));
function stopDates(trip){ let d = trip.start_date || null; return stopsOf(trip.id).map((s, i, arr) => { const arrive = d, leave = d ? addDays(d, s.nights) : null; d = leave; return {s, i, arrive, leave, prev:arr[i - 1] || null}; }); }
function tripEnd(trip){ const sd = stopDates(trip); return sd.length ? sd[sd.length - 1].leave : trip.start_date; }
function passUsed(trip){ const days = new Set(); stopDates(trip).forEach(x => { if (x.s.leg_pass_day && x.arrive) days.add(x.arrive); else if (x.s.leg_pass_day) days.add('?' + x.s.id); }); return days.size; }
function legFlags(x, trip){ const s = x.s, f = [];
  if (s.leg_minutes !== null && s.leg_minutes !== undefined) { if (s.leg_minutes > trip.max_ride_min) f.push(['bad', 'Over your ' + durTxt(trip.max_ride_min) + ' limit']); else if (s.leg_minutes >= 180) f.push(['warn', 'Long ride: plan snacks and a walk']); }
  if ((s.leg_changes || 0) >= 2) f.push(['warn', s.leg_changes + ' changes with kids and bags']);
  if (s.leg_reservation && !s.leg_booked) f.push(['warn', 'Seat reservation needed']);
  if (x.prev && s.leg_from && s.leg_from !== x.prev.place && s.leg_mode) f.push(['warn', 'Route changed: check this ride']);
  return f; }
const rangeTxt = (a, b) => !a ? 'Dates not set' : fmtD(a, {weekday:'short', day:'numeric', month:'short'}) + (b && b !== a ? ' – ' + fmtD(b, {weekday:'short', day:'numeric', month:'short'}) : '');
const daysTo = k => Math.round((new Date(k + 'T12:00') - new Date(tkey() + 'T12:00')) / 864e5);

function tripsView(){
  const segOn = S.psub === 'trips';
  document.querySelectorAll('.plan-seg [data-psub]').forEach(b => { const on = b.dataset.psub === S.psub; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('#t-plan > .sub').forEach(s => s.classList.toggle('on', s.id === (segOn ? 's-trips' : 's-cal')));
  // Today: next trip card
  const up = S.trips.filter(t => t.start_date && (tripEnd(t) || t.start_date) >= tkey()).sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const nt = $('#tripNext'); if (nt) { nt.hidden = !up; if (up) { const n = daysTo(up.start_date), st = stopsOf(up.id);
    nt.innerHTML = `<h2>Next trip <button class="lk" data-psub="trips">Plan</button></h2><button class="item glass" data-psub="trips" data-tripsel="${esc(up.id)}">${micon('train')}<span class="grow"><span class="ttl">${esc(up.title)}</span><br><span class="mute small">${esc(n > 0 ? n + (n === 1 ? ' day to go' : ' days to go') : 'Happening now')} · ${esc(st.map(s => s.place).join(' → ') || 'No stops yet')}</span></span></button>`; } }
  const box = $('#tripsBox'); if (!box) return;
  const trip = tripOf();
  if (!trip) { box.innerHTML = `<div class="empty glass"><p style="margin:0 0 12px">Plan a family trip together: stops, train times, where to stay and what to do.</p><button class="btn" data-tp="newTrip">Start a trip</button></div>`; return; }
  if (S.tripId !== trip.id) { S.tripId = trip.id; store.set('hjem.trip', trip.id); }
  const sd = stopDates(trip), used = passUsed(trip), pct = trip.pass_days ? Math.min(100, Math.round(used / trip.pass_days * 100)) : 0, over = used > trip.pass_days;
  const chips = S.trips.length > 1 ? `<div class="chips" style="margin-bottom:12px">${S.trips.map(t => `<button class="chip ${t.id === trip.id ? 'on' : ''}" data-tripsel="${esc(t.id)}">${esc(t.title)}</button>`).join('')}<button class="chip" data-tp="newTrip">+ New</button></div>` : '';
  let h = chips + `<div class="card glass trip-hd"><div class="row2" style="align-items:flex-start"><div class="grow"><h2 style="margin:0 0 4px">${esc(trip.title)}</h2>
    <div class="mute small">${esc(rangeTxt(trip.start_date, tripEnd(trip)))}${trip.start_date && daysTo(trip.start_date) > 0 ? ' · ' + daysTo(trip.start_date) + ' days to go' : ''}</div></div>
    <button class="btn ghost sm" data-tp="editTrip">Edit</button></div>
    ${trip.pass_days ? `<div class="pass"><div class="row2"><span class="small"><b>Interrail travel days</b></span><span class="small ${over ? 'bad' : ''}" style="margin-left:auto"><b>${used} of ${trip.pass_days} used</b></span></div>
    <div class="meter" role="img" aria-label="${used} of ${trip.pass_days} travel days used"><i style="width:${pct}%" class="${over ? 'over' : ''}"></i></div>
    ${over ? '<p class="small bad" style="margin:6px 0 0">More travel days planned than your pass has. Pay for a short hop instead, or drop one.</p>' : ''}</div>` : ''}
    <p class="mute small" style="margin:10px 0 0">Longest ride you want: ${esc(durTxt(trip.max_ride_min))}${trip.kids ? ' · Travelling with ' + esc(trip.kids) : ''}</p></div>`;
  h += '<ol class="tl">' + sd.map(x => { const s = x.s, it = itemsAt(s.id), hot = it.filter(i => i.kind === 'hotel'), booked = hot.find(i => i.status === 'booked'), todo = it.filter(i => i.kind !== 'hotel');
    const from = x.prev ? x.prev.place : (s.leg_from || 'Home'), flags = legFlags(x, trip);
    const legLine = s.leg_mode ? [s.leg_depart && s.leg_arrive ? s.leg_depart + '–' + s.leg_arrive : '', durTxt(s.leg_minutes), s.leg_changes === 0 ? 'direct' : s.leg_changes ? s.leg_changes + (s.leg_changes === 1 ? ' change' : ' changes') : '', s.leg_operator].filter(Boolean).join(' · ') : (x.prev ? 'Tap to find trains' : 'How you get there');
    return `<li><button class="leg" data-tp="leg" data-id="${esc(s.id)}" aria-label="Travel from ${esc(from)} to ${esc(s.place)}">${micon(s.leg_mode || (x.prev ? 'train' : 'flight'))}<span class="grow"><span class="small"><b>${esc(from)} → ${esc(s.place)}</b>${x.arrive ? ' · ' + esc(fmtD(x.arrive, {weekday:'short', day:'numeric', month:'short'})) : ''}</span><br>
      <span class="small ${s.leg_mode ? '' : 'lk'}">${esc(legLine)}</span>
      ${(s.leg_pass_day || s.leg_booked || flags.length) ? `<span class="tags">${s.leg_pass_day ? '<span class="tag">Pass day</span>' : ''}${s.leg_booked ? '<span class="tag st-going">Booked</span>' : ''}${flags.map(([k, t]) => `<span class="tag flag ${k}">${esc(t)}</span>`).join('')}</span>` : ''}</span></button></li>
      <li><button class="item glass stopc" data-tp="stop" data-id="${esc(s.id)}"><span class="num" aria-hidden="true">${x.i + 1}</span><span class="grow"><span class="ttl">${esc(s.place)}</span>${s.country ? ` <span class="mute small">${esc(s.country)}</span>` : ''}<br>
      <span class="mute small">${esc(rangeTxt(x.arrive, x.leave))} · ${s.nights} ${s.nights === 1 ? 'night' : 'nights'}</span><br>
      <span class="small">${booked ? 'Staying at ' + esc(booked.title) : hot.length ? hot.length + (hot.length === 1 ? ' place to stay saved' : ' places to stay saved') : '<span class="lk">Find a family-friendly place to stay</span>'}${todo.length ? ' · ' + todo.length + (todo.length === 1 ? ' idea' : ' ideas') : ''}</span></span></button></li>`; }).join('') + '</ol>';
  h += `<div class="acts"><button class="btn" data-tp="addStop">+ Add a stop</button>${sd.some(x => x.s.leg_mode && x.arrive) ? '<button class="btn ghost" data-tp="toCal">Add travel days to calendar</button>' : ''}</div>
    <p class="mute small">Train times from <a href="https://transitous.org/sources/" target="_blank" rel="noopener">Transitous</a> and the web; check with the operator before you book.</p>`;
  box.innerHTML = h; }

function tripForm(id){ const t = id ? S.trips.find(x => x.id === id) : null; const mr = t ? t.max_ride_min : 270;
  sheet(`<h3>${t ? 'Edit trip' : 'New trip'}</h3><form class="form" id="fTrip"><label>Name<input name="title" required maxlength="80" value="${esc(t ? t.title : 'Interrail ' + (new Date().getFullYear() + 1))}"></label>
  <div class="two"><label>First day<input type="date" name="start" value="${esc(t && t.start_date || '')}"></label><label>Pass travel days<input type="number" name="pass" min="0" max="60" value="${esc(t ? t.pass_days : 4)}"></label></div>
  <label>Longest ride for the kids<select name="max">${[150, 180, 210, 240, 270, 300, 360].map(m => `<option value="${m}" ${m === mr ? 'selected' : ''}>${durTxt(m)}</option>`).join('')}</select></label>
  <label>Travelling with<input name="kids" maxlength="80" placeholder="e.g. a 1-year-old and a 4-year-old" value="${esc(t && t.kids || 'a 1-year-old and a 4-year-old')}"></label>
  <button class="btn">${t ? 'Save' : 'Create trip'}</button>${t ? '<button type="button" class="btn ghost" data-tp="delTrip">Delete trip</button>' : ''}</form>`, b => {
  $('#fTrip', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
    const d = {title:String(f.get('title')).trim(), start_date:f.get('start') || null, pass_days:Number(f.get('pass')) || 0, max_ride_min:Number(f.get('max')) || 270, kids:String(f.get('kids') || '').trim() || null};
    if (t) { if (await w(() => q(sb.from('trips').update(d).eq('id', t.id)), 'Trip saved')) { closeSheet(); load('trips'); } }
    else { let nid = null; if (await w(async () => { nid = (await q(sb.from('trips').insert(d).select('id').single())).id; }, 'Trip created')) { S.tripId = nid; closeSheet(); await load('trips'); stopForm(); } } }; }); }

function stopForm(){ const trip = tripOf(); if (!trip) return; let pick = null;
  sheet(`<h3>Add a stop</h3><form class="form" id="fStop" autocomplete="off"><label>Town or city<input name="place" required maxlength="80" placeholder="e.g. San Sebastián" id="placeIn" autocomplete="off"></label>
  <div class="list" id="geoList" role="listbox" aria-label="Matching places"></div>
  <label>Nights<input type="number" name="nights" min="0" max="60" value="3"></label><button class="btn">Add to trip</button></form>`, b => {
  const inp = $('#placeIn', b), gl = $('#geoList', b); let tm = 0, res = [];
  inp.oninput = () => { pick = null; clearTimeout(tm); const v = inp.value.trim(); if (v.length < 2) { gl.innerHTML = ''; return; }
    tm = setTimeout(async () => { try { const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&name=' + encodeURIComponent(v)); const j = await r.json(); res = j.results || [];
      gl.innerHTML = res.map((g, i) => `<button type="button" class="item glass" data-geo="${i}" role="option"><span class="grow"><b>${esc(g.name)}</b> <span class="mute small">${esc([g.admin1, g.country].filter(Boolean).join(', '))}</span></span></button>`).join('');
      gl.querySelectorAll('[data-geo]').forEach(x => x.onclick = () => { const g = res[+x.dataset.geo]; pick = g; inp.value = g.name; gl.innerHTML = `<p class="mute small" style="margin:0">${esc([g.name, g.admin1, g.country].filter(Boolean).join(', '))}</p>`; }); } catch (e) { gl.innerHTML = ''; } }, 300); };
  $('#fStop', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), st = stopsOf(trip.id), last = st[st.length - 1];
    const d = {trip_id:trip.id, place:(pick ? pick.name : String(f.get('place'))).trim().slice(0, 80), country:pick ? pick.country || null : null, lat:pick ? pick.latitude : null, lon:pick ? pick.longitude : null,
      nights:Math.max(0, Number(f.get('nights')) || 0), position:last ? last.position + 1 : 0, leg_from:last ? last.place : null};
    if (await w(() => q(sb.from('trip_stops').insert(d)), d.place + ' added')) { closeSheet(); load('trip_stops'); } }; }); }

const ST_NEXT = {idea:'shortlist', shortlist:'booked', booked:'idea', done:'idea'};
const ST_NAME = {idea:'Idea', shortlist:'Shortlist', booked:'Booked', done:'Done'};
const WHO = {kids:'For the kids', adults:'For the grown-ups', all:'For everyone'};
function itemRow(i){ const r = i.rating !== null && i.rating !== undefined ? `<span class="tag">${esc(Number(i.rating).toFixed(1))}${i.rating_source ? ' ' + esc(i.rating_source) : ''}</span>` : '';
  return `<div class="item glass ti ${i.status === 'done' ? 'done' : ''}"><span class="grow"><span class="ttl">${esc(i.title)}</span>${i.price ? ` <span class="mute small">${esc(i.price)}</span>` : ''}<br>
    <span class="tags">${r}${i.kind !== 'hotel' ? `<span class="tag">${esc(WHO[i.for_who] || 'For everyone')}</span>` : ''}${i.kind === 'eat' ? '<span class="tag">Food</span>' : ''}</span>
    ${i.notes ? `<span class="mute small">${esc(i.notes)}</span><br>` : ''}${i.url ? `<a class="small lk" href="${esc(i.url)}" target="_blank" rel="noopener">Open website</a>` : ''}</span>
    <span class="col-act"><button class="tag stbtn st-${esc(i.status)}" data-tstat="${esc(i.id)}" aria-label="Status: ${esc(ST_NAME[i.status])}. Tap to change">${esc(i.kind === 'hotel' ? ST_NAME[i.status] : i.status === 'done' ? 'Done' : 'To do')}</button><button class="x" data-tdel="${esc(i.id)}" aria-label="Remove">&#x2715;</button></span></div>`; }

function stopSheet(id){ const trip = tripOf(), x = trip && stopDates(trip).find(y => y.s.id === id); if (!x) { closeSheet(); return; } const s = x.s;
  S.tsheet = {type:'stop', id}; const sug = S.tsug && S.tsug.id === id ? S.tsug : null;
  const hot = itemsAt(id, 'hotel'), todo = S.titems.filter(i => i.stop_id === id && i.kind !== 'hotel');
  const sugHtml = kind => { if (!sug || sug.kind !== kind) return ''; if (sug.busy) return `<div class="empty glass"><span class="spin"></span> Searching the web… this can take up to a minute.</div>`;
    if (sug.error) return `<div class="empty glass">${esc(sug.error)}</div>`;
    return `<div class="sug"><p class="mute small" style="margin:0 0 6px">Found on the web. Ratings and details can change, so check before booking.</p>${sug.list.map((r, i) => `<div class="item glass"><span class="grow"><span class="ttl">${esc(r.name || r.title)}</span>${r.price ? ` <span class="mute small">${esc(r.price)}</span>` : ''}<br>
      <span class="tags">${r.rating ? `<span class="tag">${esc(Number(r.rating).toFixed(1))} ${esc(r.rating_source || '')}</span>` : ''}${r.for_who ? `<span class="tag">${esc(WHO[r.for_who])}</span>` : ''}${r.kind === 'eat' ? '<span class="tag">Food</span>' : ''}${r.area ? `<span class="tag">${esc(r.area)}</span>` : ''}</span>
      <span class="mute small">${esc(r.family_notes || r.notes || '')}</span></span><button class="btn sm ${r.saved ? 'ghost' : ''}" data-tsave="${i}" ${r.saved ? 'disabled' : ''}>${r.saved ? 'Saved' : 'Save'}</button></div>`).join('')}</div>`; };
  sheet(`<h3>${esc(s.place)}</h3><p class="mute" style="margin:-8px 0 10px">${esc(rangeTxt(x.arrive, x.leave))}</p>
  <div class="row2"><span>Nights</span><div class="stepper"><button class="btn ghost sm" data-tnights="-1" aria-label="One night fewer">−</button><b aria-live="polite">${s.nights}</b><button class="btn ghost sm" data-tnights="1" aria-label="One night more">+</button></div></div>
  <h2 class="sh">Where to stay</h2><div class="list">${hot.map(itemRow).join('') || '<p class="mute small" style="margin:0">Nothing saved yet.</p>'}</div>
  <div class="acts"><button class="btn sm" data-tfind="hotels" ${sug && sug.busy ? 'disabled' : ''}>Find family hotels</button><button class="btn ghost sm" data-tadd="hotel">+ Add your own</button></div>${sugHtml('hotels')}
  <h2 class="sh">Things to do and eat</h2><div class="list">${todo.map(itemRow).join('') || '<p class="mute small" style="margin:0">Nothing saved yet.</p>'}</div>
  <div class="acts"><button class="btn sm" data-tfind="todo" ${sug && sug.busy ? 'disabled' : ''}>Suggest a balanced mix</button><button class="btn ghost sm" data-tadd="do">+ Add your own</button></div>${sugHtml('todo')}
  <form class="form" id="fSN" style="margin-top:18px"><label>Notes<textarea name="n" maxlength="1000" rows="3" class="field" style="padding:10px 12px">${esc(s.notes || '')}</textarea></label><button class="btn ghost sm">Save notes</button></form>
  <div class="acts"><button class="btn ghost sm" data-tmove="-1" ${x.i === 0 ? 'disabled' : ''}>Move earlier</button><button class="btn ghost sm" data-tmove="1" ${x.i === stopsOf(trip.id).length - 1 ? 'disabled' : ''}>Move later</button><button class="btn ghost sm" data-tp="delStop">Remove stop</button></div>`, b => {
  $('#fSN', b).onsubmit = async e => { e.preventDefault(); const n = new FormData(e.target).get('n'); if (await w(() => q(sb.from('trip_stops').update({notes:String(n).trim() || null}).eq('id', id)), 'Notes saved')) load('trip_stops'); }; }); }

function addItemForm(kind){ const id = S.tsheet && S.tsheet.id; if (!id) return; const hotel = kind === 'hotel';
  sheet(`<h3>${hotel ? 'Add a place to stay' : 'Add something to do or eat'}</h3><form class="form" id="fTI"><label>Name<input name="t" required maxlength="120"></label>
  ${hotel ? '<div class="two"><label>Rating (0–10)<input type="number" name="r" min="0" max="10" step="0.1"></label><label>Price<input name="p" maxlength="40" placeholder="€€"></label></div>'
    : `<div class="two"><label>Type<select name="k"><option value="do">Thing to do</option><option value="eat">Food</option></select></label><label>For<select name="fw"><option value="all">Everyone</option><option value="kids">The kids</option><option value="adults">The grown-ups</option></select></label></div>`}
  <label>Link (optional)<input name="u" type="url" placeholder="https://"></label><label>Notes<input name="n" maxlength="600"></label><button class="btn">Save</button><button type="button" class="btn ghost" data-tp="backStop">Cancel</button></form>`, b => {
  $('#fTI', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), u = String(f.get('u') || '').trim();
    const d = {trip_id:tripOf().id, stop_id:id, kind:hotel ? 'hotel' : f.get('k'), title:String(f.get('t')).trim(), for_who:hotel ? 'all' : f.get('fw'), rating:hotel && f.get('r') !== '' ? Number(f.get('r')) : null,
      price:hotel ? String(f.get('p') || '').trim() || null : null, url:/^https:\/\//.test(u) ? u : null, notes:String(f.get('n') || '').trim() || null};
    if (await w(() => q(sb.from('trip_items').insert(d)), 'Saved')) { await load('trip_items'); stopSheet(id); } }; }); }

function legSheet(id){ const trip = tripOf(), x = trip && stopDates(trip).find(y => y.s.id === id); if (!x) { closeSheet(); return; } const s = x.s;
  S.tsheet = {type:'leg', id}; const from = x.prev ? x.prev.place : (s.leg_from || ''), sug = S.tsug && S.tsug.id === id && S.tsug.kind === 'trains' ? S.tsug : null;
  const mode = s.leg_mode || (x.prev ? 'train' : 'flight');
  const res = !sug ? '' : sug.busy ? `<div class="empty glass"><span class="spin"></span> Looking up connections…</div>` : sug.error ? `<div class="empty glass">${esc(sug.error)}</div>`
    : `<div class="sug"><p class="mute small" style="margin:0 0 6px">${sug.source === 'live' ? (sug.basedOn ? `Timetables for ${esc(fmtD(x.arrive || sug.basedOn, {month:'long', year:'numeric'}))} aren’t published yet. These are times from a ${esc(fmtD(sug.basedOn, {weekday:'long', day:'numeric', month:'short'}))}, so treat them as typical.` : 'Timetable from Transitous.') : 'Found on the web, so treat as typical times.'}${sug.tip ? ' ' + esc(sug.tip) : ''}</p>
      ${sug.list.length ? sug.list.map((o, i) => { const lim = o.minutes > trip.max_ride_min; return `<div class="item glass"><span class="grow"><span class="ttl">${esc(o.depart && o.arrive ? o.depart + '–' + o.arrive : MODES[o.mode] || 'Train')}</span> <span class="small ${lim ? 'bad' : ''}"><b>${esc(durTxt(o.minutes))}</b></span><br>
        <span class="mute small">${esc([o.changes === 0 ? 'Direct' : o.changes + (o.changes === 1 ? ' change' : ' changes'), o.trains || o.operator].filter(Boolean).join(' · '))}</span>
        ${o.notes || o.pass_valid === false || o.reservation ? `<br><span class="small">${esc([o.pass_valid === false ? 'Interrail not valid: pay locally' : '', o.reservation ? 'Reservation needed' : '', o.notes].filter(Boolean).join(' · '))}</span>` : ''}</span>
        <button class="btn sm" data-tuse="${i}">Use</button></div>`; }).join('') : '<p class="mute small">No connections found for that day.</p>'}</div>`;
  sheet(`<h3>${esc(from || 'Getting there')} → ${esc(s.place)}</h3><p class="mute" style="margin:-8px 0 10px">${x.arrive ? esc(fmtD(x.arrive, {weekday:'long', day:'numeric', month:'long', year:'numeric'})) : 'Set the trip’s first day to get dates'}</p>
  ${x.prev ? `<button class="btn" data-tfind="trains" style="width:100%" ${sug && sug.busy ? 'disabled' : ''}>Find trains and buses</button>${res}` : ''}
  <form class="form" id="fLeg" style="margin-top:14px">${x.prev ? '' : `<label>Coming from<input name="from" maxlength="80" value="${esc(s.leg_from || 'Oslo')}"></label>`}
  <div class="chips" role="radiogroup" aria-label="How you travel">${Object.entries(MODES).map(([k, l]) => `<button type="button" class="chip ${k === mode ? 'on' : ''}" data-lmode="${k}" role="radio" aria-checked="${k === mode}">${l}</button>`).join('')}</div>
  <div class="two"><label>Leaves<input type="time" name="dep" value="${esc(s.leg_depart || '')}"></label><label>Arrives<input type="time" name="arr" value="${esc(s.leg_arrive || '')}"></label></div>
  <div class="two"><label>Ride time (minutes)<input type="number" name="min" min="0" max="2880" value="${esc(s.leg_minutes ?? '')}" placeholder="Auto"></label><label>Changes<input type="number" name="ch" min="0" max="10" value="${esc(s.leg_changes ?? '')}"></label></div>
  <label>Train, bus or operator<input name="op" maxlength="120" value="${esc(s.leg_operator || '')}" placeholder="e.g. Renfe Alvia"></label>
  <label class="row"><input type="checkbox" name="pass" ${s.leg_pass_day ? 'checked' : ''}> Uses an Interrail travel day</label>
  <label class="row"><input type="checkbox" name="res" ${s.leg_reservation ? 'checked' : ''}> Needs a seat reservation</label>
  <label class="row"><input type="checkbox" name="bk" ${s.leg_booked ? 'checked' : ''}> Booked</label>
  <p class="mute small" style="margin:0" id="modeNote"></p>
  <label>Notes<input name="n" maxlength="500" value="${esc(s.leg_notes || '')}" placeholder="e.g. change at Hendaye, buy Euskotren tickets at the machine"></label>
  <button class="btn">Save</button></form>`, b => {
  let m = mode; const note = () => { $('#modeNote', b).textContent = m === 'bus' || m === 'local' ? 'Interrail passes usually don’t cover buses or local lines like Euskotren. Short local tickets are cheap, so save your pass days for longer rides.' : m === 'flight' ? 'Flights aren’t covered by the pass.' : ''; };
  b.querySelectorAll('[data-lmode]').forEach(c => c.onclick = () => { m = c.dataset.lmode; b.querySelectorAll('[data-lmode]').forEach(y => { y.classList.toggle('on', y === c); y.setAttribute('aria-checked', y === c); }); note(); }); note();
  $('#fLeg', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), dep = f.get('dep') || null, arr = f.get('arr') || null;
    let min = f.get('min') === '' ? null : Number(f.get('min'));
    if (min === null && dep && arr) { const [a1, a2] = dep.split(':').map(Number), [b1, b2] = arr.split(':').map(Number); min = ((b1 * 60 + b2) - (a1 * 60 + a2) + 1440) % 1440; }
    const d = {leg_mode:m, leg_depart:dep, leg_arrive:arr, leg_minutes:min, leg_changes:f.get('ch') === '' ? null : Number(f.get('ch')), leg_operator:String(f.get('op') || '').trim() || null,
      leg_pass_day:!!f.get('pass') && !['flight', 'car'].includes(m), leg_reservation:!!f.get('res'), leg_booked:!!f.get('bk'), leg_notes:String(f.get('n') || '').trim() || null,
      leg_from:x.prev ? x.prev.place : String(f.get('from') || '').trim() || null};
    if (await w(() => q(sb.from('trip_stops').update(d).eq('id', id)), 'Ride saved')) { S.tsug = null; closeSheet(); load('trip_stops'); } }; }); }

async function tripFind(kind){ const trip = tripOf(), id = S.tsheet && S.tsheet.id, x = trip && stopDates(trip).find(y => y.s.id === id); if (!x) return;
  const when = x.arrive ? fmtD(x.arrive, {day:'numeric', month:'long', year:'numeric'}) : 'the trip';
  S.tsug = {id, kind, busy:true, list:[]}; kind === 'trains' ? legSheet(id) : stopSheet(id);
  const ll = s => s && s.lat !== null && s.lat !== undefined ? s.lat + ',' + s.lon : undefined;
  const body = kind === 'trains' ? {action:'trains', from:x.prev.place, to:x.s.place, date:x.arrive || addDays(tkey(), 30), fromLL:ll(x.prev), toLL:ll(x.s)}
    : {action:kind, place:x.s.place + (x.s.country ? ', ' + x.s.country : ''), when, nights:x.s.nights, kids:trip.kids || ''};
  try { const {data, error} = await sb.functions.invoke('trip', {body}); if (error) throw error;
    const list = kind === 'trains' ? data.options || [] : kind === 'hotels' ? data.hotels || [] : data.items || [];
    S.tsug = {id, kind, busy:false, list, source:data.source, basedOn:data.basedOn, tip:data.tip};
    if (!list.length && kind !== 'trains') S.tsug.error = 'Nothing came back. Try again in a minute.'; }
  catch (e) { console.warn(e); S.tsug = {id, kind, busy:false, list:[], error:'Couldn’t look that up right now. Check the connection and try again.'}; }
  if (S.tsheet && S.tsheet.id === id && mySheetOpen()) kind === 'trains' ? legSheet(id) : stopSheet(id); }

async function tripsToCal(){ const trip = tripOf(); if (!trip) return; const legs = stopDates(trip).filter(x => x.s.leg_mode && x.arrive);
  const rows = legs.map(x => { const s = x.s, from = x.prev ? x.prev.place : (s.leg_from || 'Home'), title = (MODES[s.leg_mode] || 'Travel') + ': ' + from + ' → ' + s.place, timed = s.leg_depart && s.leg_arrive && s.leg_arrive > s.leg_depart;
    return {title:title.slice(0, 120), day:x.arrive, start_at:x.arrive + 'T' + (timed ? s.leg_depart : '00:00'), end_at:timed ? x.arrive + 'T' + s.leg_arrive : null, all_day:!timed,
      note:[s.leg_operator, s.leg_pass_day ? 'Interrail travel day' : '', s.leg_reservation ? (s.leg_booked ? 'Reserved' : 'Reservation needed') : '', s.leg_notes].filter(Boolean).join(' · ').slice(0, 200) || null}; })
    ;
  let have = []; try { have = await q(sb.from('events').select('title,day').in('day', rows.map(r => r.day))); } catch (e) { /* ignore */ }
  const fresh = rows.filter(r => !have.some(e => e.title === r.title && e.day === r.day));
  if (!fresh.length) { toast('Travel days are already in the calendar'); return; }
  await w(() => q(sb.from('events').insert(fresh)), fresh.length + (fresh.length === 1 ? ' travel day added' : ' travel days added')); }

document.addEventListener('click', async e => { const t = e.target.closest('button'); if (!t || !started) return; const D = t.dataset;
  if (D.psub) { if (D.tripsel) { S.tripId = D.tripsel; store.set('hjem.trip', D.tripsel); } return openPlan(D.psub); }
  if (D.tripsel) { S.tripId = D.tripsel; store.set('hjem.trip', D.tripsel); return schedule(); }
  if (D.tnights) { const s = S.stops.find(x => x.id === S.tsheet.id); if (!s) return; const n = Math.max(0, Math.min(60, s.nights + Number(D.tnights))); s.nights = n; stopSheet(s.id); schedule();
    await w(() => q(sb.from('trip_stops').update({nights:n}).eq('id', s.id))); return; }
  if (D.tfind) return tripFind(D.tfind);
  if (D.tadd) return addItemForm(D.tadd);
  if (D.tsave !== undefined) { const r = S.tsug && S.tsug.list[+D.tsave], sid = S.tsheet && S.tsheet.id; if (!r || !sid) return; const hotel = S.tsug.kind === 'hotels';
    const d = {trip_id:tripOf().id, stop_id:sid, kind:hotel ? 'hotel' : (r.kind === 'eat' ? 'eat' : 'do'), title:String(r.name || r.title).slice(0, 120), for_who:hotel ? 'all' : (r.for_who || 'all'),
      rating:hotel && Number.isFinite(Number(r.rating)) && r.rating !== null ? Math.min(10, Math.max(0, Number(r.rating))) : null, rating_source:hotel ? (r.rating_source || null) : null, price:r.price || null,
      notes:String([r.area, r.family_notes || r.notes].filter(Boolean).join(' · ')).slice(0, 600) || null, url:r.url && /^https:\/\//.test(r.url) ? r.url : null};
    if (await w(() => q(sb.from('trip_items').insert(d)), 'Saved')) { r.saved = true; await load('trip_items'); stopSheet(sid); } return; }
  if (D.tstat) { const i = S.titems.find(x => x.id === D.tstat); if (!i) return; i.status = i.kind === 'hotel' ? ST_NEXT[i.status] : (i.status === 'done' ? 'idea' : 'done'); stopSheet(i.stop_id);
    await w(() => q(sb.from('trip_items').update({status:i.status}).eq('id', i.id))); return; }
  if (D.tdel) { const i = S.titems.find(x => x.id === D.tdel); S.titems = S.titems.filter(x => x.id !== D.tdel); if (i) stopSheet(i.stop_id); await w(() => q(sb.from('trip_items').delete().eq('id', D.tdel))); return; }
  if (D.tuse !== undefined) { const o = S.tsug && S.tsug.list[+D.tuse], id = S.tsheet && S.tsheet.id; if (!o || !id) return;
    const d = {leg_mode:['train', 'bus', 'local', 'ferry'].includes(o.mode) ? o.mode : 'train', leg_depart:o.depart || null, leg_arrive:o.arrive || null, leg_minutes:Number.isFinite(o.minutes) ? o.minutes : null,
      leg_changes:Number.isFinite(o.changes) ? o.changes : null, leg_operator:String(o.trains || o.operator || '').slice(0, 120) || null, leg_reservation:o.reservation === true, leg_source:S.tsug.source === 'live' ? 'transitous' : 'web',
      leg_pass_day:o.pass_valid === false || o.mode === 'bus' || o.mode === 'local' ? false : undefined, leg_from:(stopDates(tripOf()).find(y => y.s.id === id) || {}).prev?.place || null};
    if (d.leg_pass_day === undefined) delete d.leg_pass_day;
    if (await w(() => q(sb.from('trip_stops').update(d).eq('id', id)), 'Ride added')) { await load('trip_stops'); legSheet(id); } return; }
  if (D.tmove) { const trip = tripOf(), st = stopsOf(trip.id), i = st.findIndex(s => s.id === S.tsheet.id), j = i + Number(D.tmove); if (i < 0 || j < 0 || j >= st.length) return;
    const a = st[i], b = st[j]; if (await w(async () => { await q(sb.from('trip_stops').update({position:b.position === a.position ? a.position + Number(D.tmove) : b.position}).eq('id', a.id)); await q(sb.from('trip_stops').update({position:a.position}).eq('id', b.id)); }, 'Moved')) { await load('trip_stops'); stopSheet(a.id); } return; }
  switch (D.tp) {
    case 'newTrip': tripForm(); break; case 'editTrip': tripForm(tripOf().id); break; case 'addStop': stopForm(); break;
    case 'stop': S.tsug = S.tsug && S.tsug.id === D.id ? S.tsug : null; stopSheet(D.id); break;
    case 'leg': S.tsug = S.tsug && S.tsug.id === D.id ? S.tsug : null; legSheet(D.id); break;
    case 'backStop': stopSheet(S.tsheet.id); break;
    case 'toCal': tripsToCal(); break;
    case 'delStop': { const s = S.stops.find(x => x.id === S.tsheet.id); if (s && confirm('Remove ' + s.place + ' and everything saved for it?') && await w(() => q(sb.from('trip_stops').delete().eq('id', s.id)), 'Stop removed')) { closeSheet(); load('trip_stops'); load('trip_items'); } break; }
    case 'delTrip': { const tr = tripOf(); if (tr && confirm('Delete “' + tr.title + '” for everyone?') && await w(() => q(sb.from('trips').delete().eq('id', tr.id)), 'Trip deleted')) { S.tripId = null; closeSheet(); load('trips'); load('trip_stops'); load('trip_items'); } break; } } });

// Start once the app has signed someone in
function boot(){ const s = session(), gate = $('#gate');
  if (!s || !s.access_token || !gate || !gate.hidden) { setTimeout(boot, 600); return; }
  started = true; loadAll();
  const ch = sb.channel('hjem-trips'); ['trips', 'trip_stops', 'trip_items'].forEach(t => ch.on('postgres_changes', {event:'*', schema:'public', table:t}, () => { clearTimeout(boot['t' + t]); boot['t' + t] = setTimeout(() => load(t), 250); }));
  ch.subscribe();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadAll(); });
  window.addEventListener('hashchange', schedule); }
boot();
})();
