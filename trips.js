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
const S = {trips:[], stops:[], titems:[], psub:store.get('hjem.psub', 'cal'), tripId:store.get('hjem.trip', null), tsheet:null, tsug:null, budgets:[], bdraft:null, bbusy:false, plan:null, planRes:null, ideas:[], people:[]};
let started = false;
function sheet(h, mount){ const ov = $('#ov'), sh = $('#ov .sheet'), wasOn = ov.classList.contains('on'), keep = wasOn ? sh.scrollTop : 0;
  $('#sheetBody').innerHTML = '<span data-tripsheet hidden></span>' + h; ov.classList.add('on'); sh.scrollTop = keep; mount && mount($('#sheetBody'));
  if (!wasOn) setTimeout(() => { const f = $('#sheetX'); f && f.focus({preventScroll:true}); }, 50); }
function closeSheet(){ $('#ov').classList.remove('on'); $('#sheetBody').innerHTML = ''; S.tsheet = null; }
const mySheetOpen = () => $('#ov').classList.contains('on') && !!$('#sheetBody [data-tripsheet]');
const T = {
  trips: async () => { S.trips = await q(sb.from('trips').select('*').order('start_date', {ascending:true, nullsFirst:false}).limit(50)); },
  trip_stops: async () => { S.stops = await q(sb.from('trip_stops').select('*').order('position').limit(500)); },
  trip_items: async () => { S.titems = await q(sb.from('trip_items').select('*').order('created_at').limit(2000)); },
  trip_budgets: async () => { S.budgets = await q(sb.from('trip_budgets').select('*').order('created_at').limit(200)); },
  trip_ideas: async () => { S.ideas = await q(sb.from('trip_ideas').select('*').order('created_at', {ascending:false}).limit(60)); },
  profiles: async () => { S.people = await q(sb.from('profiles').select('id,name').limit(50)); }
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
function passUsed(trip){ const days = new Set(); stopDates(trip).forEach(x => { if (!x.s.leg_pass_day || x.s.leg_cover === 'no') return; if (x.arrive) days.add(x.arrive); else days.add('?' + x.s.id); }); return days.size; }
function legFlags(x, trip){ const s = x.s, f = [];
  if (s.leg_minutes !== null && s.leg_minutes !== undefined) { if (s.leg_minutes > trip.max_ride_min) f.push(['bad', 'Over your ' + durTxt(trip.max_ride_min) + ' limit']); else if (s.leg_minutes >= 180) f.push(['warn', 'Long ride: plan snacks and a walk']); }
  if ((s.leg_changes || 0) >= 2) f.push(['warn', s.leg_changes + ' changes with kids and bags']);
  if (s.leg_reservation && !s.leg_booked) f.push(['warn', 'Seat reservation needed']);
  if (s.leg_pass_day && s.leg_cover === 'no') f.push(['bad', 'Pass not valid on this ride']);
  if (tripPrefs(trip).trainOnly && x.prev && (['bus', 'flight', 'car', 'ferry'].includes(s.leg_mode) || s.leg_cover === 'no')) f.push(['bad', 'Breaks your train-only plan']);
  else if (tripPrefs(trip).trainOnly && x.prev && s.leg_cover === 'partly') f.push(['warn', 'Part of this ride isn’t on Interrail']);
  if (x.prev && s.leg_from && s.leg_from !== x.prev.place && s.leg_mode) f.push(['warn', 'Route changed: check this ride']);
  return f; }
const rangeTxt = (a, b) => !a ? 'Dates not set' : fmtD(a, {weekday:'short', day:'numeric', month:'short'}) + (b && b !== a ? ' – ' + fmtD(b, {weekday:'short', day:'numeric', month:'short'}) : '');
const daysTo = k => Math.round((new Date(k + 'T12:00') - new Date(tkey() + 'T12:00')) / 864e5);

/* ---------- Interrail coverage ---------- */
const COV = {yes:['cov-yes', 'Interrail: covered'], partly:['cov-part', 'Interrail: partly covered'], no:['cov-no', 'Not on Interrail: pay locally']};
function coverTag(s){ if (s.leg_cover && COV[s.leg_cover]) { const [c, l] = COV[s.leg_cover]; return `<span class="tag cov ${c}">${esc(l)}${s.leg_cover === 'no' && s.leg_cost ? ' · about ' + esc(money(s.leg_cost)) : ''}</span>`; }
  if (s.leg_mode === 'bus') return '<span class="tag cov cov-part">Buses usually aren’t on Interrail</span>';
  if (['train', 'local', 'ferry'].includes(s.leg_mode)) return '<span class="tag cov">Interrail: not checked</span>';
  return ''; }
/* ---------- money ---------- */
let RATE = store.get('hjem.nokrate', 11.7);
const cur = () => store.get('hjem.cur', 'NOK');
const toCur = eur => cur() === 'NOK' ? eur * RATE : eur;
const fromCur = v => cur() === 'NOK' ? v / RATE : v;
const money = eur => new Intl.NumberFormat('en-GB', {style:'currency', currency:cur(), maximumFractionDigits:0}).format(Math.round(toCur(Number(eur) || 0)));
fetch('https://api.frankfurter.app/latest?from=EUR&to=NOK').then(r => r.json()).then(j => { if (j && j.rates && j.rates.NOK) { RATE = j.rates.NOK; store.set('hjem.nokrate', RATE); schedule(); } }).catch(() => {});
const CATS = {flights:'Flights', stay:'Places to stay', reservations:'Seat reservations', tickets:'Tickets not covered by the pass', food:'Food', activities:'Things to do', local:'Local transport', extras:'Insurance and extras'};
const budgetsOf = id => S.budgets.filter(b => b.trip_id === id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
const sumCat = (items, c) => items.filter(i => i.category === c).reduce((t, i) => t + (Number(i.amount) || 0), 0);
const sumAll = items => items.reduce((t, i) => t + (Number(i.amount) || 0), 0);
function tripNights(trip){ return stopsOf(trip.id).reduce((t, s) => t + (s.nights || 0), 0); }
function costsCard(trip){ const bs = budgetsOf(trip.id);
  return `<div class="card glass" style="margin-top:12px"><div class="row2"><h2 style="margin:0">Costs</h2><div class="seg cur-seg" role="radiogroup" aria-label="Currency" style="margin-left:auto">${['NOK', 'EUR'].map(c => `<button class="${cur() === c ? 'on' : ''}" data-tcur="${c}" role="radio" aria-checked="${cur() === c}">${c}</button>`).join('')}</div></div>
    ${bs.length ? `<div class="list" style="margin-top:10px">${bs.map(b => `<button class="item glass" data-tbud="${esc(b.id)}"><span class="grow"><span class="ttl">${esc(b.name)}</span><br><span class="mute small">${esc(money(b.total))} total${tripNights(trip) ? ' · ' + esc(money(b.total / Math.max(1, tripNights(trip)))) + ' a night' : ''}</span></span></button>`).join('')}</div>`
      : '<p class="mute small" style="margin:8px 0 0">Estimate what the trip will cost, save versions and compare them.</p>'}
    <div class="acts"><button class="btn sm" data-tp="newBudget">${bs.length ? 'New estimate' : 'Estimate costs'}</button>${bs.length > 1 ? '<button class="btn ghost sm" data-tp="compare">Compare versions</button>' : ''}</div>
    ${cur() === 'NOK' ? `<p class="mute small" style="margin:6px 0 0">Prices are kept in euros and shown in kroner at about ${esc(RATE.toFixed(2))} NOK per euro.</p>` : ''}</div>`; }
function budgetSheet(){ const trip = tripOf(), d = S.bdraft; if (!trip || !d) return; S.tsheet = {type:'budget', id:d.id || 'new'};
  const total = sumAll(d.items), nights = tripNights(trip), mx = Math.max(1, ...Object.keys(CATS).map(c => sumCat(d.items, c)));
  const bars = Object.entries(CATS).map(([c, l]) => { const v = sumCat(d.items, c); return v ? `<div class="bar"><span class="small">${esc(l)}</span><span class="small num-r">${esc(money(v))}</span><i style="width:${Math.round(v / mx * 100)}%"></i></div>` : ''; }).join('');
  const lines = Object.entries(CATS).map(([c, l]) => { const its = d.items.map((i, k) => [i, k]).filter(([i]) => i.category === c); if (!its.length) return '';
    return `<h3 class="cat">${esc(l)}</h3>` + its.map(([i, k]) => `<div class="bline"><label class="grow"><span class="sr">Item</span><input class="field" data-bl="${k}" value="${esc(i.label)}" maxlength="60" aria-label="${esc(l)} item"></label>
      <label class="amt"><span class="sr">Amount in ${cur()}</span><input class="field" type="number" inputmode="decimal" min="0" step="1" data-ba="${k}" value="${Math.round(toCur(i.amount || 0))}" aria-label="Amount for ${esc(i.label)} in ${cur()}"></label>
      <button class="x" data-bdel="${k}" aria-label="Remove ${esc(i.label)}">&#x2715;</button>${i.basis ? `<span class="mute small basis">${esc(i.basis)}</span>` : ''}</div>`).join(''); }).join('');
  sheet(`<h3>${d.id ? 'Edit estimate' : 'New estimate'}</h3>
  <div class="card glass total"><div class="mute small">Estimated total, without the Interrail pass</div><div class="big">${esc(money(total))}</div>
    <div class="mute small">${nights ? esc(money(total / nights)) + ' a night · ' : ''}${nights} nights · ${stopsOf(trip.id).length} stops</div></div>
  ${bars ? `<div class="bars" role="img" aria-label="Cost by category">${bars}</div>` : ''}
  <div class="acts"><button class="btn sm" data-tp="fillCosts" ${S.bbusy ? 'disabled' : ''}>${S.bbusy ? '<span class="spin"></span> Looking up prices…' : (d.items.length ? 'Refresh typical prices' : 'Fill in typical costs')}</button><button class="btn ghost sm" data-tp="addLine">+ Add a line</button></div>
  ${S.bbusy ? '<p class="mute small">This searches current prices and can take up to a minute.</p>' : ''}
  ${d.items.length ? '<p class="mute small">Typical prices from the web, for the whole family. Change any amount to match what you find.</p>' : ''}
  ${lines}
  <form class="form" id="fBud" style="margin-top:16px"><label>Name this version<input name="n" required maxlength="60" value="${esc(d.name || '')}" placeholder="e.g. Valencia ending, mid-range hotels"></label>
  <button class="btn">${d.id ? 'Save changes' : 'Save this version'}</button>${d.id ? '<button type="button" class="btn ghost" data-tp="saveAsNew">Save as a new version</button><button type="button" class="btn ghost" data-tp="delBudget">Delete this version</button>' : ''}</form>`, b => {
  b.querySelectorAll('[data-bl]').forEach(x => x.onchange = () => { d.items[+x.dataset.bl].label = x.value.trim().slice(0, 60); });
  b.querySelectorAll('[data-ba]').forEach(x => x.onchange = () => { d.items[+x.dataset.ba].amount = Math.max(0, Math.round(fromCur(Number(x.value) || 0))); budgetSheet(); });
  $('#fBud', b).onsubmit = e => { e.preventDefault(); d.name = new FormData(e.target).get('n').trim(); saveBudget(false); }; }); }
async function saveBudget(asNew){ const trip = tripOf(), d = S.bdraft; if (!d || !d.name) { toast('Give this version a name first'); return; }
  const row = {name:d.name.slice(0, 60), items:d.items, total:Math.round(sumAll(d.items))};
  if (d.id && !asNew) { if (await w(() => q(sb.from('trip_budgets').update({...row, updated_at:new Date().toISOString()}).eq('id', d.id)), 'Estimate saved')) { await load('trip_budgets'); closeSheet(); } }
  else { if (await w(() => q(sb.from('trip_budgets').insert({...row, trip_id:trip.id, name:asNew && d.id ? (row.name + ' (copy)').slice(0, 60) : row.name})), 'Version saved')) { await load('trip_budgets'); closeSheet(); } } }
async function fillCosts(){ const trip = tripOf(), d = S.bdraft; if (!trip || !d || S.bbusy) return; S.bbusy = true; budgetSheet();
  const sd = stopDates(trip), when = trip.start_date ? fmtD(trip.start_date, {month:'long', year:'numeric'}) : 'May';
  const stops = sd.map(x => { const s = x.s, hot = itemsAt(s.id, 'hotel'), pick = hot.find(i => i.status === 'booked') || hot.find(i => i.status === 'shortlist') || hot[0];
    const legBits = [MODES[s.leg_mode] || '', s.leg_operator || '', s.leg_cover === 'no' ? 'not covered by Interrail' : s.leg_cover === 'yes' ? 'covered by Interrail' : '', s.leg_reservation ? 'needs seat reservation' : '', s.leg_cost ? 'known family cost about €' + Math.round(s.leg_cost) : ''].filter(Boolean).join(', ');
    return {place:s.place + (s.country ? ', ' + s.country : ''), nights:s.nights, hotel:pick ? pick.title : '', price:pick ? pick.price || '' : '', leg:(x.prev ? 'from ' + x.prev.place : 'from ' + (s.leg_from || 'Oslo')) + (legBits ? ' by ' + legBits : '')}; });
  try { const {data, error} = await sb.functions.invoke('trip', {body:{action:'costs', kids:trip.kids || '', trip:{when, home:'Oslo', stops}}}); if (error) throw error;
    const items = (data.items || []).map(i => ({category:CATS[i.category] ? i.category : 'extras', label:i.label, amount:Math.max(0, Math.round(Number(i.amount) || 0)), basis:i.basis || ''}));
    if (items.length) { d.items = items; } else toast('No prices came back, try again'); }
  catch (e) { console.warn(e); toast('Couldn’t look up prices right now'); }
  S.bbusy = false; if (S.tsheet && S.tsheet.type === 'budget' && mySheetOpen()) budgetSheet(); }
function addLineForm(){ sheet(`<h3>Add a cost</h3><form class="form" id="fBL"><label>Category<select name="c">${Object.entries(CATS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
  <label>What<input name="l" required maxlength="60" placeholder="e.g. Aquarium tickets"></label><label>Amount (${cur()})<input name="a" type="number" inputmode="decimal" min="0" step="1" required></label>
  <button class="btn">Add</button><button type="button" class="btn ghost" data-tp="backBudget">Cancel</button></form>`, b => {
  $('#fBL', b).onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); S.bdraft.items.push({category:f.get('c'), label:String(f.get('l')).trim(), amount:Math.round(fromCur(Number(f.get('a')) || 0)), basis:''}); budgetSheet(); }; }); }
function compareSheet(){ const trip = tripOf(), bs = budgetsOf(trip.id); if (bs.length < 2) return; S.tsheet = {type:'compare', id:trip.id};
  const low = Math.min(...bs.map(b => Number(b.total) || 0));
  const rows = Object.entries(CATS).filter(([c]) => bs.some(b => sumCat(b.items || [], c))).map(([c, l]) => `<tr><th scope="row">${esc(l)}</th>${bs.map(b => `<td>${esc(money(sumCat(b.items || [], c)))}</td>`).join('')}</tr>`).join('');
  sheet(`<h3>Compare versions</h3><div class="scroll"><table class="cmp"><caption class="sr">Estimated costs by category for each saved version</caption>
    <thead><tr><th scope="col">Category</th>${bs.map(b => `<th scope="col">${esc(b.name)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><th scope="row">Total</th>${bs.map(b => `<td><b>${esc(money(b.total))}</b>${Number(b.total) === low ? '<br><span class="tag cov cov-yes">Lowest</span>' : `<br><span class="small">+${esc(money(Number(b.total) - low))}</span>`}</td>`).join('')}</tr></tfoot></table></div>
    <p class="mute small">Totals leave out the Interrail pass you’ve already bought.</p>`); }

/* ---------- travel agent: route ideas ---------- */
const REGIONS = ['Atlantic France', 'Basque coast & northern Spain', 'Mediterranean Spain', 'French Riviera & Provence', 'Italian Riviera & Tuscany', 'Alps & lakes', 'Netherlands & Belgium', 'Southern Germany & Austria', 'Denmark & Sweden'];
const INTERESTS = ['Art', 'Beaches', 'Good food', 'Kid attractions', 'Parks & playgrounds', 'Old towns', 'Nature', 'Museums'];
const PACE = {relaxed:'Slow: 4+ nights each', balanced:'Balanced: about 3 nights', more:'More stops: 2–3 nights'};
const PASSES = {global:'Interrail Global', one:'One Country', none:'No pass'};
function planDefaults(){ const t = tripOf(), p = (t && t.prefs) || {};
  return Object.assign({where:'city', start:'', regions:[], arrive:'fly', pass:p.pass || 'global', passCountry:p.passCountry || '', passDays:t ? t.pass_days || 4 : 4, trainOnly:p.trainOnly !== false,
    month:t && t.start_date ? fmtD(t.start_date, {month:'long', year:'numeric'}) : 'May ' + (new Date().getFullYear() + 1), first:t && t.start_date || '', length:14, pace:'balanced', maxRide:t ? t.max_ride_min : 270,
    interests:['Art', 'Beaches', 'Good food', 'Kid attractions']}, store.get('hjem.plan', {})); }
const tripPrefs = t => (t && t.prefs) || {};
function chipGroup(name, opts, sel, multi){ return `<div class="chips" role="${multi ? 'group' : 'radiogroup'}" aria-label="${esc(name)}">${opts.map(([k, l]) => { const on = multi ? sel.includes(k) : sel === k;
  return `<button type="button" class="chip ${on ? 'on' : ''}" data-pk="${esc(name)}" data-pv="${esc(k)}" ${multi ? `aria-pressed="${on}"` : `role="radio" aria-checked="${on}"`}>${esc(l)}</button>`; }).join('')}</div>`; }
/* ---------- saved route ideas (shared with the family, nothing committed) ---------- */
const myId = () => ((session() || {}).user || {}).id || null;
const pname = id => id === myId() ? 'You' : ((S.people.find(p => p.id === id) || {}).name || 'Family');
const routeKey = r => r.stops.map(x => x.place.toLowerCase()).join('>');
const ideaFor = r => S.ideas.find(x => x.route && x.route.stops && routeKey(x.route) === routeKey(r));
const planSettings = P => ({where:P.where, start:P.start, regions:P.regions, arrive:P.arrive, pass:P.pass, passCountry:P.passCountry, passDays:P.passDays, trainOnly:P.trainOnly, month:P.month, first:P.first, length:P.length, pace:P.pace, maxRide:P.maxRide, interests:P.interests});
const HEART = on => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="vertical-align:-3px"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.3 3 5 6.3 5c2 0 3.2 1.1 3.9 2.2h3.6C14.5 6.1 15.7 5 17.7 5 21 5 22.8 8.3 21.2 11.4 19 15.6 12 20 12 20z" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
function saveBtn(i){ const r = S.planRes.routes[i], idea = ideaFor(r);
  return `<button class="btn ghost sm" data-psave="${i}" aria-pressed="${!!idea}">${HEART(!!idea)} ${idea ? 'Saved' : 'Save idea'}</button>`; }
async function saveIdea(i){ const r = S.planRes && S.planRes.routes[i]; if (!r) return; const have = ideaFor(r);
  if (have) { const ok = await w(() => q(sb.from('trip_ideas').delete().eq('id', have.id)), 'Removed from saved ideas'); if (ok) { S.ideas = S.ideas.filter(x => x.id !== have.id); plannerSheet(); } return; }
  const ok = await w(async () => { const row = await q(sb.from('trip_ideas').insert({title:r.title.slice(0, 120), route:r, settings:planSettings(S.plan), liked_by:[myId()].filter(Boolean)}).select('*').single()); S.ideas.unshift(row); }, 'Saved. The family can see it under Trips');
  if (ok) plannerSheet(); }
async function likeIdea(id){ const x = S.ideas.find(i => i.id === id), me = myId(); if (!x || !me) return;
  const liked = (x.liked_by || []).includes(me), next = liked ? x.liked_by.filter(u => u !== me) : [...(x.liked_by || []), me];
  const prev = x.liked_by; x.liked_by = next; schedule(); if (S.tsheet && S.tsheet.type === 'idea' && S.tsheet.id === id) ideaSheet(id);
  const ok = await w(() => q(sb.from('trip_ideas').update({liked_by:next}).eq('id', id))); if (!ok) { x.liked_by = prev; schedule(); } }
function likesTxt(x){ const l = x.liked_by || []; if (!l.length) return 'No hearts yet';
  const names = l.map(pname).sort((a, b) => (b === 'You') - (a === 'You')); return names.length === 1 ? names[0] + (names[0] === 'You' ? ' like this' : ' likes this') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + ' like this'; }
function ideasCard(){ if (!S.ideas.length) return '';
  return `<div class="card glass ideas"><h2 class="sh" style="margin:0 0 4px">Saved route ideas</h2><p class="mute small" style="margin:0 0 8px">Heart the ones you like. Nothing is planned until someone taps Use this route.</p>
  <ul class="list ideal">${S.ideas.map(x => { const me = (x.liked_by || []).includes(myId());
    return `<li class="idea-row"><button class="grow ibtn" data-idea="${esc(x.id)}"><span class="ttl">${esc(x.title)}</span><br><span class="small">${(x.route.stops || []).map(s => esc(s.place)).join(' → ')}</span><br><span class="mute small">Saved by ${esc(pname(x.created_by))} · ${esc(likesTxt(x))}</span></button>
    <button class="heart ${me ? 'on' : ''}" data-ilike="${esc(x.id)}" aria-pressed="${me}" aria-label="${me ? 'Remove your heart from' : 'Heart'} ${esc(x.title)}">${HEART(me)}<span class="hc">${(x.liked_by || []).length || ''}</span></button></li>`; }).join('')}</ul></div>`; }
function ideaSheet(id){ const x = S.ideas.find(i => i.id === id); if (!x) { closeSheet(); return; } S.tsheet = {type:'idea', id};
  const P = Object.assign(planDefaults(), x.settings || {}), me = (x.liked_by || []).includes(myId());
  sheet(`<p class="mute small" style="margin:0 0 8px">Saved by ${esc(pname(x.created_by))} · ${esc(fmtD(x.created_at.slice(0, 10), {day:'numeric', month:'short'}))}</p>
  ${routeCard(x.route, P, `<button class="btn sm" data-iuse="${esc(x.id)}">Use this route</button><button class="btn ghost sm" data-ilike="${esc(x.id)}" aria-pressed="${me}">${HEART(me)} ${me ? 'Hearted' : 'Heart it'}</button>`)}
  <p class="small" style="margin:10px 2px"><b>${esc(likesTxt(x))}</b></p>
  <form class="form" id="fIdea"><label>Note for the family<textarea name="note" class="field" style="padding:10px 12px;min-height:76px;font:inherit" maxlength="500" rows="2" placeholder="e.g. Love the beaches, but is Toulouse worth it?">${esc(x.note || '')}</textarea></label>
  <div class="acts"><button class="btn ghost sm">Save note</button><button type="button" class="btn ghost sm danger" data-idel="${esc(x.id)}">Remove idea</button></div></form>`, b => {
    $('#fIdea', b).onsubmit = async e => { e.preventDefault(); const note = String(new FormData(e.target).get('note') || '').trim().slice(0, 500) || null;
      if (await w(() => q(sb.from('trip_ideas').update({note}).eq('id', id)), 'Note saved')) { x.note = note; schedule(); } }; }); }
function routeCard(r, P, acts, extra){ const rides = r.legs.length;
  return `<div class="card glass route">${extra || ''}<h3 style="margin:0 0 4px">${esc(r.title)}</h3><p class="route-line">${r.stops.map(s => esc(s.place)).join(' <span aria-hidden="true">→</span> ')}</p>
      <div class="tags"><span class="tag cov cov-yes">Train only, all on Interrail</span><span class="tag">${rides} ${rides === 1 ? 'ride' : 'rides'}${P.pass !== 'none' ? ' of ' + P.passDays + ' travel days' : ''}</span>${r.longest_min ? `<span class="tag ${r.longest_min > P.maxRide ? 'flag bad' : ''}">Longest ride ${esc(durTxt(r.longest_min))}</span>` : ''}${r.est_cost_eur ? `<span class="tag">About ${esc(money(r.est_cost_eur))}</span>` : ''}</div>
      <p class="small" style="margin:6px 0 0">${esc(r.summary)}</p>${r.kids ? `<p class="small" style="margin:4px 0 0"><b>For the kids:</b> ${esc(r.kids)}</p>` : ''}
      ${r.caveats ? `<p class="small note-warn">${esc(r.caveats)}</p>` : ''}
      <details><summary class="small lk">Stops and rides</summary><ol class="small rl">${r.stops.map((s, k) => `<li><b>${esc(s.place)}</b>, ${s.nights} ${s.nights === 1 ? 'night' : 'nights'}${s.highlight ? ': ' + esc(s.highlight) : ''}${r.legs[k] ? `<br><span class="mute">${esc(durTxt(r.legs[k].minutes))} · ${r.legs[k].changes ? r.legs[k].changes + ' change' + (r.legs[k].changes > 1 ? 's' : '') : 'direct'} · ${esc(r.legs[k].trains || '')}${r.legs[k].reservation ? ' · seat reservation needed' : ''}</span>` : ''}</li>`).join('')}</ol>
      ${r.arrive_by ? `<p class="mute small">${esc(r.arrive_by)}${r.leave_by ? ' · ' + esc(r.leave_by) : ''}</p>` : ''}</details>
      <div class="acts">${acts}</div></div>`; }
function plannerSheet(){ const P = S.plan || (S.plan = planDefaults()); S.tsheet = {type:'plan', id:'plan'};
  const res = S.planRes;
  const results = !res ? '' : res.busy ? `<div class="empty glass" style="margin-top:14px"><span class="spin"></span> Planning routes… this checks real timetables and can take a minute or two.</div>`
    : res.error ? `<div class="empty glass" style="margin-top:14px">${esc(res.error)}</div>`
    : `<h2 class="sh" id="planRes">Route ideas</h2><div class="list">${res.routes.map((r, i) => routeCard(r, P, `<button class="btn sm" data-puse="${i}">Use this route</button>${saveBtn(i)}`)).join('') || '<p class="mute">No routes came back. Try different regions or a longer ride limit.</p>'}</div>
      <p class="mute small">Route ideas are researched on the web. Check times and seat reservations before you book.</p>`;
  sheet(`<h3>Plan a trip for me</h3><p class="mute" style="margin:-8px 0 12px">A few quick choices, then route ideas where every ride is a train your pass covers.</p>
  <form class="form planner" id="fPlan" autocomplete="off">
  <fieldset><legend>Where</legend>${chipGroup('where', [['city', 'From a starting city'], ['region', 'Pick regions']], P.where)}
    ${P.where === 'city' ? `<label><span class="sr">Starting city</span><input name="start" maxlength="60" value="${esc(P.start)}" placeholder="e.g. Biarritz, Bordeaux, Nice"></label>`
      : chipGroup('regions', REGIONS.map(r => [r, r]), P.regions, true)}
    ${chipGroup('arrive', [['fly', 'Fly in and out'], ['train', 'Train from Oslo']], P.arrive)}</fieldset>
  <fieldset><legend>Your pass</legend>${chipGroup('pass', Object.entries(PASSES), P.pass)}
    ${P.pass === 'one' ? `<label>Which country<input name="passCountry" maxlength="30" value="${esc(P.passCountry)}" placeholder="e.g. Spain"></label>` : ''}
    ${P.pass !== 'none' ? `<div class="row2"><span>Travel days</span><div class="stepper"><button type="button" class="btn ghost sm" data-pstep="passDays|-1" aria-label="Fewer travel days">−</button><b aria-live="polite">${P.passDays}</b><button type="button" class="btn ghost sm" data-pstep="passDays|1" aria-label="More travel days">+</button></div></div>` : ''}
    <label class="row switch"><input type="checkbox" name="trainOnly" ${P.trainOnly ? 'checked' : ''}> Train only: no buses or lines the pass doesn’t cover</label></fieldset>
  <fieldset><legend>The trip</legend><div class="two"><label>When<input name="month" maxlength="30" value="${esc(P.month)}"></label><label>First day (optional)<input type="date" name="first" value="${esc(P.first)}"></label></div>
    <div class="row2"><span>Length</span><div class="stepper"><button type="button" class="btn ghost sm" data-pstep="length|-1" aria-label="One day shorter">−</button><b aria-live="polite">${P.length} days</b><button type="button" class="btn ghost sm" data-pstep="length|1" aria-label="One day longer">+</button></div></div>
    ${chipGroup('pace', Object.entries(PACE), P.pace)}
    <label>Longest ride for the kids<select name="maxRide">${[150, 180, 210, 240, 270, 300, 360].map(m => `<option value="${m}" ${m === Number(P.maxRide) ? 'selected' : ''}>${durTxt(m)}</option>`).join('')}</select></label></fieldset>
  <fieldset><legend>What you enjoy</legend>${chipGroup('interests', INTERESTS.map(x => [x, x]), P.interests, true)}</fieldset>
  <button class="btn" ${res && res.busy ? 'disabled' : ''}>${res && res.routes ? 'Suggest new routes' : 'Suggest routes'}</button></form>${results}`, b => {
  const f = $('#fPlan', b), keep = () => { P.start = f.start ? f.start.value.trim() : P.start; P.passCountry = f.passCountry ? f.passCountry.value.trim() : P.passCountry; P.trainOnly = f.trainOnly.checked; P.month = f.month.value.trim(); P.first = f.first.value; P.maxRide = Number(f.maxRide.value); store.set('hjem.plan', P); };
  b.querySelectorAll('[data-pk]').forEach(c => c.onclick = () => { keep(); const k = c.dataset.pk, v = c.dataset.pv;
    if (k === 'regions' || k === 'interests') { const a = P[k]; const i = a.indexOf(v); i >= 0 ? a.splice(i, 1) : a.push(v); } else P[k] = v; store.set('hjem.plan', P); plannerSheet(); });
  b.querySelectorAll('[data-pstep]').forEach(c => c.onclick = () => { keep(); const [k, d] = c.dataset.pstep.split('|'); P[k] = Math.max(k === 'length' ? 3 : 1, Math.min(k === 'length' ? 60 : 30, P[k] + Number(d))); store.set('hjem.plan', P); plannerSheet(); });
  f.onchange = keep;
  f.onsubmit = e => { e.preventDefault(); keep(); suggestRoutes(); }; }); }
async function suggestRoutes(){ const P = S.plan, t = tripOf();
  if (P.where === 'city' && !P.start) { toast('Add a starting city, or pick regions'); return; }
  if (P.where === 'region' && !P.regions.length) { toast('Pick at least one region'); return; }
  S.planRes = {busy:true}; plannerSheet(); setTimeout(() => { const r = $('#sheetBody .empty'); r && r.scrollIntoView({block:'center', behavior:'smooth'}); }, 60);
  const p = {start:P.where === 'city' ? P.start : '', regions:P.where === 'region' ? P.regions : [], arrive:P.arrive, home:'Oslo', pass:P.pass, passCountry:P.passCountry, passDays:P.passDays,
    maxRide:P.maxRide, length:P.length, month:P.first ? fmtD(P.first, {day:'numeric', month:'long', year:'numeric'}) : P.month, pace:P.pace, interests:P.interests};
  try { const {data, error} = await sb.functions.invoke('trip', {body:{action:'plan', kids:(t && t.kids) || 'a 1-year-old and a 4-year-old', p}}); if (error) throw error;
    S.planRes = {routes:data.routes || []}; }
  catch (e) { console.warn(e); S.planRes = {error:'Couldn’t plan routes right now. Check the connection and try again in a minute.'}; }
  if (S.tsheet && S.tsheet.type === 'plan' && mySheetOpen()) { plannerSheet(); setTimeout(() => { const r = $('#planRes'); r && r.scrollIntoView({block:'start', behavior:'smooth'}); }, 60); } }
async function geo(name, country){ try { const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&name=' + encodeURIComponent(name)); const j = await r.json(); const res = j.results || [];
  const g = res.find(x => country && x.country && x.country.toLowerCase() === country.toLowerCase()) || res[0]; return g ? {lat:g.latitude, lon:g.longitude, country:g.country} : null; } catch (e) { return null; } }
async function useRoute(i, ideaId){ const idea = ideaId ? S.ideas.find(x => x.id === ideaId) : null, r = idea ? idea.route : S.planRes && S.planRes.routes && S.planRes.routes[i], P = idea ? Object.assign(planDefaults(), idea.settings || {}) : S.plan, cur0 = tripOf(); if (!r) return;
  const btn = $(idea ? `[data-iuse="${ideaId}"]` : `[data-puse="${i}"]`); if (btn) { btn.disabled = true; btn.textContent = 'Creating trip…'; }
  const prefs = {trainOnly:P.trainOnly, pass:P.pass, passCountry:P.passCountry, pace:P.pace, interests:P.interests, regions:P.where === 'region' ? P.regions : [], start:P.where === 'city' ? P.start : ''};
  let tid = null; const geos = await Promise.all(r.stops.map(s => geo(s.place, s.country)));
  const ok = await w(async () => {
    tid = (await q(sb.from('trips').insert({title:r.title.slice(0, 80), start_date:P.first || null, pass_days:P.pass === 'none' ? 0 : P.passDays, max_ride_min:Number(P.maxRide) || 270,
      kids:(cur0 && cur0.kids) || 'a 1-year-old and a 4-year-old', notes:[r.summary, r.arrive_by, r.leave_by, r.caveats].filter(Boolean).join(' · ').slice(0, 1000), prefs}).select('id').single())).id;
    const rows = r.stops.map((s, k) => { const g = geos[k] || {}, leg = k > 0 ? (r.legs.find(l => l.to && l.to.toLowerCase().startsWith(s.place.toLowerCase().slice(0, 5))) || r.legs[k - 1]) : null;
      const base = {trip_id:tid, position:k, place:s.place.slice(0, 80), country:(g.country || s.country || '').slice(0, 60) || null, lat:g.lat ?? null, lon:g.lon ?? null, nights:s.nights, notes:s.highlight || null};
      if (k === 0) return {...base, leg_from:P.arrive === 'train' ? 'Oslo' : 'Oslo', leg_mode:P.arrive === 'train' ? 'train' : 'flight', leg_notes:(r.arrive_by || '').slice(0, 500) || null};
      return {...base, leg_from:r.stops[k - 1].place.slice(0, 80), leg_mode:'train', leg_minutes:leg && Number.isFinite(leg.minutes) ? Math.round(leg.minutes) : null, leg_changes:leg && Number.isFinite(leg.changes) ? leg.changes : null,
        leg_operator:leg && leg.trains ? leg.trains.slice(0, 120) : null, leg_reservation:!!(leg && leg.reservation), leg_cost:leg && Number.isFinite(leg.reservation_eur) ? Math.round(leg.reservation_eur) : null,
        leg_cover:P.pass === 'none' ? null : 'yes', leg_cover_note:P.pass === 'none' ? null : 'Planned as an Interrail-covered train. Check when you book.', leg_pass_day:P.pass !== 'none', leg_notes:leg && leg.notes ? leg.notes.slice(0, 500) : null, leg_source:'plan'}; });
    await q(sb.from('trip_stops').insert(rows)); }, 'Trip created');
  if (ok) { S.tripId = tid; store.set('hjem.trip', tid); closeSheet(); await Promise.all([load('trips'), load('trip_stops')]); window.scrollTo({top:0, behavior:'smooth'}); }
  else if (btn) { btn.disabled = false; btn.textContent = 'Use this route'; } }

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
  if (!trip) { box.innerHTML = `<div class="empty glass"><p style="margin:0 0 12px">Plan a family trip together: stops, train times, where to stay and what to do.</p><div class="acts" style="justify-content:center"><button class="btn" data-tp="planner">Plan it for me</button><button class="btn ghost" data-tp="newTrip">Start from scratch</button></div></div>` + ideasCard(); return; }
  if (S.tripId !== trip.id) { S.tripId = trip.id; store.set('hjem.trip', trip.id); }
  const sd = stopDates(trip), used = passUsed(trip), pct = trip.pass_days ? Math.min(100, Math.round(used / trip.pass_days * 100)) : 0, over = used > trip.pass_days;
  const chips = S.trips.length > 1 ? `<div class="chips" style="margin-bottom:12px">${S.trips.map(t => `<button class="chip ${t.id === trip.id ? 'on' : ''}" data-tripsel="${esc(t.id)}">${esc(t.title)}</button>`).join('')}<button class="chip" data-tp="newTrip">+ New</button></div>` : '';
  const pr = tripPrefs(trip);
  let h = chips + `<div class="card glass trip-hd"><div class="row2" style="align-items:flex-start"><div class="grow"><h2 style="margin:0 0 4px">${esc(trip.title)}</h2>
    <div class="mute small">${esc(rangeTxt(trip.start_date, tripEnd(trip)))}${trip.start_date && daysTo(trip.start_date) > 0 ? ' · ' + daysTo(trip.start_date) + ' days to go' : ''}</div></div>
    <button class="btn ghost sm" data-tp="editTrip">Edit</button></div>
    ${trip.pass_days ? `<div class="pass"><div class="row2"><span class="small"><b>Interrail travel days</b></span><span class="small ${over ? 'bad' : ''}" style="margin-left:auto"><b>${used} of ${trip.pass_days} used</b></span></div>
    <div class="meter" role="img" aria-label="${used} of ${trip.pass_days} travel days used"><i style="width:${pct}%" class="${over ? 'over' : ''}"></i></div>
    ${over ? '<p class="small bad" style="margin:6px 0 0">More travel days planned than your pass has. Pay for a short hop instead, or drop one.</p>' : ''}</div>` : ''}
    <p class="mute small" style="margin:10px 0 0">${pr.trainOnly ? '<b>Train only</b> · ' : ''}${pr.pass ? esc(PASSES[pr.pass] || '') + (pr.pass === 'one' && pr.passCountry ? ' (' + esc(pr.passCountry) + ')' : '') + ' · ' : ''}Longest ride ${esc(durTxt(trip.max_ride_min))}${trip.kids ? ' · Travelling with ' + esc(trip.kids) : ''}</p>
    <div class="acts" style="margin-bottom:0"><button class="btn ghost sm" data-tp="planner">Get route ideas</button>${S.trips.length < 2 ? '<button class="btn ghost sm" data-tp="newTrip">New trip</button>' : ''}</div></div>`;
  h += ideasCard();
  h += costsCard(trip);
  h += '<ol class="tl">' + sd.map(x => { const s = x.s, it = itemsAt(s.id), hot = it.filter(i => i.kind === 'hotel'), booked = hot.find(i => i.status === 'booked'), todo = it.filter(i => i.kind !== 'hotel');
    const from = x.prev ? x.prev.place : (s.leg_from || 'Home'), flags = legFlags(x, trip);
    const legLine = s.leg_mode ? [s.leg_depart && s.leg_arrive ? s.leg_depart + '–' + s.leg_arrive : '', durTxt(s.leg_minutes), s.leg_changes === 0 ? 'direct' : s.leg_changes ? s.leg_changes + (s.leg_changes === 1 ? ' change' : ' changes') : '', s.leg_operator].filter(Boolean).join(' · ') : (x.prev ? 'Tap to find trains' : 'How you get there');
    return `<li><button class="leg" data-tp="leg" data-id="${esc(s.id)}" aria-label="Travel from ${esc(from)} to ${esc(s.place)}">${micon(s.leg_mode || (x.prev ? 'train' : 'flight'))}<span class="grow"><span class="small"><b>${esc(from)} → ${esc(s.place)}</b>${x.arrive ? ' · ' + esc(fmtD(x.arrive, {weekday:'short', day:'numeric', month:'short'})) : ''}</span><br>
      <span class="small ${s.leg_mode ? '' : 'lk'}">${esc(legLine)}</span>
      ${(coverTag(s) || s.leg_pass_day || s.leg_booked || flags.length) ? `<span class="tags">${coverTag(s)}${s.leg_pass_day ? '<span class="tag">Pass day</span>' : ''}${s.leg_booked ? '<span class="tag st-going">Booked</span>' : ''}${flags.map(([k, t]) => `<span class="tag flag ${k}">${esc(t)}</span>`).join('')}</span>` : ''}</span></button></li>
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
  <label>Pass<select name="ptype">${Object.entries(PASSES).map(([k, l]) => `<option value="${k}" ${(tripPrefs(t).pass || 'global') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label class="row switch"><input type="checkbox" name="tonly" ${!t || tripPrefs(t).trainOnly !== false ? 'checked' : ''}> Train only: flag buses and lines the pass doesn’t cover</label>
  <button class="btn">${t ? 'Save' : 'Create trip'}</button>${t ? '<button type="button" class="btn ghost" data-tp="delTrip">Delete trip</button>' : ''}</form>`, b => {
  $('#fTrip', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
    const d = {title:String(f.get('title')).trim(), start_date:f.get('start') || null, pass_days:Number(f.get('pass')) || 0, max_ride_min:Number(f.get('max')) || 270, kids:String(f.get('kids') || '').trim() || null,
      prefs:{...tripPrefs(t), pass:f.get('ptype') || 'global', trainOnly:!!f.get('tonly')}};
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
  const cs = S.tsug && S.tsug.id === id && S.tsug.kind === 'coverage' ? S.tsug : null;
  const covRes = !cs ? '' : cs.busy ? '<div class="empty glass"><span class="spin"></span> Checking Interrail coverage…</div>' : cs.error ? `<div class="empty glass">${esc(cs.error)}</div>`
    : `<div class="empty glass" style="text-align:left">${cs.cover && COV[cs.cover] ? `<span class="tag cov ${COV[cs.cover][0]}">${esc(COV[cs.cover][1])}</span><br>` : ''}<span class="small">${esc(cs.note || '')}</span>${cs.alternative ? `<br><span class="small"><b>Covered alternative:</b> ${esc(cs.alternative)}</span>` : ''}${cs.price_eur ? `<br><span class="small">About ${esc(money(cs.price_eur))} for the family</span>` : ''}<br><span class="mute small">Filled in below. Save to keep it.</span></div>`;
  const res = !sug ? '' : sug.busy ? `<div class="empty glass"><span class="spin"></span> Looking up connections…</div>` : sug.error ? `<div class="empty glass">${esc(sug.error)}</div>`
    : `<div class="sug"><p class="mute small" style="margin:0 0 6px">${sug.source === 'live' ? (sug.basedOn ? `Timetables for ${esc(fmtD(x.arrive || sug.basedOn, {month:'long', year:'numeric'}))} aren’t published yet. These are times from a ${esc(fmtD(sug.basedOn, {weekday:'long', day:'numeric', month:'short'}))}, so treat them as typical.` : 'Timetable from Transitous.') : 'Found on the web, so treat as typical times.'}${sug.tip ? ' ' + esc(sug.tip) : ''}</p>
      ${sug.list.length ? sug.list.map((o, i) => { const lim = o.minutes > trip.max_ride_min; return `<div class="item glass"><span class="grow"><span class="ttl">${esc(o.depart && o.arrive ? o.depart + '–' + o.arrive : MODES[o.mode] || 'Train')}</span> <span class="small ${lim ? 'bad' : ''}"><b>${esc(durTxt(o.minutes))}</b></span><br>
        <span class="mute small">${esc([o.changes === 0 ? 'Direct' : o.changes + (o.changes === 1 ? ' change' : ' changes'), o.trains || o.operator].filter(Boolean).join(' · '))}</span>
        ${o.cover && COV[o.cover] ? `<br><span class="tag cov ${COV[o.cover][0]}">${esc(COV[o.cover][1])}</span>` : ''}
        ${o.notes || o.cover_note || o.reservation ? `<br><span class="small">${esc([o.cover_note, o.reservation ? 'Reservation needed' : '', o.notes].filter(Boolean).join(' · '))}</span>` : ''}</span>
        <button class="btn sm" data-tuse="${i}">Use</button></div>`; }).join('') : '<p class="mute small">No connections found for that day.</p>'}</div>`;
  sheet(`<h3>${esc(from || 'Getting there')} → ${esc(s.place)}</h3><p class="mute" style="margin:-8px 0 10px">${x.arrive ? esc(fmtD(x.arrive, {weekday:'long', day:'numeric', month:'long', year:'numeric'})) : 'Set the trip’s first day to get dates'}</p>
  ${x.prev ? `<button class="btn" data-tfind="trains" style="width:100%" ${sug && sug.busy ? 'disabled' : ''}>Find trains and buses</button>${res}` : ''}
  <form class="form" id="fLeg" style="margin-top:14px">${x.prev ? '' : `<label>Coming from<input name="from" maxlength="80" value="${esc(s.leg_from || 'Oslo')}"></label>`}
  <div class="chips" role="radiogroup" aria-label="How you travel">${Object.entries(MODES).map(([k, l]) => `<button type="button" class="chip ${k === mode ? 'on' : ''}" data-lmode="${k}" role="radio" aria-checked="${k === mode}">${l}</button>`).join('')}</div>
  <div class="two"><label>Leaves<input type="time" name="dep" value="${esc(s.leg_depart || '')}"></label><label>Arrives<input type="time" name="arr" value="${esc(s.leg_arrive || '')}"></label></div>
  <div class="two"><label>Ride time (minutes)<input type="number" name="min" min="0" max="2880" value="${esc(s.leg_minutes ?? '')}" placeholder="Auto"></label><label>Changes<input type="number" name="ch" min="0" max="10" value="${esc(s.leg_changes ?? '')}"></label></div>
  <label>Train, bus or operator<input name="op" maxlength="120" value="${esc(s.leg_operator || '')}" placeholder="e.g. Renfe Alvia"></label>
  <fieldset class="covf"><legend>Interrail coverage</legend><div class="chips" role="radiogroup" aria-label="Interrail coverage">${[['yes', 'Covered'], ['partly', 'Partly'], ['no', 'Not covered'], ['', 'Not checked']].map(([k, l]) => `<button type="button" class="chip ${(s.leg_cover || '') === k ? 'on' : ''}" data-lcov="${k}" role="radio" aria-checked="${(s.leg_cover || '') === k}">${l}</button>`).join('')}</div>
  <button type="button" class="btn ghost sm" data-tfind="coverage" style="margin-top:8px" ${S.tsug && S.tsug.busy ? 'disabled' : ''}>Check coverage for me</button>${covRes}
  <label>Why<input name="cn" maxlength="300" value="${esc(s.leg_cover_note || '')}" placeholder="e.g. Euskotren isn’t part of Interrail"></label>
  <label>Extra cost for the family (${cur()})<input name="cost" type="number" inputmode="decimal" min="0" step="1" value="${s.leg_cost !== null && s.leg_cost !== undefined ? Math.round(toCur(s.leg_cost)) : ''}" placeholder="Tickets if not covered, or reservation fees"></label></fieldset>
  <label class="row"><input type="checkbox" name="pass" ${s.leg_pass_day ? 'checked' : ''}> Uses an Interrail travel day</label>
  <label class="row"><input type="checkbox" name="res" ${s.leg_reservation ? 'checked' : ''}> Needs a seat reservation</label>
  <label class="row"><input type="checkbox" name="bk" ${s.leg_booked ? 'checked' : ''}> Booked</label>
  <p class="mute small" style="margin:0" id="modeNote"></p>
  <label>Notes<input name="n" maxlength="500" value="${esc(s.leg_notes || '')}" placeholder="e.g. change at Hendaye, buy Euskotren tickets at the machine"></label>
  <button class="btn">Save</button></form>`, b => {
  let m = mode; const note = () => { $('#modeNote', b).textContent = m === 'bus' || m === 'local' ? 'Interrail passes usually don’t cover buses or local lines like Euskotren. Short local tickets are cheap, so save your pass days for longer rides.' : m === 'flight' ? 'Flights aren’t covered by the pass.' : ''; };
  let cov = cs && !cs.busy && cs.cover ? cs.cover : (s.leg_cover || '');
  b.querySelectorAll('[data-lcov]').forEach(c => { if (c.dataset.lcov === cov) { b.querySelectorAll('[data-lcov]').forEach(y => { y.classList.toggle('on', y === c); y.setAttribute('aria-checked', y === c); }); }
    c.onclick = () => { cov = c.dataset.lcov; b.querySelectorAll('[data-lcov]').forEach(y => { y.classList.toggle('on', y === c); y.setAttribute('aria-checked', y === c); }); }; });
  if (cs && !cs.busy && !cs.error) { const f = $('#fLeg', b); if (cs.note && !f.cn.value) f.cn.value = cs.note.slice(0, 300); if (cs.price_eur && !f.cost.value) f.cost.value = Math.round(toCur(cs.price_eur)); if (cs.reservation) f.res.checked = true; if (cs.cover === 'no') f.pass.checked = false; }
  b.querySelectorAll('[data-lmode]').forEach(c => c.onclick = () => { m = c.dataset.lmode; b.querySelectorAll('[data-lmode]').forEach(y => { y.classList.toggle('on', y === c); y.setAttribute('aria-checked', y === c); }); note(); }); note();
  $('#fLeg', b).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), dep = f.get('dep') || null, arr = f.get('arr') || null;
    let min = f.get('min') === '' ? null : Number(f.get('min'));
    if (min === null && dep && arr) { const [a1, a2] = dep.split(':').map(Number), [b1, b2] = arr.split(':').map(Number); min = ((b1 * 60 + b2) - (a1 * 60 + a2) + 1440) % 1440; }
    const d = {leg_mode:m, leg_depart:dep, leg_arrive:arr, leg_minutes:min, leg_changes:f.get('ch') === '' ? null : Number(f.get('ch')), leg_operator:String(f.get('op') || '').trim() || null,
      leg_pass_day:!!f.get('pass') && !['flight', 'car'].includes(m), leg_reservation:!!f.get('res'), leg_booked:!!f.get('bk'), leg_notes:String(f.get('n') || '').trim() || null,
      leg_from:x.prev ? x.prev.place : String(f.get('from') || '').trim() || null,
      leg_cover:cov || null, leg_cover_note:String(f.get('cn') || '').trim() || null, leg_cost:f.get('cost') === '' || f.get('cost') === null ? null : Math.max(0, Math.round(fromCur(Number(f.get('cost')) || 0)))};
    if (d.leg_cover === 'no') d.leg_pass_day = false;
    if (await w(() => q(sb.from('trip_stops').update(d).eq('id', id)), 'Ride saved')) { S.tsug = null; closeSheet(); load('trip_stops'); } }; }); }

async function tripFind(kind){ const trip = tripOf(), id = S.tsheet && S.tsheet.id, x = trip && stopDates(trip).find(y => y.s.id === id); if (!x) return;
  const when = x.arrive ? fmtD(x.arrive, {day:'numeric', month:'long', year:'numeric'}) : 'the trip';
  if (kind !== 'coverage') { S.tsug = {id, kind, busy:true, list:[]}; kind === 'trains' ? legSheet(id) : stopSheet(id); }
  const ll = s => s && s.lat !== null && s.lat !== undefined ? s.lat + ',' + s.lon : undefined;
  if (kind === 'coverage') { S.tsug = {id, kind, busy:true}; legSheet(id);
    try { const {data, error} = await sb.functions.invoke('trip', {body:{action:'coverage', from:x.prev ? x.prev.place : (x.s.leg_from || 'Oslo'), to:x.s.place, mode:MODES[x.s.leg_mode] || '', operator:x.s.leg_operator || '', kids:trip.kids || ''}}); if (error) throw error;
      S.tsug = {id, kind, busy:false, ...data}; } catch (e) { console.warn(e); S.tsug = {id, kind, busy:false, error:'Couldn’t check right now. Try again in a minute.'}; }
    if (S.tsheet && S.tsheet.id === id && mySheetOpen()) legSheet(id); return; }
  const body = kind === 'trains' ? {action:'trains', from:x.prev.place, to:x.s.place, date:x.arrive || addDays(tkey(), 30), fromLL:ll(x.prev), toLL:ll(x.s), trainOnly:!!tripPrefs(trip).trainOnly}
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
  if (D.puse !== undefined) return useRoute(+D.puse);
  if (D.psave !== undefined) return saveIdea(+D.psave);
  if (D.idea) return ideaSheet(D.idea);
  if (D.ilike) return likeIdea(D.ilike);
  if (D.iuse) return useRoute(null, D.iuse);
  if (D.idel) { const x = S.ideas.find(i => i.id === D.idel); if (x && confirm('Remove the idea “' + x.title + '” for everyone?') && await w(() => q(sb.from('trip_ideas').delete().eq('id', x.id)), 'Idea removed')) { S.ideas = S.ideas.filter(i => i.id !== x.id); closeSheet(); schedule(); } return; }
  if (D.tcur) { store.set('hjem.cur', D.tcur); schedule(); return; }
  if (D.tbud) { const b = S.budgets.find(x => x.id === D.tbud); if (b) { S.bdraft = {id:b.id, name:b.name, items:JSON.parse(JSON.stringify(b.items || []))}; budgetSheet(); } return; }
  if (D.bdel !== undefined) { S.bdraft.items.splice(+D.bdel, 1); budgetSheet(); return; }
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
      leg_pass_day:o.pass_valid === false || o.cover === 'no' || o.mode === 'bus' ? false : undefined, leg_cover:o.cover || null, leg_cover_note:o.cover_note ? String(o.cover_note).slice(0, 300) : null,
      leg_cost:Number.isFinite(o.price_eur) && o.price_eur !== null ? Math.round(o.price_eur) : undefined, leg_from:(stopDates(tripOf()).find(y => y.s.id === id) || {}).prev?.place || null};
    if (d.leg_pass_day === undefined) delete d.leg_pass_day; if (d.leg_cost === undefined) delete d.leg_cost;
    if (await w(() => q(sb.from('trip_stops').update(d).eq('id', id)), 'Ride added')) { await load('trip_stops'); legSheet(id); } return; }
  if (D.tmove) { const trip = tripOf(), st = stopsOf(trip.id), i = st.findIndex(s => s.id === S.tsheet.id), j = i + Number(D.tmove); if (i < 0 || j < 0 || j >= st.length) return;
    const a = st[i], b = st[j]; if (await w(async () => { await q(sb.from('trip_stops').update({position:b.position === a.position ? a.position + Number(D.tmove) : b.position}).eq('id', a.id)); await q(sb.from('trip_stops').update({position:a.position}).eq('id', b.id)); }, 'Moved')) { await load('trip_stops'); stopSheet(a.id); } return; }
  switch (D.tp) {
    case 'newTrip': tripForm(); break; case 'editTrip': tripForm(tripOf().id); break; case 'addStop': stopForm(); break;
    case 'stop': S.tsug = S.tsug && S.tsug.id === D.id ? S.tsug : null; stopSheet(D.id); break;
    case 'leg': S.tsug = S.tsug && S.tsug.id === D.id ? S.tsug : null; legSheet(D.id); break;
    case 'backStop': stopSheet(S.tsheet.id); break;
    case 'toCal': tripsToCal(); break;
    case 'newBudget': { const bs = budgetsOf(tripOf().id), last = bs[bs.length - 1]; S.bdraft = {id:null, name:'', items:last ? JSON.parse(JSON.stringify(last.items || [])) : []}; budgetSheet(); break; }
    case 'fillCosts': fillCosts(); break; case 'addLine': addLineForm(); break; case 'backBudget': budgetSheet(); break;
    case 'saveAsNew': { const n = $('#fBud input[name=n]'); if (n) S.bdraft.name = n.value.trim(); saveBudget(true); break; }
    case 'delBudget': { const d = S.bdraft; if (d && d.id && confirm('Delete the estimate “' + d.name + '”?') && await w(() => q(sb.from('trip_budgets').delete().eq('id', d.id)), 'Estimate deleted')) { closeSheet(); load('trip_budgets'); } break; }
    case 'compare': compareSheet(); break;
    case 'planner': S.plan = S.plan || planDefaults(); plannerSheet(); break;
    case 'delStop': { const s = S.stops.find(x => x.id === S.tsheet.id); if (s && confirm('Remove ' + s.place + ' and everything saved for it?') && await w(() => q(sb.from('trip_stops').delete().eq('id', s.id)), 'Stop removed')) { closeSheet(); load('trip_stops'); load('trip_items'); } break; }
    case 'delTrip': { const tr = tripOf(); if (tr && confirm('Delete “' + tr.title + '” for everyone?') && await w(() => q(sb.from('trips').delete().eq('id', tr.id)), 'Trip deleted')) { S.tripId = null; closeSheet(); load('trips'); load('trip_stops'); load('trip_items'); } break; } } });

// Start once the app has signed someone in
function boot(){ const s = session(), gate = $('#gate');
  if (!s || !s.access_token || !gate || !gate.hidden) { setTimeout(boot, 600); return; }
  started = true; loadAll();
  const ch = sb.channel('hjem-trips'); ['trips', 'trip_stops', 'trip_items', 'trip_budgets', 'trip_ideas'].forEach(t => ch.on('postgres_changes', {event:'*', schema:'public', table:t}, () => { clearTimeout(boot['t' + t]); boot['t' + t] = setTimeout(() => load(t), 250); }));
  ch.subscribe();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadAll(); });
  window.addEventListener('hashchange', schedule); }
boot();
})();
