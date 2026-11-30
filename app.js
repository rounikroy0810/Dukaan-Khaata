// Dukaan Khata - voice-first ledger + stock. No backend, no API keys. Data lives in localStorage.
const $ = s => document.querySelector(s);
const KEY = 'dukaan-khata-v1', SKEY = 'dukaan-stock-v1', SLKEY = 'dukaan-sales-v1', DAY = 86400000, LOW = 10;
const NUMW = {ek:1,do:2,teen:3,char:4,paanch:5,chhe:6,saat:7,aath:8,nau:9,das:10,bees:20,pachas:50,sau:100,hazaar:1000};
const UNITS = 'kg|kgs|kilo|packet|packets|litre|ltr|pcs|piece';
let pending = null, entries = load(KEY, seed, Array.isArray), stock = load(SKEY, seedStock, d => d && !Array.isArray(d)), sales = load(SLKEY, () => [], Array.isArray);

function load(k, fallback, ok) { try { const d = JSON.parse(localStorage.getItem(k)); if (ok(d)) return d; } catch (e) {} return fallback(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(entries)); localStorage.setItem(SKEY, JSON.stringify(stock)); localStorage.setItem(SLKEY, JSON.stringify(sales)); } catch (e) {} }
function seed() {
  const n = Date.now(), e = (name, amt, d, note) => ({id: Math.random().toString(36).slice(2), name, amt, ts: n - d * DAY, note});
  return [e('Ramesh',1000,40,'udhaar'), e('Ramesh',200,2,'udhaar'), e('Sita',800,5,'udhaar'), e('Sita',-500,1,'wapas'),
    e('Mohan',1500,45,'udhaar'), e('Geeta',300,3,'udhaar'), e('Imran',600,35,'udhaar'), e('Pooja',250,0,'udhaar')];
}
function seedStock() {
  const i = (unit, qty, price, per = 1) => ({unit, qty, price, per});
  return {chawal: i('kg',40,50), 'bhajan atta': i('kg',25,340,10), tel: i('ltr',20,140), biscuit: i('packet',60,10),
    dal: i('kg',15,120), cheeni: i('kg',30,45), namak: i('packet',25,25), sabun: i('pcs',40,35), doodh: i('ltr',12,60)};
}
const rs = n => '₹' + Math.abs(n).toLocaleString('en-IN');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const title = s => s.replace(/\b\w/g, c => c.toUpperCase());
const names = () => [...new Set([...entries, ...sales].map(e => e.name))];
const bal = n => entries.filter(e => e.name === n).reduce((a, e) => a + e.amt, 0);
const unitPrice = it => it.per ? it.price / it.per : it.price;
const priceText = it => rs(it.price) + '/' + (it.per > 1 ? it.per + ' ' : '') + it.unit;

// ---- parsing ----
function amount(t) {
  const m = t.match(/\d+/); if (m) return +m[0];
  let total = 0, cur = 0;
  for (const w of t.split(' ')) {
    const n = NUMW[w]; if (n === undefined) continue;
    if (n >= 100) { total += (cur || 1) * n; cur = 0; } else cur += n;
  }
  return total + cur;
}
function pickName(raw) {                      // returns {name, isNew} or {options:[...]}
  const q = raw.toLowerCase(), all = names();
  const exact = all.find(n => n.toLowerCase() === q); if (exact) return {name: exact};
  const part = all.filter(n => n.toLowerCase().startsWith(q.slice(0, 3)) && q.length >= 3);
  if (part.length > 1) return {options: part};
  if (part.length === 1) return {name: part[0]};
  return {name: cap(raw), isNew: true};
}
function findItem(q) {                        // returns {key, isNew} or {options:[...]}
  const keys = Object.keys(stock); if (keys.includes(q)) return {key: q};
  const m = keys.filter(k => k.includes(q) || q.includes(k));
  if (m.length > 1) return {options: m};
  return m.length ? {key: m[0]} : {key: q, isNew: true};
}
function aliases() {                          // full item names, plus a single word if it points to only one item ("atta" -> "bhajan atta")
  const keys = Object.keys(stock), cnt = {};
  keys.forEach(k => new Set(k.split(' ')).forEach(w => cnt[w] = (cnt[w] || 0) + 1));
  const out = [];
  keys.forEach(k => { out.push([k, k]); k.split(' ').forEach(w => { if (w.length >= 3 && cnt[w] === 1 && w !== k) out.push([w, k]); }); });
  return out.sort((a, b) => b[0].length - a[0].length);
}
function parseBill(t) {                       // items come from the stock list; rate x quantity is calculated automatically
  const items = [], sold = []; let total = 0;
  for (const [al, k] of aliases()) {
    if (sold.some(x => x.key === k)) continue;
    const m = t.match(new RegExp('(?:(\\d+|ek|do|teen|char|paanch|das|bees|pachas)\\s*(?:' + UNITS + ')?\\s*)?\\b' + al + '\\b')); if (!m) continue;
    const q = m[1] ? (+m[1] || NUMW[m[1]]) : 1; t = t.replace(m[0], ' ');
    total += q * unitPrice(stock[k]); items.push(q + ' ' + stock[k].unit + ' ' + k); sold.push({key: k, q});
  }
  return {items, sold, total: Math.round(total), rest: t};
}
const nameOf = t => { const m = t.match(/^(.+?)\s+(?:ka|ki|ke)\s/); return m ? m[1].trim() : null; };
function unitOf(t) {
  const u = (t.match(new RegExp('\\b(' + UNITS + ')\\b')) || [])[1] || 'kg';
  return /^(litre|ltr)$/.test(u) ? 'ltr' : /^packets?$/.test(u) ? 'packet' : /^(pcs|piece)$/.test(u) ? 'pcs' : 'kg';
}

const fmtDate = ts => new Date(ts).toLocaleString('en-IN', {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});
const saleLine = (x, showName = true) => (showName ? x.name + ': ' : '') + fmtDate(x.ts) + ', ' + x.items.join(', ') + ', ' + rs(x.amt) + ' (' + (x.mode === 'cash' ? 'nagad' : 'udhaar') + ')';
const uid = () => Math.random().toString(36).slice(2);
function todaySales() {
  const st = new Date().setHours(0, 0, 0, 0), d = sales.filter(x => x.ts >= st), sum = f => d.filter(f).reduce((a, x) => a + x.amt, 0);
  return {total: sum(() => true), cash: sum(x => x.mode === 'cash'), udhaar: sum(x => x.mode === 'udhaar')};
}
function doRename(kind, from, to) {
  if (kind === 'item') { stock[to] = stock[from]; delete stock[from]; return title(from) + ' ka naam ab ' + title(to) + ' hai.'; }
  entries.forEach(e => { if (e.name === from) e.name = to; });
  sales.forEach(x => { if (x.name === from) x.name = to; });
  return from + ' ka naam ab ' + to + ' hai.';
}

// ---- UI helpers ----
function say(text, err) {
  const m = $('#msg'); m.textContent = text; m.hidden = false; m.className = 'card' + (err ? ' err' : '');
  if ('speechSynthesis' in window && !err) { const u = new SpeechSynthesisUtterance(text); u.lang = 'hi-IN'; speechSynthesis.cancel(); speechSynthesis.speak(u); }
}
function showConfirm() {
  $('#cq').textContent = pending.q || (pending.name + ', ' + rs(pending.amt) + (pending.amt > 0 ? ' udhaar' : ' wapas') + '. Save karun?');
  $('#confirm').hidden = false; $('#msg').hidden = true;
}
function clearPending() { pending = null; $('#confirm').hidden = true; }
function commit() {
  if (!pending) return;
  const p = pending; let msg;
  if (p.kind === 'convert') {
    const sale = sales.find(x => x.id === p.sid);
    if (sale) { sale.mode = 'udhaar'; sale.name = p.name; entries.push({id: uid(), name: p.name, amt: sale.amt, ts: Date.now(), note: 'kharida: ' + sale.items.join(', '), sid: sale.id}); }
    msg = 'Ho gaya. ' + p.name + ' ka ' + rs(bal(p.name)) + ' baaki hai.';
  } else if (p.kind === 'rename') msg = doRename(p.target, p.from, p.to);
  else if (p.kind === 'stock') {
    const it = stock[p.key] || (stock[p.key] = {unit: p.unit, qty: 0, price: 0, per: 1}); it.qty += p.qty;
    msg = title(p.key) + ' ka stock ab ' + it.qty + ' ' + it.unit + ' hai.';
  } else if (p.kind === 'price') {
    const it = stock[p.key] || (stock[p.key] = {unit: p.unit, qty: 0, price: 0, per: 1}); it.price = p.price; it.per = p.per; it.upd = Date.now();
    msg = title(p.key) + ' ka rate ' + priceText(it) + ' ho gaya.';
  } else {
    const ts = Date.now(), sid = p.sold ? uid() : undefined;
    if (p.mode !== 'cash') entries.push({id: uid(), name: p.name, amt: p.amt, ts, note: p.note || '', sid});
    if (p.sold) sales.push({id: sid, ts, name: p.name, amt: p.amt, items: p.items, sold: p.sold, mode: p.mode || 'udhaar'});
    (p.sold || []).forEach(x => { if (stock[x.key]) stock[x.key].qty = Math.max(0, stock[x.key].qty - x.q); });
    msg = p.mode === 'cash' ? 'Ho gaya. ' + p.name + ' ki ' + rs(p.amt) + ' ki nagad bikri add ho gayi. Aaj ki kul bikri ' + rs(todaySales().total) + '.'
      : 'Ho gaya. ' + p.name + ' ka ' + rs(bal(p.name)) + ' baaki hai.';
  }
  save(); clearPending(); render(); say(msg);
}

// ---- main handler ----
function handle(raw) {
  const t = raw.toLowerCase().replace(/[?₹,.!]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return say('Kuch sunai nahi diya, dobara bolein', true);
  if (pending && /^(nahi|nahin|no)\b/.test(t)) {
    const a = amount(t), f = {entry: 'amt', stock: 'qty', price: 'price'}[pending.kind || 'entry'];
    if (a && f) { pending[f] = f === 'amt' ? Math.sign(pending.amt) * a : a; pending.q = pending.kind ? pending.q.replace(/\d+/, a) : undefined; return showConfirm(); }
    clearPending(); return say('Theek hai, cancel kar diya');
  }
  if (pending && /^(haan|han|ha|yes)\b/.test(t)) return commit();
  if (/\bhata(o)?\b|\bundo\b/.test(t)) {
    const le = entries[entries.length - 1], ls = sales[sales.length - 1];
    if (ls && (!le || ls.ts >= le.ts)) {                // undo the last sale (cash or udhaar) and put stock back
      sales.pop(); ls.sold.forEach(x => { if (stock[x.key]) stock[x.key].qty += x.q; });
      if (ls.mode === 'udhaar') entries = entries.filter(e => e.sid !== ls.id);
      save(); render(); return say(ls.name + ' ki ' + rs(ls.amt) + ' ki bikri hata di');
    }
    const last = entries.pop(); if (!last) return say('Hatane ke liye koi entry nahi', true);
    const sl = last.sid && sales.find(x => x.id === last.sid); if (sl) sl.mode = 'cash';
    save(); render(); return say(last.name + ' ki ' + rs(last.amt) + ' wali entry hata di');
  }
  if (/din se|nahi diya|overdue/.test(t)) return say(overdueText());
  if (/aaj ka hisaab|summary|hisaab batao/.test(t)) return say(summaryText());
  // rename, e.g. "bhajan atta ka naam badal ke premium atta kar do" (works for stock items and customers)
  if (/naam/.test(t) && /badal|badlo|change|rename/.test(t)) {
    const m = t.match(/^(?:(customer|grahak)\s+)?(.+?)\s+(?:ka|ki|ke)\s+naam\s+(.*)$/);
    const to0 = m && m[3].replace(/\b(badal|badalke|badalkar|badlo|change|karke|krke|kar|kr|do|dijiye|rakh|rakho|karo|rename|ab|ko|me|mein|se|ki|ka|ke|naam)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!m || !to0) return say('Samajh nahi aaya. Aise bolein: "Bhajan atta ka naam badal ke Premium atta kar do"', true);
    const fi = findItem(m[2]), ci = pickName(m[2]);
    const asItem = !m[1] && !fi.isNew && !fi.options, asCust = !asItem && !ci.isNew && !ci.options;
    if (!asItem && !asCust) return say(m[2] + ' naam ka item ya customer nahi mila', true);
    const from = asItem ? fi.key : ci.name, to = asItem ? to0 : title(to0);
    if (from.toLowerCase() === to.toLowerCase()) return say('Naam pehle se wahi hai', true);
    if (asItem && stock[to]) return say(title(to) + ' naam ka item pehle se hai', true);
    pending = {kind: 'rename', target: asItem ? 'item' : 'customer', from, to};
    pending.q = (asItem ? 'Item ' + title(from) + ' ka naam badalke ' + title(to) : 'Customer ' + from + ' ka naam badalke ' + to) +
      (!asItem && names().includes(to) ? ' (khata judd jayega)' : '') + ' karun?'; return showConfirm();
  }
  // stock: price update, e.g. "bhajan atta ka price update kar do 370 for 10 kg"
  if (/price|rate|daam/.test(t) && /\d/.test(t) && /update|kr do|kar do|badal|set/.test(t)) {
    const nm = nameOf(t); if (!nm) return say('Samajh nahi aaya. Aise bolein: "Bhajan atta ka price update kar do 370 for 10 kg"', true);
    const f = findItem(nm); if (f.options) return say('Kaun sa? ' + f.options.join(' ya '), true);
    const rest = t.slice(t.search(/price|rate|daam/)), m = rest.match(/(\d+)\s*(?:rs|rupaye|rupees)?\s*(?:for|per|me|mein)\s*(\d+)?/);
    const price = m ? +m[1] : +rest.match(/\d+/)[0], per = m && m[2] ? +m[2] : 1, unit = unitOf(rest);
    pending = {kind: 'price', key: f.key, price, per, unit: (stock[f.key] || {}).unit || unit};
    pending.q = (f.isNew ? 'Naya item hai. ' : '') + title(f.key) + ' ka rate ' + rs(price) + ' per ' + (per > 1 ? per + ' ' : '') + pending.unit + '. Save karun?'; return showConfirm();
  }
  // stock: rate question, e.g. "chawal ka rate kya hai" or "bhajan atta 1 kg ka rate kitna hai" (answers from the last saved rate)
  if (/rate|price|daam|dam|bhav/.test(t) && /kitna|kya|batao|bata/.test(t)) {
    const qm = t.match(new RegExp('(\\d+)\\s*(?:' + UNITS + ')'));
    const nm = t.replace(new RegExp('\\d+\\s*(?:' + UNITS + ')?', 'g'), ' ').replace(/\b(ka|ki|ke|rate|price|daam|dam|bhav|kitna|kya|hai|batao|bata|ye|yeh|per|ek)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!nm) return say('Kis item ka rate? Jaise: "Chawal ka rate kitna hai"', true);
    const f = findItem(nm); if (f.options) return say('Kaun sa? ' + f.options.join(' ya '), true);
    if (f.isNew) return say(nm + ' stock list me nahi hai', true);
    const it = stock[f.key], q = qm ? +qm[1] : 1;
    if (!it.price) return say(title(f.key) + ' ka rate abhi set nahi hai. Bolein: "' + title(f.key) + ' ka price update kar do 50 for 1 kg"', true);
    const total = Math.round(q * unitPrice(it) * 100) / 100;
    return say(title(f.key) + ' ' + q + ' ' + it.unit + ' ka rate ' + rs(total) + ' hai (saved rate ' + priceText(it) + (it.upd ? ', update: ' + new Date(it.upd).toLocaleDateString('en-IN') : '') + ').');
  }
  // stock: list all items, or check if an item exists, e.g. "chawal stock me hai kya"
  if (/kya kya|saare items|sab items|item list|all items/.test(t) && !/kharid|liya/.test(t)) return say('Stock me ye items hain: ' + Object.keys(stock).map(title).join(', ') + '.');
  if (/hai kya|hai ya nahi|hai na|available|stock (me|mein) (hai|nahi)/.test(t) && !/aaya/.test(t)) {
    const nm = t.replace(/\b(stock|me|mein|hai|kya|ya|nahi|na|available|inventory|item|check|karo|kr|kar|do|ke|ka|ki|ye|yeh|dukaan|mere|mera|meri)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!nm) return say('Kis item ke baare me? Jaise: "Chawal stock me hai kya"', true);
    const f = findItem(nm); if (f.options) return say('Stock me ye milte-julte items hain: ' + f.options.map(title).join(', ') + '.');
    if (f.isNew) return say(title(nm) + ' stock me nahi hai. Jodne ke liye bolein: "' + title(nm) + ' ka new stock aaya hai 10 kg"', true);
    const it = stock[f.key];
    return say(title(f.key) + ' stock me hai: ' + it.qty + ' ' + it.unit + (it.price ? ', rate ' + priceText(it) : ', rate set nahi hai') + '.');
  }
  // stock: new stock, e.g. "bhajan atta ka new stock aaya hai 90 kg" or "50 kilo chawal aaya"
  const addRe = new RegExp('^(\\d+)\\s*(?:(?:' + UNITS + ')\\s+)?(.+?)\\s+(?:aaya|aayi|aaye)');
  if ((/stock/.test(t) && /aaya|aayi|aaye|add|naya|new/.test(t)) || addRe.test(t)) {
    let nm, q; const a = t.match(/^(.+?)\s+(?:ka|ki|ke)\s/), b = t.match(addRe);
    if (a) { nm = a[1]; q = (t.slice(a[0].length).match(/\d+/) || [])[0]; } else if (b) { q = b[1]; nm = b[2]; }
    if (!nm || !q) return say('Samajh nahi aaya. Aise bolein: "Bhajan atta ka new stock aaya hai 90 kg"', true);
    const f = findItem(nm); if (f.options) return say('Kaun sa? ' + f.options.join(' ya '), true);
    const unit = (stock[f.key] || {}).unit || unitOf(t);
    pending = {kind: 'stock', key: f.key, qty: +q, unit};
    pending.q = (f.isNew ? 'Naya item hai. ' : '') + title(f.key) + ' me ' + q + ' ' + unit + ' stock jodun?'; return showConfirm();
  }
  if (/khatam|low stock|kam hai/.test(t)) {
    const low = Object.entries(stock).filter(([, it]) => it.qty <= LOW).map(([k, it]) => title(k) + ' ' + it.qty + ' ' + it.unit);
    return say(low.length ? 'Kam stock: ' + low.join(', ') : 'Sab items ka stock theek hai.');
  }
  if (/bacha|stock kitna|kitna stock|kitna hai/.test(t) && !/aaya/.test(t)) {
    const nm = nameOf(t) || t.replace(/kitna|bacha|hai|stock/g, '').trim(), f = findItem(nm);
    if (f.options) return say('Kaun sa? ' + f.options.join(' ya '), true);
    if (f.isNew) return say(nm + ' stock me nahi hai', true);
    return say(title(f.key) + ' ' + stock[f.key].qty + ' ' + stock[f.key].unit + ' bacha hai.');
  }
  // purchase history, e.g. "rahul ne kya kya kharida" or "aaj kisne kya kharida"
  if (/kya( kya)? (kharida|khareeda|liya)|kisne kya|kharid (ki )?(list|history|record)/.test(t)) {
    const nm = t.replace(/\b(kya|kharida|khareeda|liya|ne|kisne|kharid|ki|list|history|record|batao|bata|ka|aaj|ke|dikhao)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const st = new Date().setHours(0, 0, 0, 0);
    let list = sales.slice().reverse();
    if (/\baaj\b/.test(t)) list = list.filter(x => x.ts >= st);
    if (nm) list = list.filter(x => x.name.toLowerCase().includes(nm) || nm.includes(x.name.toLowerCase()));
    if (!list.length) return say((nm ? title(nm) + ' ka' : 'Koi') + ' kharid record nahi mila.', true);
    return say((nm ? 'Kharid record: ' : 'Kharid record (latest): ') + list.slice(0, 5).map(x => saleLine(x, !nm)).join('; ') + '.');
  }
  // purchase, e.g. "1 kg chawal aur 2 kilo atta kharida rahul ne": total is calculated and added to that customer's khata (new customers are created)
  const pa = t.match(/(?:kharida|khareeda|kharidi|liya)\s+(.+?)\s+ne\b/), pb = t.match(/^(.+?)\s+ne\s+.+\s(?:kharida|khareeda|kharidi|liya)\b/);
  if (pa || pb) {
    const who = pa ? pa[1] : pb[1], bill = parseBill(t.replace(pa ? pa[0] : who, ' '));
    const left = bill.rest.replace(new RegExp('\\b(aur|and|kharida|khareeda|kharidi|liya|ne|' + UNITS + '|ek|do|teen|char|paanch|das|bees|pachas|\\d+|udhari|udhaar|udhar|khate|khata|me|mein|daal|dal|dena|likh|add)\\b', 'g'), ' ').replace(/\s+/g, ' ').trim();
    if (!bill.items.length || left) return say((left ? 'Ye item stock me nahi mila: ' + left : 'Koi item samajh nahi aaya') + '. Pehle stock me jodein ya naam theek bolein.', true);
    const p = pickName(who); if (p.options) return say('Kaun sa? ' + p.options.join(' ya '), true);
    const credit = /udhari|udhaar|udhar|khate (me|mein)|khata/.test(t);
    pending = {name: p.name, amt: bill.total, mode: credit ? 'udhaar' : 'cash', items: bill.items, note: 'kharida: ' + bill.items.join(', '), sold: bill.sold};
    const low = bill.sold.filter(x => stock[x.key].qty < x.q).map(x => title(x.key) + ' sirf ' + stock[x.key].qty + ' bacha');
    pending.q = (credit ? (p.isNew ? 'Naya customer hai. ' : '') + p.name + ' ke khate me ' : p.name + ' ki nagad bikri ') + rs(bill.total) + ' (' + bill.items.join(', ') + ')' +
      (low.length ? ' [stock kam: ' + low.join(', ') + ']' : '') + '. Save karun?'; return showConfirm();
  }
  // "isko udhari me daal do" / "rahul ke khate me daal do": move the last cash sale into a customer's khata
  if (/(udhari|udhaar|udhar|khate|khata)\s*(me|mein)?\s*(daal|dal|add|likh)/.test(t) && !parseBill(t).items.length) {
    const last = sales.filter(x => x.mode === 'cash').pop(); if (!last) return say('Udhari me daalne ke liye koi nagad bikri nahi mili', true);
    const w = t.match(/(.+?)\s+ke\s+(?:khate|khata)/), p = w ? pickName(w[1].replace(/^(isko|isse|ye|yeh)\s+/, '')) : {name: last.name};
    if (p.options) return say('Kaun sa? ' + p.options.join(' ya '), true);
    pending = {kind: 'convert', sid: last.id, name: p.name, amt: last.amt};
    pending.q = (p.isNew ? 'Naya customer hai. ' : '') + p.name + ' ke khate me ' + rs(last.amt) + ' (' + last.items.join(', ') + ') daalun?'; return showConfirm();
  }
  if (/khate me|khate mein/.test(t)) {
    const n2 = t.match(/(\S+)\s+(\S+)\s+ke khate/), n1 = t.match(/(\S+)\s+ke khate/), bill = parseBill(t);
    const two = n2 && names().find(n => n.toLowerCase() === n2[1] + ' ' + n2[2]), nm = n1 && [0, two ? two.toLowerCase() : n1[1]];
    if (!nm || !bill.items.length) return say('Samajh nahi aaya. Aise bolein: "2 kilo chawal, 1 tel, Ramesh ke khate me"', true);
    const p = pickName(nm[1]); if (p.options) return say('Kaun sa? ' + p.options.join(' ya '), true);
    pending = {name: p.name, amt: bill.total, mode: 'udhaar', items: bill.items, note: 'bill: ' + bill.items.join(', '), sold: bill.sold};
    pending.q = p.name + ' ke khate me bill ' + rs(bill.total) + ' (' + bill.items.join(', ') + '). Save karun?'; return showConfirm();
  }
  const m = t.match(/^(.+?)\s+(ko|ne|ka)\b/);
  if (!m) return say('Samajh nahi aaya, dobara bolein', true);
  const p = pickName(m[1]); if (p.options) return say('Kaun sa? ' + p.options.join(' ya '), true);
  if (m[2] === 'ka') {
    if (p.isNew) return say(p.name + ' ke khate me koi entry nahi hai (koi udhaar nahi).');
    return say(p.name + ' ka ' + rs(bal(p.name)) + ' baaki hai.');
  }
  const a = amount(t); if (!a) return say('Kitne rupaye?', true);
  const paid = m[2] === 'ne' || /wapas|jama|chuka/.test(t);
  pending = {name: p.name, amt: paid ? -a : a, note: paid ? 'wapas' : 'udhaar'};
  if (p.isNew) pending.q = 'Naya customer hai? ' + p.name + ' add karun, ' + rs(a) + (paid ? ' wapas' : ' udhaar') + '?';
  showConfirm();
}

// ---- reports ----
function overdueText() {
  const list = names().filter(n => {
    if (bal(n) <= 0) return false;
    const paid = entries.filter(e => e.name === n && e.amt < 0).map(e => e.ts);
    return !paid.length || Date.now() - Math.max(...paid) > 30 * DAY;
  }).sort((a, b) => bal(b) - bal(a));
  return list.length ? '30 din se paisa nahi diya: ' + list.map(n => n + ' ' + rs(bal(n))).join(', ') : 'Sabne 30 din ke andar paisa diya hai.';
}
function summaryText() {
  const st = new Date().setHours(0, 0, 0, 0), today = entries.filter(e => e.ts >= st), sl = todaySales();
  const g = today.filter(e => e.amt > 0).reduce((a, e) => a + e.amt, 0), r = -today.filter(e => e.amt < 0).reduce((a, e) => a + e.amt, 0);
  return 'Aaj ki bikri ' + rs(sl.total) + ' (nagad ' + rs(sl.cash) + ', udhaar ' + rs(sl.udhaar) + '). Udhaar gaya ' + rs(g) + ', wapas aaye ' + rs(r) + '.';
}
function render() {
  const rows = names().map(n => ({n, b: bal(n), last: Math.max(...[...entries, ...sales].filter(e => e.name === n).map(e => e.ts))})).sort((a, b) => b.b - a.b);
  $('#ledger').innerHTML = rows.map(r => '<div class="cust" data-n="' + esc(r.n) + '"><div>' + esc(r.n) + '<small>last: ' +
    new Date(r.last).toLocaleDateString('en-IN') + '</small></div><div class="' + (r.b > 0 ? 'due' : 'ok') + '">' + rs(r.b) + ' <button class="mini" data-c="' + esc(r.n) + '" aria-label="Naam badlo">✎</button></div></div>').join('') ||
    '<p class="hint">Abhi koi entry nahi. Bolo ya likho.</p>';
  $('#stock').innerHTML = Object.entries(stock).sort(([a], [b]) => a.localeCompare(b)).map(([k, it]) =>
    '<div class="item"><div>' + esc(title(k)) + '<small>' + priceText(it) + '</small></div><div class="' + (it.qty <= LOW ? 'due' : 'ok') + '">' +
    it.qty + ' ' + it.unit + (it.qty <= LOW ? ' (kam)' : '') + ' <button class="mini" data-k="' + esc(k) + '" aria-label="Naam badlo">✎</button><button class="mini" data-r="' + esc(k) + '" aria-label="Rate badlo">₹</button></div></div>').join('');
  $('#summary').textContent = summaryText();
  const f = $('#hf').value.trim().toLowerCase(), hs = sales.slice().reverse().filter(x => !f || x.name.toLowerCase().includes(f)).slice(0, 50);
  $('#history').innerHTML = hs.map(x => '<div class="item"><div>' + esc(x.name) + ' <span class="tag ' + x.mode + '">' + (x.mode === 'cash' ? 'nagad' : 'udhaar') + '</span><small>' +
    fmtDate(x.ts) + ' · ' + esc(x.items.join(', ')) + '</small></div><div>' + rs(x.amt) + '</div></div>').join('') ||
    '<p class="hint">Abhi koi kharid record nahi. Bolo: "Rahul ne 1 kg chawal kharida".</p>';
}
function history(n) {
  const rows = entries.filter(e => e.name === n).sort((a, b) => b.ts - a.ts).map(e =>
    '<div>' + new Date(e.ts).toLocaleDateString('en-IN') + ' · ' + (e.amt > 0 ? '+' : '-') + rs(e.amt) + ' · ' + esc(e.note || '') + '</div>').join('');
  return '<div class="hist">' + rows + '</div>';
}

// ---- events ----
$('#hf').oninput = render;
$('#go').onclick = () => { handle($('#txt').value); $('#txt').value = ''; $('#txt').focus(); };
$('#txt').onkeydown = e => { if (e.key === 'Enter') $('#go').click(); };
$('#yes').onclick = () => { commit(); $('#txt').focus(); };
$('#no').onclick = () => { clearPending(); say('Theek hai, cancel kar diya'); $('#txt').focus(); };
$('#speakSum').onclick = () => say(summaryText());
function uiRename(kind, from) {
  const raw = (prompt('Naya naam likhein: ' + from) || '').trim(); if (!raw) return;
  const to = kind === 'item' ? raw.toLowerCase() : title(raw);
  if (to.toLowerCase() === from.toLowerCase()) return;
  if (kind === 'item' && stock[to]) return say(title(to) + ' naam ka item pehle se hai', true);
  const msg = doRename(kind, from, to); save(); render(); say(msg);
}
function uiRate(k) {
  const it = stock[k], raw = (prompt('Naya rate likhein (jaise 50 ya 370 for 10) - ' + title(k) + ' abhi ' + priceText(it)) || '').trim();
  const m = raw.match(/^(\d+(?:\.\d+)?)\s*(?:for|per|\/|me|mein)?\s*(\d+)?/); if (!m) return;
  it.price = +m[1]; it.per = m[2] ? +m[2] : 1; it.upd = Date.now(); save(); render(); say(title(k) + ' ka rate ' + priceText(it) + ' ho gaya.');
}
$('#stock').onclick = e => { const d = e.target.dataset; if (d.k) uiRename('item', d.k); else if (d.r) uiRate(d.r); };
$('#ledger').onclick = e => {
  if (e.target.dataset.c) return uiRename('customer', e.target.dataset.c);
  const row = e.target.closest('.cust'); if (!row) return;
  const nxt = row.nextElementSibling;
  if (nxt && nxt.classList.contains('hist')) nxt.remove(); else row.insertAdjacentHTML('afterend', history(row.dataset.n));
};
$('#exp').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({entries, stock, sales}, null, 2)], {type: 'application/json'}));
  a.download = 'dukaan-khata-backup.json'; a.click();
};
$('#imp').onclick = () => $('#file').click();
$('#file').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => {
    const d = JSON.parse(t), en = Array.isArray(d) ? d : d.entries;
    if (!Array.isArray(en)) throw 0;
    entries = en; if (d.stock) stock = d.stock; if (Array.isArray(d.sales)) sales = d.sales; save(); render(); say('Backup restore ho gaya');
  }).catch(() => say('File sahi nahi hai', true));
};
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const ERR = {'not-allowed': 'Mic permission band hai. Address bar me lock icon > Microphone > Allow karein, aur localhost se kholein.',
  'no-speech': 'Awaaz nahi pakdi. Mic dabake 1 second ruko, phir paas aakar bolo.',
  'network': 'Speech service tak pahunch nahi paaye. Internet check karein aur Chrome use karein.',
  'audio-capture': 'Mic nahi mila. Windows Sound settings me input device chuno.',
  'language-not-supported': 'Ye bhasha support nahi hai. Upar se English (India) chuno.'};
$('#mic').onclick = async () => {
  if (!SR) return say('Is browser me mic support nahi hai. Chrome kholein ya text box use karein.', true);
  try { (await navigator.mediaDevices.getUserMedia({audio: true})).getTracks().forEach(t => t.stop()); }
  catch (e) { return say(ERR['not-allowed'], true); }
  const r = new SR(); r.lang = $('#lang').value; r.interimResults = false;
  let got = false, failed = false;
  $('#mic').classList.add('on'); say('Sun raha hoon... bolo', true);
  r.onresult = ev => {
    got = true; const t = ev.results[0][0].transcript.trim();
    $('#txt').value = t; if (t) { handle(t); $('#txt').value = ''; } else say('Khali text aaya, dobara bolein', true);
  };
  r.onerror = ev => { failed = true; say(ERR[ev.error] || 'Mic error: ' + ev.error, true); };
  r.onend = () => { $('#mic').classList.remove('on'); if (!got && !failed) say('Mic chala par kuch suna nahi. Dobara try karein.', true); };
  r.start();
};
render();
$('#txt').focus();
