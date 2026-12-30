{
const $ = id => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const auras = AURAS.map(([id, name, world, odds, weight, at, color, only]) => ({ id, name, world, odds, weight, at, color, only }));
const byId = Object.fromEntries(auras.map(a => [a.id, a]));
const clipOf = Object.fromEntries(SCENES.map(([file, id]) => [id, file]));

/* ---- 確率。ゲームの RngConfig.pick と同じ順番で決める（運1倍、場所はぜんぶ開いている） ---- */
const pools = {};
for (const w of [1, 2, 3]) {
  const all = auras.filter(a => a.world === w);
  const commons = all.filter(a => a.weight), sum = commons.reduce((s, a) => s + a.weight, 0);
  pools[w] = { rares: all.filter(a => !a.weight && !a.only), commons, sum };
  const rest = pools[w].rares.filter(a => a.at === 1).reduce((s, a) => s - 1 / a.odds, 1);
  for (const a of commons) a.odds = sum / a.weight / rest; // 旅のはじめでの確率
}
function pick(world) {
  const { rares, commons, sum } = pools[world];
  let left = Math.random(), rest = 1;
  for (const a of rares) {
    if (left < 1 / a.odds) return a;
    left -= 1 / a.odds; rest -= 1 / a.odds;
  }
  let point = left / rest * sum;
  return commons.find(a => (point -= a.weight) < 0) || commons[0];
}
const tierOf = a => RARITY.reduce((t, r, i) => (a.odds >= r[2] ? i : t), 0);
const oddsText = a => {
  const n = a.id === "wow" ? 2000 : a.odds;
  return "1 / " + (n < 20 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));
};
const paint = (el, a) => { const t = tierOf(a); el.style.setProperty("--c", RARITY[t][1]); el.classList.toggle("rain", t === 8); };

/* ---- きろく ---- */
let save = { rolls: 0, found: {} };
try { const s = JSON.parse(localStorage.getItem("ponkan-rng")); if (s && s.found && s.rolls >= 0) save = s; } catch {}
const keep = () => { try { localStorage.setItem("ponkan-rng", JSON.stringify(save)); } catch {} };
function stat() {
  if (!save.rolls) return;
  const best = Object.keys(save.found).map(i => byId[i]).filter(Boolean).sort((a, b) => b.odds - a.odds)[0];
  $("stat").textContent = `${save.rolls.toLocaleString("en-US")}回引いた　いちばんレア：${best.name}（${oddsText(best)}）　ゲームの記録には入りません`;
}

/* ---- 引いたときの光。四角いかけらと、ひし形の輪 ---- */
const cv = $("fx"), g = cv.getContext("2d");
let bits = [], rings = [], drawing = false;
function burst(color, level) {
  if (calm) return;
  const s = Math.min(devicePixelRatio || 1, 1.5);
  cv.width = cv.clientWidth * s; cv.height = cv.clientHeight * s;
  const x = cv.width / 2, y = cv.height * .38, far = Math.max(cv.width, cv.height);
  for (let i = 0; i < 24 + level * 26; i++) {
    const a = Math.random() * 7, v = (.2 + Math.random()) * far * (.007 + level * .0022);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (2 + Math.random() * (4 + level * 2)) * s, a, life: 1, c: Math.random() < .35 ? "#fff" : color });
  }
  for (let i = 0; i <= level / 2; i++) rings.push({ x, y, r: 0, v: far * (.012 + i * .006), life: 1, c: i % 2 ? "#fff" : color, w: (3 + level) * s });
  if (!drawing) { drawing = true; requestAnimationFrame(frame); }
}
function frame() {
  g.clearRect(0, 0, cv.width, cv.height);
  for (const b of bits) {
    b.x += b.vx; b.y += b.vy; b.vx *= .965; b.vy *= .965; b.a += .06; b.life -= .014;
    g.globalAlpha = Math.max(b.life, 0); g.fillStyle = b.c;
    g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillRect(-b.r / 2, -b.r / 2, b.r, b.r); g.restore();
  }
  for (const o of rings) {
    o.r += o.v; o.v *= .97; o.life -= .02;
    g.globalAlpha = Math.max(o.life, 0); g.strokeStyle = o.c; g.lineWidth = o.w;
    g.beginPath(); g.moveTo(o.x, o.y - o.r); g.lineTo(o.x + o.r, o.y); g.lineTo(o.x, o.y + o.r); g.lineTo(o.x - o.r, o.y); g.closePath(); g.stroke();
  }
  g.globalAlpha = 1;
  bits = bits.filter(b => b.life > 0); rings = rings.filter(o => o.life > 0);
  if (bits.length || rings.length) requestAnimationFrame(frame); else { drawing = false; g.clearRect(0, 0, cv.width, cv.height); }
}

/* ---- ROLL ---- */
const hero = $("roll"), card = $("card"), scene = $("scene");
let world = 1, busy = false, auto = false, seen = true;
const wait = ms => new Promise(r => setTimeout(r, ms));
function show(a, spin) {
  paint(card, a);
  $("cTier").textContent = spin ? "" : RARITY[tierOf(a)][0];
  $("cNew").textContent = spin ? "" : save.found[a.id] > 1 ? save.found[a.id] + "個目" : "はじめて見つけた！";
  $("cName").textContent = a.name;
  $("cOdds").textContent = spin ? "　" : oddsText(a);
}
let endScene = () => {};
function playScene(file) {
  return new Promise(done => {
    const stop = () => { clearTimeout(limit); endScene = () => {}; hero.classList.remove("playing"); scene.pause(); done(); };
    let limit = setTimeout(stop, 8000); // 読みこめないときは、あきらめて結果を出す
    endScene = stop;
    scene.onended = stop; scene.onerror = stop;
    scene.onplaying = () => { clearTimeout(limit); limit = setTimeout(stop, 15000); hero.classList.add("playing"); };
    scene.src = `video/${file}.mp4`;
    scene.play().catch(stop);
  });
}
async function roll() {
  if (busy) { endScene(); return; }
  busy = true;
  const a = pick(world), pool = auras.filter(x => x.world === world);
  card.hidden = false; card.classList.remove("hit"); card.classList.add("spin");
  if (!calm) for (let i = 0; i < 9; i++) { show(pool[Math.floor(Math.random() * pool.length)], true); await wait(45 + i * 9); }
  save.rolls++; save.found[a.id] = (save.found[a.id] || 0) + 1; keep();
  if (clipOf[a.id] && !calm) {
    card.hidden = true; $("btnRoll").lastElementChild.textContent = "SKIP";
    await playScene(clipOf[a.id]);
    $("btnRoll").lastElementChild.textContent = "ROLL"; card.hidden = false;
  }
  card.classList.remove("spin"); void card.offsetWidth; card.classList.add("hit");
  show(a); $("say").textContent = `${a.name} ${oddsText(a)}`; burst(a.color, tierOf(a)); stat(); book();
  await wait(auto ? 900 : 120);
  busy = false;
  if (auto && seen && !document.hidden) roll();
}
$("btnRoll").onclick = roll;
$("btnAuto").onclick = e => {
  auto = !auto; const b = e.currentTarget;
  b.setAttribute("aria-pressed", auto); b.lastElementChild.textContent = auto ? "ON" : "OFF";
  if (auto && !busy) roll();
};
addEventListener("keydown", e => {
  if (e.key.toLowerCase() === "e" && seen && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) roll();
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && auto && !busy && seen) roll(); });
const press = (box, on) => { for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", b === on); };
hero.querySelector(".pick").onclick = e => { const b = e.target.closest("button"); if (b) { world = +b.dataset.w; press(b.parentNode, b); } };

/* ---- カットシーン ---- */
const movie = $("movie"), reel = $("reel");
reel.innerHTML = SCENES.map(([file, id], i) => `<button type="button" data-i="${i}" aria-pressed="false"><img src="img/p_${file}.webp" alt="" loading="lazy"><span><b>${byId[id].name}</b><em>${oddsText(byId[id])}</em></span></button>`).join("");
let movieSeen = false;
function choose(i, play) {
  const [file, id] = SCENES[i], a = byId[id];
  movie.poster = `img/p_${file}.webp`; movie.src = `video/${file}.mp4`;
  $("mTier").textContent = RARITY[tierOf(a)][0]; $("mTier").style.color = RARITY[tierOf(a)][1];
  $("mName").textContent = a.name; $("mOdds").textContent = oddsText(a);
  press(reel, reel.children[i]);
  if (play) movie.play().catch(() => {});
}
reel.onclick = e => { const b = e.target.closest("button"); if (b) choose(+b.dataset.i, true); };
choose(SCENES.findIndex(s => s[1] === "ton618"), false);
if (calm) { movie.controls = true; $("galaxy").removeAttribute("autoplay"); $("galaxy").pause(); }

/* ---- 旅の線 ---- */
const LINES = {
  1: [["名もなき銀河", 0], ["おとめ座銀河団", 50], ["アンドロメダ銀河", 200], ["天の川銀河の中心", 500], ["オリオン大星雲", 1000], ["シリウス", 1700], ["オールトの雲", 2500], ["太陽系", 3500]],
  2: [["ネットワークの世界", 0], ["手紙の町", 60], ["クラウドの上", 200], ["ファイアウォール", 500], ["404の海", 900], ["ディープウェブ", 1500], ["ルートサーバー", 2400]],
  3: [["ゲームの裏側", 0], ["パーツ置き場", 80], ["没になった町", 300], ["コードの森", 800], ["原点", 1800]],
};
for (const ol of document.querySelectorAll(".line")) ol.innerHTML = LINES[ol.dataset.line].map(([n, r]) => `<li>${n}<em>${r ? r.toLocaleString("en-US") + "回" : "スタート"}</em></li>`).join("");

/* ワールドの境目を、角ばった段にする。色は、上のワールドの色 */
const edge = (id, color, steps) => {
  const w = 100 / steps.length;
  $(id).insertAdjacentHTML("afterbegin", `<svg class="edge" viewBox="0 0 100 10" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true"><path fill="${color}" d="M0 0${steps.map((h, i) => `L${i * w} ${h}L${(i + 1) * w} ${h}`).join("")}L100 0z"/></svg>`);
};
edge("w2", "#000", [6, 3, 3, 8, 5, 2, 2, 4, 1, 1, 6, 9, 4, 4, 2, 7, 3, 3, 5, 2]);
edge("w3", "#fff", [2, 5, 5, 1, 7, 4, 2, 2, 8, 3, 3, 6, 1, 4, 9, 5, 2, 2, 6, 3]);

/* ---- 昼と夜。ゲームと同じ式：サーバーの時計を600秒で割る ---- */
const SKIES = ["night", "day", "meteor", "aurora", "solar", "eclipse", "newyear", "mirage", "mirage_night"];
let sky = "now", skyLoaded = false;
const layer = {};
function loadSkies() {
  skyLoaded = true;
  for (const n of SKIES) { const i = layer[n] = new Image(); i.alt = ""; i.src = `img/sky_${n}.webp`; $("skies").append(i); }
  layer.night.style.opacity = 1;
}
$("biomes").innerHTML = Object.entries(BIOMES).map(([k, [n]]) => `<button type="button" data-k="${k}">${n}</button>`).join("");
function setSky(k) { sky = k; press($("biomes"), $("biomes").querySelector(`[data-k=${k}]`)); $("biomeNote").textContent = BIOMES[k][1]; tick(); }
function tick() {
  const hour = Date.now() / 1000 / 600 * 24 % 24, m = Math.floor(hour * 60);
  $("clock").textContent = String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  $("half").textContent = hour >= 6 && hour < 18 ? "昼" : "夜";
  if (!skyLoaded) return;
  const x = Math.min(Math.max((7 - Math.abs(hour - 12)) / 2, 0), 1), light = x * x * (3 - 2 * x);
  for (const n of SKIES) layer[n].style.opacity = n === "night" ? 1 : n === "day" ? (sky === "now" ? light : 0) : n === "mirage" ? (sky === "mirage" ? light : 0) : n === "mirage_night" ? +(sky === "mirage") : +(sky === n);
  // さかさまの島は、夜の絵の上に昼の絵をかさねる
  $("skies").append(layer.mirage_night, layer.mirage);
}
$("biomes").onclick = e => { const b = e.target.closest("button"); if (b) setSky(b.dataset.k); };
setSky("now");
let skySeen = false;
setInterval(() => { if (skySeen && !document.hidden) tick(); }, 416);

/* ---- 年明けイベント。ゲームの shared/NewYear と同じ：日本時間の1月1日 0:00 から3日間、毎時0分から10分 ---- */
function eventTick() {
  const HOUR = 3600e3, DAY = 24 * HOUR, now = Date.now(), at = y => Date.UTC(y, 0, 1) - 9 * HOUR;
  let year = new Date(now + 9 * HOUR).getUTCFullYear();
  if (now >= at(year) + 3 * DAY) year++;
  const first = at(year), last = first + 3 * DAY;
  $("event").hidden = now < first - 7 * DAY; // 1週間前から出す。終わると、つぎの年まで消える
  if ($("event").hidden) return;
  const past = (now - first) % HOUR, open = now >= first && past < HOUR / 6;
  const next = now < first ? first : now - past + HOUR;
  const left = Math.ceil(((open ? now - past + HOUR / 6 : next < last ? next : last) - now) / 1000);
  $("evSay").textContent = now < first ? `${year}年まで` : open ? "いま「年明けの空」。のこり" : next < last ? "つぎの「年明けの空」まで" : "イベントの終わりまで";
  $("evClock").textContent = [left / 3600, left / 60 % 60, left % 60].map(n => String(Math.floor(n)).padStart(2, "0")).join(":");
}
eventTick(); setInterval(eventTick, 1000);

/* ---- 図鑑 ---- */
const open = new Set(SCENES.map(s => s[1]));
let filter = 0;
function book() {
  const list = auras.filter(a => !filter || a.world === filter);
  $("grid").innerHTML = RARITY.map((r, t) => {
    const set = list.filter(a => tierOf(a) === t).sort((a, b) => a.odds - b.odds);
    return set.length ? `<h3>${r[0]}<small>${set.length}種類</small></h3><div class="set">${set.map(a => {
      const known = save.found[a.id] || open.has(a.id);
      const how = a.only === "mirage" ? "バイオーム「ミラージュ」だけ" : a.only === "dark" ? "「禁じられた周波数」だけ" : a.only === "newyear" ? "年明けイベントだけ" : "";
      return `<div class="cell${known ? "" : " no"}${t === 8 ? " rain" : ""}" style="--c:${r[1]}"><b>${known ? a.name : "？？？"}</b><em>${oddsText(a)}</em>${how ? `<small>${how}</small>` : ""}</div>`;
    }).join("")}</div>` : "";
  }).join("");
  $("found").textContent = `このサイトで見つけた：${auras.filter(a => save.found[a.id]).length} / ${auras.length}`;
}
document.querySelector(".tools .pick").onclick = e => { const b = e.target.closest("button"); if (b) { filter = +b.dataset.f; press(b.parentNode, b); book(); } };
book(); stat();

/* ---- いまいる場所 ---- */
const links = [...document.querySelectorAll("nav a")], spots = links.map(a => document.querySelector(a.hash));
function where() {
  let n = 0;
  spots.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .4) n = i; });
  links.forEach((a, i) => { a.className = i === n ? "on" : i < n ? "past" : ""; });
}
addEventListener("scroll", where, { passive: true }); addEventListener("resize", where); where();
const watch = new IntersectionObserver(list => {
  for (const { target, isIntersecting: on } of list) {
    if (target === hero) {
      seen = on;
      if (!calm) on ? $("galaxy").play().catch(() => {}) : $("galaxy").pause();
      if (on && auto && !busy) roll();
    } else if (target === movie) {
      movieSeen = on;
      if (!calm) on ? movie.play().catch(() => {}) : movie.pause();
    } else { skySeen = on; if (on) { if (!skyLoaded) loadSkies(); tick(); } }
  }
}, { threshold: .15 });
watch.observe(hero); watch.observe(movie); watch.observe($("sky"));

/* ---- リンク ---- */
for (const a of document.querySelectorAll(".play")) a.href = LINKS.play;
if (LINKS.discord) for (const a of document.querySelectorAll(".discord")) { a.href = LINKS.discord; a.hidden = false; }
$("copy").onclick = async () => {
  const t = $("copy").lastElementChild;
  try { await navigator.clipboard.writeText("@Ponkan_rblx"); t.textContent = "コピーした"; } catch { t.textContent = "コピーできない"; }
  setTimeout(() => { t.textContent = "コピー"; }, 1600);
};
}
