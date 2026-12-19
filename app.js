/* 하코다테 여행 — 앱 로직
   · 지도 + 일정 시트를 한 화면에 (peek 3행 / 끌어올리면 전체)
   · 맛집·명소 카테고리는 단일 선택 필터 (누르면 그 카테고리만 표시)
   · 교통 탭: 대중교통 vs 택시 비교 + 다른 플랜
   · 체크리스트 탭: localStorage로 체크 상태 저장
   · ✏️ 수정 기능: 고친 내용은 먼저 이 기기에 저장 → "GitHub에 올리기"로 data.json에 반영
   ※ 일정 데이터는 data.json 에 있어요. 좌표는 지도 표시용 대략값입니다.
*/
(function () {
'use strict';

/* ---------- 저장소 · 키 ---------- */
var DEFAULT_REPO = 'thimxokeit/hakodate2026';
var DEFAULT_BRANCH = 'main';
var DATA_PATH = 'data.json';
var DRAFT_KEY = 'hkd26_draft_v1';    // 이 기기에서 고친 (아직 안 올린) 데이터
var LAST_KEY  = 'hkd26_last_v1';     // 마지막으로 불러온 원본 (오프라인용)
var GH_KEY    = 'hkd26_github_v1';   // GitHub 연결 설정 (토큰은 이 기기에만)

function lsGet(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } }
function lsSet(k,v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } }
function lsDel(k){ try { localStorage.removeItem(k); } catch(e){} }

function ghCfg(){
  var c = lsGet(GH_KEY) || {};
  return { repo: c.repo || DEFAULT_REPO, branch: c.branch || DEFAULT_BRANCH, token: c.token || '' };
}
function ghHeaders(cfg, extra){
  var h = { 'Accept':'application/vnd.github+json' };
  if (cfg.token) h['Authorization'] = 'Bearer ' + cfg.token;
  if (extra) for (var k in extra) h[k] = extra[k];
  return h;
}
function ghApi(cfg){ return 'https://api.github.com/repos/' + cfg.repo + '/contents/' + DATA_PATH; }
function b64encode(text){ return btoa(unescape(encodeURIComponent(text))); }
function b64decode(b64){ return decodeURIComponent(escape(atob(String(b64).replace(/\s/g,'')))); }

/* git blob sha — GitHub가 파일마다 매기는 sha와 같은 값 */
function blobSha(text){
  if (!(window.crypto && crypto.subtle && window.TextEncoder)) return Promise.resolve(null);
  var body = new TextEncoder().encode(text);
  var head = new TextEncoder().encode('blob ' + body.length + '\0');
  var all = new Uint8Array(head.length + body.length);
  all.set(head, 0); all.set(body, head.length);
  return crypto.subtle.digest('SHA-1', all).then(function(buf){
    return Array.prototype.map.call(new Uint8Array(buf), function(b){ return ('0'+b.toString(16)).slice(-2); }).join('');
  }).catch(function(){ return null; });
}

/* ---------- 데이터 불러오기: GitHub(최신) → 사이트 data.json → 마지막 저장본 ---------- */
function loadFromGitHub(){
  var cfg = ghCfg();
  return fetch(ghApi(cfg) + '?ref=' + encodeURIComponent(cfg.branch) + '&t=' + Date.now(),
               { headers: ghHeaders(cfg), cache:'no-store' })
    .then(function(r){ if (!r.ok) throw new Error('gh ' + r.status); return r.json(); })
    .then(function(j){ return { data: JSON.parse(b64decode(j.content)), sha: j.sha, source:'github' }; });
}
function loadFromSite(){
  return fetch(DATA_PATH, { cache:'no-store' })
    .then(function(r){ if (!r.ok) throw new Error('site ' + r.status); return r.text(); })
    .then(function(text){
      return blobSha(text).then(function(sha){ return { data: JSON.parse(text), sha: sha, source:'site' }; });
    });
}
function loadData(){
  var p = navigator.onLine ? loadFromGitHub().catch(loadFromSite) : loadFromSite();
  return p.then(function(res){
    lsSet(LAST_KEY, { data: res.data, sha: res.sha });
    return res;
  }).catch(function(){
    var last = lsGet(LAST_KEY);
    if (last && last.data) return { data: last.data, sha: last.sha, source:'offline' };
    throw new Error('no data');
  });
}

loadData().then(function(res){
  var draft = lsGet(DRAFT_KEY);
  var meta = { sha: res.sha, source: res.source };
  runApp(draft && draft.data ? draft.data : res.data, meta);
}).catch(function(){
  var draft = lsGet(DRAFT_KEY);
  if (draft && draft.data) { runApp(draft.data, { sha:null, source:'offline' }); return; }
  document.getElementById('main').innerHTML =
    "<div class='empty' style='padding:40px 20px'>일정 데이터를 불러오지 못했어요.<br>인터넷에 연결한 뒤 다시 열어주세요.</div>";
});

function runApp(DATA, META){

var DAYS = DATA.days, FOOD = DATA.food, CHECKLIST = DATA.checklist;

var CAT_COLOR  = {"이동":"#4E6E8A","카페":"#9A7635","빵집":"#A8703F","관광":"#2F7566","오로라":"#4B3F91",
                  "쇼핑":"#66727F","간식":"#C25D86","식사":"#D8632F","나이트라이프":"#8A4E32","휴식":"#5A8FA6"};
var FOOD_COLOR = {"카페":"#9A7635","빵집":"#A8703F","간식":"#C25D86","식사":"#D8632F",
                  "관광":"#2F7566","쇼핑":"#66727F","나이트라이프":"#8A4E32","휴식":"#5A8FA6"};
var CAT_ORDER  = ["카페","빵집","간식","식사","관광","쇼핑","나이트라이프","휴식"];

function $(id){ return document.getElementById(id); }
function esc(s){ return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
/* 길찾기 — 장소 이름(g)이 있으면 이름으로, 없으면 좌표로 (좌표는 대략값이라 이름이 더 정확) */
function gmaps(o){
  /* 구글맵 공유 링크(url)가 있는 장소는 이름 검색 대신 확인된 좌표로 길찾기 */
  if (o && o.url && o.lat != null)
    return "https://www.google.com/maps/dir/?api=1&destination=" + o.lat + "," + o.lng + "&travelmode=transit";
  var dest = (o && o.g) ? encodeURIComponent(o.g)
           : (o.lat != null ? o.lat + "," + o.lng : encodeURIComponent((o.name || o.n || "") + " 函館"));
  return "https://www.google.com/maps/dir/?api=1&destination=" + dest + "&travelmode=transit";
}
/* 항목(stop/food)에 실제 장소명이 있으면 그걸 쓴다 — 없으면 null */
function placeName(o){ return (o && o.g) ? o.g : null; }

/* 팝업·리스트에 표시할 이름 — 실제 장소명 우선, 없으면 계획 이름 */
function displayName(o){ return (o && o.g) ? o.g : String((o && (o.name || o.n)) || ""); }

/* 항목 → 구글맵 장소 페이지 (영업시간·리뷰·사진)
   1) gid(구글 Place ID)가 있으면 그 장소로 정확히 열기
   2) g(실제 장소명)가 있으면 그 이름으로 검색
   3) 둘 다 없으면 기존 방식대로 계획 이름에서 추출 */
function gplace(o){
  if (o.url) return o.url;   /* 구글맵 공유 링크가 있으면 그대로 */
  var lat = o.lat, lng = o.lng;
  var real = placeName(o);

  if (real && o.gid){
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(real) +
           "&query_place_id=" + encodeURIComponent(o.gid);
  }

  var raw = real || String(o.name || o.n || "");

  /* 출발·도착·체크인 같은 동작 행은 이름 검색이 무의미 → 좌표로 열기 */
  if (!real && /출발|도착|체크인|체크아웃|픽업|복귀|탑승|하차|짐|준비|휴식|보관|장보기|숙소|집에서|오로라 투어|투어 종료|이동/.test(raw)){
    return "https://www.google.com/maps/search/?api=1&query=" + lat + "," + lng;
  }

  var q = real ? real
              : raw.split("—").pop()
                   .replace(/\(.*?\)/g, "")
                   .replace(/[⭐⏰⚠️]/g, "").trim();
  if (lat > 64.10 && lat < 64.20 && lng > -22.10 && lng < -21.80){
    if (q.indexOf("Reykjav") === -1) q += " Reykjavík";
  } else if (lat > 60.10 && lat < 60.35 && lng > 24.80 && lng < 25.05){
    if (q.indexOf("Helsin") === -1) q += " Helsinki";
  }
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
}
function dayLabel(d){ return d.label || d.id; }
function dayById(id){ return DAYS.filter(function(d){ return d.id===id; })[0]; }

/* ---------- 접속한 날짜에 맞는 Day 고르기 ---------- */
function localISO(dt){
  var y=dt.getFullYear(), m=dt.getMonth()+1, d=dt.getDate();
  return y + "-" + (m<10?"0":"") + m + "-" + (d<10?"0":"") + d;
}
var TODAY_ISO = localISO(new Date());

function initialDayId(){
  var q = /[?&]day=(\d+)/.exec(location.search);
  if (q){
    var n = parseInt(q[1],10);
    if (dayById(n)) return n;
  }
  var hit = DAYS.filter(function(d){ return d.iso === TODAY_ISO; })[0];
  if (hit) return hit.id;
  if (TODAY_ISO < DAYS[0].iso) return DAYS[0].id;
  if (TODAY_ISO > DAYS[DAYS.length-1].iso) return DAYS[DAYS.length-1].id;
  return DAYS[0].id;
}
function isToday(d){ return d.iso === TODAY_ISO; }

/* ---------- 번호 매기기 ---------- */
function stopLabels(day){
  var out=[], main=0, sub=0;
  day.stops.forEach(function(s){
    if (s.alt){
      sub++;
      out.push(String.fromCharCode(64+sub));   // A, B, C...
    } else {
      main++; sub=0;
      out.push(String(main));
    }
  });
  return out;
}

/* ---------- 연결 상태 ---------- */
function netUpdate(){
  var d = $('netdot');
  if (navigator.onLine){ d.classList.remove('off'); d.title="온라인"; }
  else { d.classList.add('off'); d.title="오프라인 — 저장된 내용으로 보는 중"; }
}
window.addEventListener('online', netUpdate);
window.addEventListener('offline', netUpdate);

/* ---------- 날짜 버튼 ---------- */
function buildDaybar(el, current, onPick){
  el.innerHTML = "";
  DAYS.forEach(function(d){
    var b = document.createElement('button');
    b.type = "button";
    b.className = "dbtn" + (d.id===current ? " on" : "");
    b.setAttribute('role','tab');
    b.setAttribute('aria-selected', d.id===current ? "true":"false");
    var w = dayWx(d);
    b.innerHTML = "Day " + dayLabel(d) + (isToday(d) ? "<span class='todaydot'>오늘</span>" : "") +
                  "<span class='dd'>" + esc(d.date) + "</span>" +
                  (w ? "<span class='dw' title='" + (w.src === 'fc' ? "예보" : "평년값") + "'>" + esc(wxText(w)) + "</span>" : "");
    if (isToday(d)) b.classList.add('today');
    b.addEventListener('click', function(){ onPick(d.id); });
    el.appendChild(b);
  });
}

/* ---------- 일정 행 HTML ---------- */
function stopHTML(s, i, day, label){
  var col = CAT_COLOR[s.cat] || day.color;
  return (s.move ? "<div class='conn'><span class='conn-ic'>➜</span>" + esc(s.move) + "</div>" : "") +
         "<div class='stop" + (s.alt ? " subrow" : "") + "' data-i='" + i + "'>" +
           (s.alt
             ? "<div class='no alt' style='color:" + col + ";border-color:" + col + "'>" + (label || "A") + "</div>"
             : "<div class='no' style='background:" + col + "'>" + (label || (i+1)) + "</div>") +
           "<div class='bd'>" +
             "<div class='tm'>" +
               (s.alt ? "<span class='altlabel sublabel'>대안</span> " : "") +
               esc(s.alt || !s.t ? s.cat : s.t + " · " + s.cat) +
             "</div>" +
             "<div class='nm'>" + esc(s.name) + "</div>" +
             (placeName(s) ? "<div class='pl'>" + esc(s.g) + "</div>" : "") +
             (s.note ? "<div class='nt'>" + esc(s.note) + "</div>" : "") +
             "<a class='go' href='" + gmaps(s) + "' target='_blank' rel='noopener'>길찾기</a>" +
           "</div></div>";
}

/* ================= 일정 전체 탭 ================= */
var planDay = initialDayId();
function renderPlan(){
  buildDaybar($('daybar'), planDay, function(id){ planDay=id; renderPlan(); });
  var d = dayById(planDay);
  var h = "<div class='dayhead'><h2>Day " + dayLabel(d) + " · " + esc(d.theme) + "</h2>" +
          "<div class='dt'>" + esc(d.date) + "</div>" +
          wxLine(d) +
          (d.weather ? "<div class='wx'>" + esc(d.weather) + "</div>" : "") +
          (d.memo ? "<div class='memo'>📝 " + esc(d.memo) + "</div>" : "") +
          "</div>";
  var LB = stopLabels(d);
  d.stops.forEach(function(s,i){ h += stopHTML(s,i,d,LB[i]); });
  if (!d.stops.length) h += "<div class='empty'>아직 일정이 없어요.</div>";
  $('planBody').innerHTML = h;
  if (EDIT) decoratePlan();
}

/* ================= 맛집 탭 (단일 선택 필터) ================= */
var selectedCat = 'all';   /* 'all' 이면 전체 표시, 아니면 그 카테고리만 */

function renderChips(){
  var el = $('chips'); el.innerHTML = "";

  var allBtn = document.createElement('button');
  allBtn.type = "button";
  allBtn.className = "chip" + (selectedCat==='all' ? " on" : "");
  if (selectedCat==='all') allBtn.style.background = "#1D5E96";
  allBtn.textContent = "전체 " + FOOD.length;
  allBtn.addEventListener('click', function(){
    selectedCat = 'all';
    renderChips(); renderFoodList();
    if (foodOn) drawFood();
  });
  el.appendChild(allBtn);

  CAT_ORDER.forEach(function(cat){
    var n = FOOD.filter(function(f){ return f.c===cat; }).length;
    if(!n) return;
    var b = document.createElement('button');
    b.type="button";
    var on = selectedCat === cat;
    b.className = "chip" + (on ? " on" : "");
    if(on) b.style.background = FOOD_COLOR[cat];
    b.textContent = cat + " " + n;
    b.addEventListener('click', function(){
      /* 같은 걸 다시 누르면 전체로 복귀, 아니면 그 카테고리만 단독 표시 */
      selectedCat = (selectedCat === cat) ? 'all' : cat;
      renderChips();
      renderFoodList();
      if (foodOn) drawFood();
    });
    el.appendChild(b);
  });
}

function renderFoodList(){
  var list = selectedCat === 'all' ? FOOD : FOOD.filter(function(f){ return f.c === selectedCat; });
  if(!list.length){ $('foodBody').innerHTML = "<div class='empty'>해당 분류가 없어요.</div>"; if (EDIT) decorateFood(); return; }
  var h = "";
  list.forEach(function(f){
    var col = FOOD_COLOR[f.c] || "#666";
    h += "<div class='fcard' data-idx='" + FOOD.indexOf(f) + "'><div class='r1'>" +
           "<span class='cat' style='background:" + col + "'>" + esc(f.c) + "</span>" +
           "<a class='nm nmlink' href='" + gplace(f) + "' target='_blank' rel='noopener'>" + esc(displayName(f)) + "</a>" +
           (f.r ? "<span class='rt'>★ " + f.r + "</span>" : "") +
         "</div>" +
         (f.h ? "<div class='hr'>🕘 " + esc(f.h) + "</div>" : "") +
         (f.m ? "<div class='mm'>" + esc(f.m) + "</div>" : "") +
         (f.lat == null ? "<div class='mm nolo'>📍 지도 위치 미등록 · 길찾기는 이름으로 검색</div>" : "") +
         "<a class='go' href='" + gmaps(f) + "' target='_blank' rel='noopener'>길찾기</a>" +
         "</div>";
  });
  $('foodBody').innerHTML = h;
  if (EDIT) decorateFood();
}

/* ================= 체크리스트 탭 ================= */
/* ================= 교통 탭 ================= */
function nl(s){ return esc(s).replace(/\n/g,"<br>"); }
function renderTransit(){
  var T = DATA.transit, h = "<div class='mvnote'>" + esc(T.note) + "</div>";
  T.routes.forEach(function(r){
    h += "<div class='mvcard'>" +
           "<div class='mvhd'><span class='mvd'>" + esc(r.d) + "</span>" + esc(r.r) + "</div>" +
           "<div class='mvrow'><span class='mvic pub'>🚋 대중교통</span><div>" + nl(r.pub) + "</div></div>" +
           "<div class='mvrow'><span class='mvic taxi'>🚕 택시</span><div>" + nl(r.taxi) + "</div></div>" +
         "</div>";
  });
  h += "<div class='mvcard mvsum'>" +
         "<div class='mvhd'>합계 (대략)</div>" +
         "<div class='mvrow'><span class='mvic pub'>🚋 대중교통</span><div>" + esc(T.total.pub) + "<div class='mvtip'>💡 " + esc(T.tip.pub) + "</div></div></div>" +
         "<div class='mvrow'><span class='mvic taxi'>🚕 택시</span><div>" + esc(T.total.taxi) + "<div class='mvtip'>💡 " + esc(T.tip.taxi) + "</div></div></div>" +
       "</div>";
  h += "<h3 class='mvsec'>다른 플랜으로 다니려면</h3>";
  DATA.plans.forEach(function(pl){
    h += "<div class='plhd'>" + esc(pl.name) + "<span>" + esc(pl.sub) + "</span></div>";
    pl.days.forEach(function(d){
      h += "<details class='pl'><summary>" + esc(d.title) + "</summary><div class='plbd'>";
      d.rows.forEach(function(r){
        h += "<div class='plr'><span class='plt'>" + esc(r[0]) + "</span><span>" + esc(r[1]) + "</span></div>";
      });
      if (d.alt && d.alt.length){
        h += "<div class='plalt'>";
        d.alt.forEach(function(a, k){ h += "<div>대안 " + "①②③④"[k] + " " + esc(a) + "</div>"; });
        h += "</div>";
      }
      h += "</div></details>";
    });
  });
  $('moveBody').innerHTML = h;
}

var CHECK_KEY = 'hkd26_checklist_v1';
function loadCheckState(){
  try { return JSON.parse(localStorage.getItem(CHECK_KEY) || "{}"); }
  catch(e){ return {}; }
}
function saveCheckState(st){
  try { localStorage.setItem(CHECK_KEY, JSON.stringify(st)); } catch(e){}
}
var checkState = loadCheckState();

function checklistCounts(){
  var total=0, done=0;
  CHECKLIST.forEach(function(g){
    g.items.forEach(function(it){
      total++;
      if (checkState[it.id]) done++;
    });
  });
  return {total:total, done:done};
}

function renderChecklist(){
  var h = "";
  CHECKLIST.forEach(function(g){
    h += "<div class='ckcat'>" + esc(g.cat) + "</div>";
    g.items.forEach(function(it){
      var on = !!checkState[it.id];
      h += "<div class='ckitem" + (on?" on":"") + "' data-id='" + it.id + "'>" +
             "<div class='ckbox" + (on?" on":"") + "'>" + (on?"✓":"") + "</div>" +
             "<div class='ckbd'>" +
               "<div class='cktext'>" + esc(it.text) + "</div>" +
               (it.note ? "<div class='cknote'>" + esc(it.note) + "</div>" : "") +
             "</div>" +
           "</div>";
    });
  });
  $('checkBody').innerHTML = h;
  if (EDIT) decorateChecklist();
  Array.prototype.forEach.call($('checkBody').querySelectorAll('.ckitem'), function(row){
    row.addEventListener('click', function(){
      if (EDIT){ editCheck(row.dataset.id); return; }
      var id = row.dataset.id;
      checkState[id] = !checkState[id];
      saveCheckState(checkState);
      renderChecklist();
      updateCheckProg();
    });
  });
}

function updateCheckProg(){
  var c = checklistCounts();
  $('checkProg').textContent = c.done + " / " + c.total + " 완료";
}

$('btnCheckReset').addEventListener('click', function(){
  if (!confirm("체크리스트를 전체 초기화할까요?")) return;
  checkState = {};
  saveCheckState(checkState);
  renderChecklist();
  updateCheckProg();
});

/* ================= 지도 + 시트 ================= */
var map=null, tiles=null, dayLayer=null, foodLayer=null, meMarker=null, canvasRenderer=null;
var mapDay=initialDayId(), foodOn=false, mapReady=false, dayMarkers=[], selected=-1;
var TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

function sheetPeekPx(){
  var v = getComputedStyle(document.documentElement).getPropertyValue('--peek');
  return parseInt(v,10) || 238;
}

function initMap(){
  if (mapReady){ setTimeout(function(){ map.invalidateSize(); }, 60); return; }

  map = L.map('map', { zoomControl:false, preferCanvas:true, tap:true })
         .setView([41.7700,140.7300], 13);   /* 기본: 하코다테 시내 */
  tiles = L.tileLayer(TILE_URL, {
    maxZoom:18, minZoom:4, crossOrigin:true, attribution:'&copy; OpenStreetMap'
  }).addTo(map);

  canvasRenderer = L.canvas({ padding:0.4 });
  dayLayer  = L.layerGroup().addTo(map);
  foodLayer = L.layerGroup();

  rebuildMapDaybar();
  mapReady = true;
  drawDay(true);
  setTimeout(function(){ map.invalidateSize(); }, 80);
}

function rebuildMapDaybar(){
  buildDaybar($('mapDaybar'), mapDay, function(id){
    mapDay = id; selected = -1;
    rebuildMapDaybar(); drawDay(true);
  });
}

function drawDay(fit){
  if(!mapReady) return;
  dayLayer.clearLayers();
  dayMarkers = [];
  var d = dayById(mapDay);
  var LB = stopLabels(d);

  var mainPts = d.stops.filter(function(s){ return !s.alt; })
                       .map(function(s){ return [s.lat,s.lng]; });
  if (mainPts.length > 1){
    L.polyline(mainPts, {color:d.color, weight:4, opacity:.85, dashArray:"1,9", lineCap:"round"})
     .addTo(dayLayer);
  }

  d.stops.forEach(function(s,i){
    var col = CAT_COLOR[s.cat] || d.color;
    var pinHTML = s.alt
      ? "<div class='num-pin alt' style='color:"+col+";border-color:"+col+"'><span>"+LB[i]+"</span></div>"
      : "<div class='num-pin' style='background:"+d.color+"'><span>"+LB[i]+"</span></div>";

    var m = L.marker([s.lat,s.lng], {
      icon: L.divIcon({ className:"", html:pinHTML,
        iconSize:[30,30], iconAnchor:[15,28], popupAnchor:[0,-26] })
    }).bindPopup(
      "<div class='pp-c' style='color:"+col+"'>"+(s.alt ? "대안 · " : esc(s.t)+" · ")+esc(s.cat)+"</div>"+
      "<div class='pp-n'><a class='nmlink' href='"+gplace(s)+"' target='_blank' rel='noopener'>"+LB[i]+". "+esc(displayName(s))+"</a></div>"+
      (placeName(s) ? "<div class='pp-p'>"+esc(s.name)+"</div>" : "")+
      (s.note ? "<div class='pp-t'>"+esc(s.note)+"</div>" : "")+
      "<a class='pp-l' href='"+gmaps(s)+"' target='_blank' rel='noopener'>📍 길찾기</a>"
    ).addTo(dayLayer);
    m.on('click', function(){ selectStop(i, false); });
    dayMarkers.push(m);
  });

  renderSheetList(d);
  if (fit) fitDay();
}

/* 지도에서 실제로 보이는 영역 — 위: 날짜 버튼, 아래: 일정 시트가 가리는 높이(px) */
function mapCover(){
  var h = $('map').clientHeight || window.innerHeight;
  var bar = $('mapDaybar');
  var top = bar ? bar.offsetTop + bar.offsetHeight + 6 : 62;
  var bottom = $('sheet').classList.contains('open') ? Math.round(h * 0.72) : sheetPeekPx();
  return { top: top, bottom: Math.max(0, Math.min(bottom, h - top - 40)) };
}
/* 좌표를 '보이는 영역'의 가운데에 오도록 지도 이동 */
function centerVisible(ll, zoom){
  var c = mapCover();
  var pt = map.project(L.latLng(ll), zoom).add([0, (c.bottom - c.top) / 2]);
  map.setView(map.unproject(pt, zoom), zoom, {animate:true});
}

function fitDay(){
  var d = dayById(mapDay);
  var pts = d.stops.filter(function(s){ return !s.alt; })
                   .map(function(s){ return [s.lat,s.lng]; });
  if (!pts.length) pts = d.stops.map(function(s){ return [s.lat,s.lng]; });
  if (!pts.length) return;
  var c = mapCover();
  if (pts.length === 1){
    centerVisible(pts[0], 14);
    return;
  }
  map.fitBounds(L.latLngBounds(pts), {
    paddingTopLeft:[24, c.top + 8],
    paddingBottomRight:[24, c.bottom + 16]
  });
}

function renderSheetList(d){
  var h = "";
  var LB = stopLabels(d);
  d.stops.forEach(function(s,i){ h += stopHTML(s,i,d,LB[i]); });
  var el = $('stopList');
  el.innerHTML = h;
  Array.prototype.forEach.call(el.querySelectorAll('.stop'), function(row){
    row.addEventListener('click', function(e){
      if (e.target && e.target.classList.contains('go')) return;
      selectStop(parseInt(row.dataset.i,10), true);
    });
  });
}

function selectStop(i, fromList){
  selected = i;
  var d = dayById(mapDay), s = d.stops[i];

  Array.prototype.forEach.call($('stopList').querySelectorAll('.stop'), function(r){
    r.classList.toggle('sel', parseInt(r.dataset.i,10) === i);
  });
  /* 지도 핀도 선택 표시 + 맨 앞으로 */
  dayMarkers.forEach(function(mk, j){
    var pin = mk.getElement() && mk.getElement().querySelector('.num-pin');
    if (pin) pin.classList.toggle('sel', j === i);
    mk.setZIndexOffset(j === i ? 1000 : 0);
  });

  if (fromList){
    centerVisible([s.lat, s.lng], Math.max(map.getZoom(), 15));
    var m = dayMarkers[i];
    if (m){
      /* 팝업 자동 이동(autoPan)이 가운데 맞춤을 흐트러뜨리지 않도록 잠시 끄기 */
      var pp = m.getPopup();
      if (pp) pp.options.autoPan = false;
      m.openPopup();
      if (pp) pp.options.autoPan = true;
      /* 보이는 영역 위쪽(날짜 버튼)에 팝업이 가려지면 팝업은 닫고 핀만 가운데에 */
      var el = pp && pp.getElement(), c = mapCover();
      if (el){
        var h = $('map').clientHeight;
        var markerY = c.top + (h - c.top - c.bottom) / 2;
        if (markerY - 46 - el.offsetHeight < c.top) m.closePopup();
      }
    }
  } else {
    var row = $('stopList').querySelector(".stop[data-i='"+i+"']");
    if (row) row.scrollIntoView({block:'nearest', behavior:'smooth'});
  }
}

function drawFood(){
  foodLayer.clearLayers();
  FOOD.forEach(function(f){
    if (selectedCat !== 'all' && f.c !== selectedCat) return;
    if (f.lat == null) return;   /* 위치 미등록 장소는 지도에 안 그림 */
    var col = FOOD_COLOR[f.c] || "#666";
    L.circleMarker([f.lat,f.lng], {
      renderer:canvasRenderer, radius:7, weight:2,
      color:"#fff", fillColor:col, fillOpacity:1
    }).bindPopup(
      "<div class='pp-c' style='color:"+col+"'>"+esc(f.c)+(f.r?" · ★"+f.r:"")+"</div>"+
      "<div class='pp-n'><a class='nmlink' href='"+gplace(f)+"' target='_blank' rel='noopener'>"+esc(displayName(f))+"</a></div>"+
      (placeName(f) ? "<div class='pp-p'>"+esc(f.n)+"</div>" : "")+
      (f.h ? "<div class='pp-t'>🕘 "+esc(f.h)+"</div>" : "")+
      (f.m ? "<div class='pp-t'>"+esc(f.m)+"</div>" : "")+
      "<a class='pp-l' href='"+gmaps(f)+"' target='_blank' rel='noopener'>📍 길찾기</a>"
    ).addTo(foodLayer);
  });
}

/* ---------- 시트 열고 닫기 ---------- */
var sheet, grip;
function setSheet(open){
  sheet.classList.toggle('open', open);
  grip.setAttribute('aria-expanded', open ? "true" : "false");
  $('gripText').textContent = open ? "아래로 내리면 지도 넓게" : "위로 올리면 전체 일정";
  $('view-map').classList.toggle('sheetopen', open);
  setTimeout(function(){ if(map) map.invalidateSize(); }, 240);
}

function initSheet(){
  sheet = $('sheet'); grip = $('grip');
  grip.addEventListener('click', function(){
    setSheet(!sheet.classList.contains('open'));
  });

  var y0 = null;
  function start(e){ y0 = (e.touches ? e.touches[0].clientY : e.clientY); }
  function end(e){
    if (y0 === null) return;
    var y1 = (e.changedTouches ? e.changedTouches[0].clientY : e.clientY);
    var dy = y1 - y0;
    y0 = null;
    if (Math.abs(dy) < 24) return;
    setSheet(dy < 0);
  }
  grip.addEventListener('touchstart', start, {passive:true});
  grip.addEventListener('touchend', end, {passive:true});
  grip.addEventListener('mousedown', start);
  grip.addEventListener('mouseup', end);
}

/* ---------- 지도 타일 미리 저장 (구역별 줌 다르게: 시내는 세밀, 남부해안 장거리 구간은 낮은 줌) ---------- */
function lon2x(lon,z){ return Math.floor((lon+180)/360*Math.pow(2,z)); }
function lat2y(lat,z){
  var r = lat*Math.PI/180;
  return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*Math.pow(2,z));
}
function tileListForBounds(b, zooms){
  var out=[];
  zooms.forEach(function(z){
    var x1=lon2x(b[1],z), x2=lon2x(b[3],z), y1=lat2y(b[2],z), y2=lat2y(b[0],z);
    for(var x=Math.min(x1,x2); x<=Math.max(x1,x2); x++)
      for(var y=Math.min(y1,y2); y<=Math.max(y1,y2); y++)
        out.push(TILE_URL.replace("{z}",z).replace("{x}",x).replace("{y}",y));
  });
  return out;
}
/* b = [북쪽위도, 서쪽경도, 남쪽위도, 동쪽경도] */
var SAVE_AREAS = [
  { name:"하코다테 시내 (모토마치·베이·역·고료카쿠)", b:[41.8000,140.7000, 41.7560,140.7600], z:[13,14,15,16] },
  { name:"유노카와 온천·공항·수도원",                b:[41.8000,140.7600, 41.7650,140.8350], z:[12,13,14,15] }
];
var SAVE_CAP=1600;
function uniq(a){ var s={}; return a.filter(function(v){ if(s[v]) return false; s[v]=1; return true; }); }

function prefetchTiles(){
  var btn=$('btnSave'), note=$('saveNote'), bar=$('saveBar'), fill=$('saveFill');
  if(!navigator.onLine){ note.textContent = "인터넷에 연결된 상태에서 눌러주세요."; return; }

  var urls=[];
  SAVE_AREAS.forEach(function(a){ urls = urls.concat(tileListForBounds(a.b, a.z)); });
  urls = uniq(urls).slice(0, SAVE_CAP);

  btn.disabled = true; bar.hidden = false;
  var done=0, fail=0, i=0, CONC=4;
  function step(){
    if(i >= urls.length) return Promise.resolve();
    var url = urls[i++];
    return fetch(url, {mode:'cors', cache:'force-cache'})
      .catch(function(){ fail++; })
      .then(function(){
        done++;
        fill.style.width = Math.round(done/urls.length*100) + "%";
        note.textContent = "저장 중… " + done + " / " + urls.length;
        return new Promise(function(r){ setTimeout(r,30); }).then(step);
      });
  }
  var ws=[]; for(var w=0; w<CONC; w++) ws.push(step());
  Promise.all(ws).then(function(){
    btn.disabled = false;
    note.textContent = fail > urls.length/3
      ? "일부만 저장됐어요. 신호가 좋은 곳에서 한 번 더 눌러주세요."
      : "저장 완료. 하코다테 시내·유노카와·공항 지도가 오프라인에서도 보여요.";
    setTimeout(function(){ bar.hidden = true; fill.style.width = "0"; }, 2500);
  });
}

/* ================= 화면 전환 ================= */
var VIEWS = { map:'view-map', plan:'view-plan', food:'view-food', move:'view-move', check:'view-check' };
var curView = 'map';
function show(v){
  curView = v;
  Object.keys(VIEWS).forEach(function(k){ $(VIEWS[k]).hidden = (k !== v); });
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function(t){
    var on = t.dataset.v === v;
    t.classList.toggle('on', on);
    t.setAttribute('aria-selected', on ? "true" : "false");
  });
  if (v === 'map') initMap();
}
Array.prototype.forEach.call(document.querySelectorAll('.tab'), function(t){
  t.addEventListener('click', function(){ show(t.dataset.v); });
});

$('btnFit').addEventListener('click', function(){ fitDay(); });

$('btnFood').addEventListener('click', function(){
  foodOn = !foodOn;
  this.setAttribute('aria-pressed', foodOn ? "true":"false");
  if (foodOn){ foodLayer.addTo(map); drawFood(); } else { map.removeLayer(foodLayer); }
});

$('btnLoc').addEventListener('click', function(){
  if(!navigator.geolocation){ alert("이 기기에서는 위치를 쓸 수 없어요."); return; }
  var b = this; b.textContent = "…";
  navigator.geolocation.getCurrentPosition(function(p){
    b.textContent = "📍";
    if(meMarker) map.removeLayer(meMarker);
    meMarker = L.marker([p.coords.latitude,p.coords.longitude], {
      icon: L.divIcon({className:"", html:"<div class='me-dot'></div>",
                       iconSize:[18,18], iconAnchor:[9,9]})
    }).addTo(map);
    map.setView([p.coords.latitude,p.coords.longitude], 15);
  }, function(){
    b.textContent = "📍";
    alert("위치를 가져오지 못했어요. 설정에서 위치 권한과 GPS를 확인해주세요.");
  }, {enableHighAccuracy:true, timeout:10000, maximumAge:60000});
});

$('btnSave').addEventListener('click', prefetchTiles);

/* 최신 내용으로 새로고침 — 앱 파일 캐시를 비우고 다시 받아옴 */
$('btnReload').addEventListener('click', function(){
  var b = this;
  b.classList.add('spin');
  if (!navigator.onLine){
    b.classList.remove('spin');
    alert("인터넷에 연결된 상태에서 눌러주세요.");
    return;
  }
  var jobs = [];
  if (window.caches){
    jobs.push(caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        /* 지도 타일 캐시는 그대로 두고 앱 파일 캐시만 삭제 */
        if (k.indexOf('tiles') === -1) return caches.delete(k);
      }));
    }));
  }
  if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations){
    jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){
      return Promise.all(rs.map(function(r){ return r.update(); }));
    }));
  }
  Promise.all(jobs).catch(function(){}).then(function(){
    location.reload(true);
  });
});

window.addEventListener('resize', function(){
  if (map) setTimeout(function(){ map.invalidateSize(); }, 120);
});

/* ================= 날씨: Open-Meteo 예보 (16일 앞까지) → 없으면 평년값 ================= */
var WX_KEY = 'hkd26_wx_v1';
var wxStore = lsGet(WX_KEY) || {};
var WX = wxStore.days || {}, WX_AT = wxStore.at || 0;

/* 잘 보이는 6가지만: ☀️ 맑음 · 🌤️ 구름 조금 · ☁️ 흐림(안개 포함) · ☂️ 이슬비·소나기 · 🌧️ 비 · ❄️ 눈 */
function wxIcon(c){
  if (c === 0) return "☀️";
  if (c === 1 || c === 2) return "🌤️";
  if (c === 3 || c === 45 || c === 48) return "☁️";
  if ((c >= 51 && c <= 57) || (c >= 80 && c <= 82)) return "☂️";
  if ((c >= 61 && c <= 67) || c >= 95) return "🌧️";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "❄️";
  return "☁️";
}
function dayWx(d){
  var f = d.iso && WX[d.iso];
  if (f) return { min:f.min, max:f.max, icon:wxIcon(f.code), src:'fc' };
  var n = d.wxNormal || DATA.wxNormal;
  if (n) return { min:n.min, max:n.max, icon:n.icon || "", src:'normal' };
  return null;
}
function wxText(w){ return Math.round(w.min) + "℃/" + Math.round(w.max) + "℃ " + w.icon; }
function wxLine(d){
  var w = dayWx(d);
  if (!w) return "";
  var src;
  if (w.src === 'fc'){
    var t = new Date(WX_AT);
    src = "예보 · " + (t.getMonth()+1) + "/" + t.getDate() + " " + ("0"+t.getHours()).slice(-2) + ":" + ("0"+t.getMinutes()).slice(-2) + " 기준";
  } else src = "평년값 · 예보는 16일 전부터 자동 표시";
  return "<div class='wxnow'><b>" + esc(wxText(w)) + "</b> <span>" + esc(src) + "</span></div>";
}
function fetchWx(){
  if (!navigator.onLine) return;
  var isos = DAYS.map(function(d){ return d.iso; }).filter(Boolean);
  if (!isos.length) return;
  var fresh = Date.now() - WX_AT < 3 * 3600 * 1000;
  if (fresh && isos.every(function(i){ return WX[i]; })) return;
  var loc = DATA.wxLoc || { lat:41.7687, lng:140.7288 };
  var url = "https://api.open-meteo.com/v1/forecast?latitude=" + loc.lat + "&longitude=" + loc.lng +
            "&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FTokyo&forecast_days=16";
  fetch(url).then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(function(j){
    var dl = j.daily || {}, got = 0;
    (dl.time || []).forEach(function(iso, k){
      if (isos.indexOf(iso) < 0 || dl.temperature_2m_max[k] == null) return;
      WX[iso] = { min:dl.temperature_2m_min[k], max:dl.temperature_2m_max[k], code:dl.weather_code[k] };
      got++;
    });
    if (!got) return;
    WX_AT = Date.now();
    lsSet(WX_KEY, { days:WX, at:WX_AT });
    renderPlan();
    if (mapReady) rebuildMapDaybar();
  }).catch(function(){});
}

/* ================= ✏️ 수정 기능 =================
   · 수정 모드에서 일정·맛집·체크 항목을 누르면 편집 창이 열림
   · 저장하면 바로 이 기기(localStorage)에 보관 → 앱을 껐다 켜도 유지
   · "GitHub에 올리기"를 누르면 저장소의 data.json이 바뀌어 다른 기기에도 반영
*/
var EDIT = false;

function escA(s){ return esc(s).replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
function hasDraft(){ var d = lsGet(DRAFT_KEY); return !!(d && d.data); }

function saveDraft(){
  var d = lsGet(DRAFT_KEY);
  var baseSha = (d && d.data) ? d.baseSha : META.sha;
  if (!lsSet(DRAFT_KEY, { data: DATA, baseSha: baseSha, ts: Date.now() })){
    alert("이 기기에 저장하지 못했어요. (브라우저 저장공간 · 시크릿 모드 확인)");
  }
  updateEditBar();
}
function refreshAll(){
  renderPlan(); renderChips(); renderFoodList(); renderTransit(); renderChecklist(); updateCheckProg();
  if (mapReady){ rebuildMapDaybar(); drawDay(false); if (foodOn) drawFood(); }
}
function commit(){ saveDraft(); refreshAll(); }

/* ---------- 상단 수정 바 ---------- */
function updateEditBar(){
  var draft = lsGet(DRAFT_KEY), has = !!(draft && draft.data);
  var bar = $('editbar');
  bar.hidden = !(EDIT || has);
  $('btnEdit').classList.toggle('on', EDIT);
  $('btnEdDone').hidden = !EDIT;
  $('btnPush').hidden = !has;
  var t;
  if (has){
    t = "📝 이 기기에만 저장된 수정이 있어요 · 아직 GitHub 미반영";
    if (META.sha && draft.baseSha && draft.baseSha !== META.sha) t += " · ⚠️ 그 사이 원본이 바뀌었어요";
  } else {
    t = "✏️ 수정 모드 · 항목을 누르면 고칠 수 있어요";
  }
  $('ebText').textContent = t;
  if (map) setTimeout(function(){ map.invalidateSize(); }, 60);
}

function setEdit(on){
  EDIT = on;
  document.body.classList.toggle('editing', on);
  if (on && curView === 'map') show('plan');
  refreshAll();
  updateEditBar();
}

/* ---------- 편집 창 (모달) ---------- */
var formState = null;

function locStr(o){ return (o && o.lat != null) ? (+o.lat).toFixed(6) + ", " + (+o.lng).toFixed(6) : ""; }
function parseLoc(s){
  var m = /(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/.exec(String(s || ""));
  if (!m) return null;
  var lat = parseFloat(m[1]), lng = parseFloat(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: lat, lng: lng };
}

function openModal(title, bodyHTML, footHTML){
  $('mTitle').textContent = title;
  $('mBody').innerHTML = bodyHTML;
  $('mFoot').innerHTML = footHTML || "";
  $('modal').hidden = false;
  document.body.classList.add('modal-open');
}
function closeModal(){
  $('modal').hidden = true;
  document.body.classList.remove('modal-open');
}
$('mClose').addEventListener('click', closeModal);
$('modal').addEventListener('click', function(e){ if (e.target === this) closeModal(); });

/* fields: [{k, label, type:'text'|'textarea'|'select'|'check'|'loc', opts, ph, help}] */
function openForm(title, fields, values, onSave, extra){
  formState = { title:title, fields:fields, onSave:onSave, extra:extra || [], view:curView };
  var h = "";
  fields.forEach(function(f){
    var v = values[f.k] == null ? "" : values[f.k];
    var id = "f_" + f.k;
    if (f.type === 'check'){
      h += "<label class='fchk'><input type='checkbox' id='" + id + "'" + (v ? " checked" : "") + "> " + esc(f.label) + "</label>";
      return;
    }
    h += "<label class='flab' for='" + id + "'>" + esc(f.label) + "</label>";
    if (f.type === 'textarea'){
      h += "<textarea class='fin' id='" + id + "' rows='3' placeholder='" + escA(f.ph || "") + "'>" + esc(v) + "</textarea>";
    } else if (f.type === 'select'){
      var opts = f.opts.slice();
      if (v && opts.indexOf(v) < 0) opts.push(v);
      h += "<select class='fin' id='" + id + "'>" + opts.map(function(o){
        return "<option" + (o === v ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>";
    } else if (f.type === 'loc'){
      h += "<div class='floc'><input class='fin' id='" + id + "' inputmode='decimal' value='" + escA(v) + "' placeholder='41.768, 140.717'>" +
           "<button type='button' class='fbtn' id='fPick'>🗺️ 지도에서</button></div>" +
           "<div class='fhelp'>지도에서 위치를 누르거나, 구글맵에서 장소를 길게 눌러 나오는 좌표를 붙여넣어도 돼요.</div>";
    } else {
      h += "<input class='fin' id='" + id + "' value='" + escA(v) + "' placeholder='" + escA(f.ph || "") + "'>";
    }
    if (f.help) h += "<div class='fhelp'>" + esc(f.help) + "</div>";
  });
  var foot = "<div class='fleft'>" + formState.extra.map(function(b, k){
      return "<button type='button' class='fbtn" + (b.danger ? " danger" : "") + "' data-x='" + k + "'>" + esc(b.label) + "</button>";
    }).join("") + "</div>" +
    "<button type='button' class='fbtn' id='fCancel'>취소</button>" +
    "<button type='button' class='fbtn primary' id='fSave'>저장</button>";
  openModal(title, h, foot);

  $('fCancel').addEventListener('click', closeModal);
  $('fSave').addEventListener('click', function(){
    var v = readForm(fields);
    if (onSave(v) === false) return;
    closeModal();
  });
  Array.prototype.forEach.call($('mFoot').querySelectorAll('[data-x]'), function(b){
    b.addEventListener('click', function(){ formState.extra[+b.dataset.x].fn(); });
  });
  var pick = $('fPick');
  if (pick) pick.addEventListener('click', function(){
    var st = formState, vals = readForm(fields);
    pickOnMap(parseLoc(vals.loc), function(ll){
      if (ll) vals.loc = ll.lat.toFixed(6) + ", " + ll.lng.toFixed(6);
      show(st.view);
      openForm(st.title, st.fields, vals, st.onSave, st.extra);
    });
  });
}
function readForm(fields){
  var o = {};
  fields.forEach(function(f){
    var el = $("f_" + f.k);
    o[f.k] = f.type === 'check' ? el.checked : el.value.trim();
  });
  return o;
}
/* 빈 값이면 필드를 지움 */
function setOpt(o, k, v){ if (v) o[k] = v; else delete o[k]; }

/* ---------- 지도에서 위치 고르기 ---------- */
var pickCb = null, pickBound = false;
function pickOnMap(start, cb){
  closeModal();
  show('map');
  if (!pickBound){
    map.on('click', function(e){
      if (!pickCb) return;
      var f = pickCb; pickCb = null; $('pickbar').hidden = true; f(e.latlng);
    });
    pickBound = true;
  }
  pickCb = cb;
  $('pickbar').hidden = false;
  if (start) setTimeout(function(){ map.setView([start.lat, start.lng], Math.max(map.getZoom(), 15)); }, 120);
}
$('btnPickCancel').addEventListener('click', function(){
  if (!pickCb) return;
  var f = pickCb; pickCb = null; $('pickbar').hidden = true; f(null);
});

/* ---------- 일정 ---------- */
var STOP_FIELDS = [
  { k:'t',    label:'시간', ph:'예: 18:00 · 13:30~15:00 (대안은 비워도 됨)' },
  { k:'name', label:'일정 이름' },
  { k:'cat',  label:'분류', type:'select', opts:Object.keys(CAT_COLOR) },
  { k:'alt',  label:'대안 일정 (번호 대신 A·B로 표시, 동선에서 제외)', type:'check' },
  { k:'move', label:'여기까지 이동 방법 (선택)', ph:'예: 전차 5분 · 택시 10분' },
  { k:'note', label:'메모 (선택)', type:'textarea' },
  { k:'g',    label:'구글맵 검색 이름 (선택)', ph:'예: Goryokaku Tower', help:'이름을 누르면 구글맵에서 이 이름으로 장소를 찾아요.' },
  { k:'loc',  label:'위치 (위도, 경도)', type:'loc' }
];
function editStop(dayId, i){
  var d = dayById(dayId), isNew = i < 0;
  var last = d.stops[d.stops.length - 1];
  var s = isNew ? { t:"", name:"", cat:"관광", lat:(last||{}).lat, lng:(last||{}).lng } : d.stops[i];
  if (isNew && s.lat == null && map){ var c = map.getCenter(); s.lat = c.lat; s.lng = c.lng; }
  var vals = { t:s.t, name:s.name, cat:s.cat, alt:!!s.alt, move:s.move, note:s.note, g:s.g, loc:locStr(s) };
  var extra = isNew ? [] : [
    { label:"▲", fn:function(){ if (i > 0){ var a = d.stops.splice(i,1)[0]; d.stops.splice(i-1,0,a); commit(); } closeModal(); } },
    { label:"▼", fn:function(){ if (i < d.stops.length-1){ var a = d.stops.splice(i,1)[0]; d.stops.splice(i+1,0,a); commit(); } closeModal(); } },
    { label:"삭제", danger:true, fn:function(){
        if (!confirm("'" + s.name + "' 일정을 지울까요?")) return;
        d.stops.splice(i,1); commit(); closeModal(); } }
  ];
  openForm(isNew ? "Day " + dayLabel(d) + " 일정 추가" : "일정 수정", STOP_FIELDS, vals, function(v){
    if (!v.name){ alert("일정 이름을 적어주세요."); return false; }
    var ll = parseLoc(v.loc);
    if (!ll){ alert("위치를 '위도, 경도' 형식으로 넣거나 🗺️ 지도에서 골라주세요."); return false; }
    var o = isNew ? {} : d.stops[i];
    if (o.g !== v.g){ delete o.gid; delete o.url; }
    o.t = v.t; o.name = v.name; o.cat = v.cat;
    setOpt(o, 'alt', v.alt); setOpt(o, 'move', v.move); setOpt(o, 'note', v.note); setOpt(o, 'g', v.g);
    o.lat = ll.lat; o.lng = ll.lng;
    if (isNew) d.stops.push(o);
    commit();
  }, extra);
}

var DAY_FIELDS = [
  { k:'theme',   label:'제목' },
  { k:'date',    label:'날짜 표시', ph:'예: 12/18 (금)' },
  { k:'iso',     label:'날짜 (YYYY-MM-DD)', ph:'2026-12-18', help:'오늘 날짜면 앱이 자동으로 그날을 보여줘요.' },
  { k:'weather', label:'날씨 (선택)' },
  { k:'memo',    label:'메모 (선택)', type:'textarea' }
];
function renumberDays(){ DAYS.forEach(function(d, k){ d.id = k + 1; }); }
function editDay(dayId){
  var isNew = dayId < 0;
  var d = isNew ? { theme:"새 날짜", date:"", iso:"", stops:[] } : dayById(dayId);
  var idx = DAYS.indexOf(d);
  var extra = isNew ? [] : [
    { label:"날짜 삭제", danger:true, fn:function(){
        if (DAYS.length < 2){ alert("날짜가 하나뿐이라 지울 수 없어요."); return; }
        if (!confirm("Day " + dayLabel(d) + " 전체(일정 " + d.stops.length + "개)를 지울까요?")) return;
        DAYS.splice(idx, 1); renumberDays(); planDay = mapDay = DAYS[0].id; commit(); closeModal(); } }
  ];
  openForm(isNew ? "날짜 추가" : "Day " + dayLabel(d) + " 정보 수정", DAY_FIELDS, d, function(v){
    if (v.iso && !/^\d{4}-\d{2}-\d{2}$/.test(v.iso)){ alert("날짜는 2026-12-18 처럼 적어주세요."); return false; }
    d.theme = v.theme || "일정"; d.date = v.date; d.iso = v.iso;
    setOpt(d, 'weather', v.weather); setOpt(d, 'memo', v.memo);
    if (isNew){
      var prev = DAYS[DAYS.length - 1];
      d.color = ["#1F4E79","#2C6E8F","#5B4E8C","#2F7566","#A5452E"][DAYS.length % 5];
      var h = (prev.stops[0] || P_HOTEL());
      d.stops.push({ t:"09:00", name:"새 일정", cat:"관광", lat:h.lat, lng:h.lng });
      DAYS.push(d); renumberDays(); planDay = mapDay = d.id;
    }
    commit();
  }, extra);
}
function P_HOTEL(){
  for (var a = 0; a < DAYS.length; a++) for (var b = 0; b < DAYS[a].stops.length; b++)
    if (/호텔|숙소/.test(DAYS[a].stops[b].name)) return DAYS[a].stops[b];
  return { lat:41.7613, lng:140.7162 };
}

function decoratePlan(){
  var body = $('planBody'), d = dayById(planDay);
  var head = body.querySelector('.dayhead');
  if (head){
    var b = document.createElement('button');
    b.type = "button"; b.className = "edhead"; b.textContent = "✏️ 날짜 정보 수정";
    b.addEventListener('click', function(){ editDay(d.id); });
    head.appendChild(b);
  }
  Array.prototype.forEach.call(body.querySelectorAll('.stop'), function(row){
    row.addEventListener('click', function(e){
      if (e.target.closest('a')) return;
      editStop(d.id, parseInt(row.dataset.i, 10));
    });
  });
  var wrap = document.createElement('div');
  wrap.className = "addrow";
  wrap.innerHTML = "<button type='button' class='addbtn' id='addStop'>+ 일정 추가</button>" +
                   "<button type='button' class='addbtn ghost' id='addDay'>+ 날짜 추가</button>";
  body.appendChild(wrap);
  $('addStop').addEventListener('click', function(){ editStop(d.id, -1); });
  $('addDay').addEventListener('click', function(){ editDay(-1); });
}

/* ---------- 맛집 · 명소 ---------- */
var FOOD_FIELDS = [
  { k:'n', label:'이름' },
  { k:'c', label:'분류', type:'select', opts:CAT_ORDER },
  { k:'h', label:'영업시간 (선택)', ph:'예: 매일 11:00~21:00' },
  { k:'m', label:'메모 (선택)', type:'textarea' },
  { k:'g', label:'구글맵 검색 이름 (선택)', ph:'예: Lucky Pierrot Bay Area' },
  { k:'loc', label:'위치 (위도, 경도 · 비워도 됨)', type:'loc' }
];
function editFood(idx){
  var isNew = idx < 0;
  var f = isNew ? { n:"", c:(selectedCat !== 'all' ? selectedCat : "식사") } : FOOD[idx];
  if (isNew && map){ var c = map.getCenter(); f.lat = c.lat; f.lng = c.lng; }

  var vals = { n:f.n, c:f.c, h:f.h, m:f.m, g:f.g, loc:locStr(f) };
  var extra = isNew ? [] : [
    { label:"삭제", danger:true, fn:function(){
        if (!confirm("'" + f.n + "'을(를) 지울까요?")) return;
        FOOD.splice(idx,1); commit(); closeModal(); } }
  ];
  openForm(isNew ? "장소 추가" : "장소 수정", FOOD_FIELDS, vals, function(v){
    if (!v.n){ alert("이름을 적어주세요."); return false; }
    var ll = parseLoc(v.loc);
    if (v.loc && !ll){ alert("위치를 '위도, 경도' 형식으로 넣거나 🗺️ 지도에서 골라주세요. (비워두면 지도에는 안 보여요)"); return false; }
    var o = isNew ? {} : FOOD[idx];
    if (o.g !== v.g){ delete o.gid; delete o.url; }
    o.n = v.n; o.c = v.c;
    setOpt(o, 'h', v.h); setOpt(o, 'm', v.m); setOpt(o, 'g', v.g);
    if (ll){ o.lat = ll.lat; o.lng = ll.lng; } else { delete o.lat; delete o.lng; }
    if (isNew) FOOD.push(o);
    commit();
  }, extra);
}
function decorateFood(){
  var body = $('foodBody');
  Array.prototype.forEach.call(body.querySelectorAll('.fcard'), function(card){
    card.addEventListener('click', function(e){
      if (e.target.closest('a')) return;
      editFood(parseInt(card.dataset.idx, 10));
    });
  });
  var b = document.createElement('button');
  b.type = "button"; b.className = "addbtn"; b.textContent = "+ 장소 추가";
  b.addEventListener('click', function(){ editFood(-1); });
  body.appendChild(b);
}

/* ---------- 체크리스트 ---------- */
var CHECK_FIELDS = [ { k:'text', label:'할 일' }, { k:'note', label:'메모 (선택)' } ];
function findCheck(id){
  for (var g = 0; g < CHECKLIST.length; g++)
    for (var i = 0; i < CHECKLIST[g].items.length; i++)
      if (CHECKLIST[g].items[i].id === id) return { g:CHECKLIST[g], i:i };
  return null;
}
function editCheck(id, group){
  var hit = id ? findCheck(id) : null, isNew = !hit;
  var it = isNew ? { text:"", note:"" } : hit.g.items[hit.i];
  var extra = isNew ? [] : [
    { label:"삭제", danger:true, fn:function(){
        if (!confirm("'" + it.text + "'을(를) 지울까요?")) return;
        hit.g.items.splice(hit.i,1); commit(); closeModal(); } }
  ];
  openForm(isNew ? "할 일 추가" : "할 일 수정", CHECK_FIELDS, it, function(v){
    if (!v.text){ alert("할 일을 적어주세요."); return false; }
    var o = isNew ? { id:"u" + Date.now().toString(36) } : it;
    o.text = v.text; setOpt(o, 'note', v.note);
    if (isNew) group.items.push(o);
    commit();
  }, extra);
}
function decorateChecklist(){
  var body = $('checkBody');
  Array.prototype.forEach.call(body.querySelectorAll('.ckcat'), function(el, gi){
    var g = CHECKLIST[gi];
    el.classList.add('edcat');
    el.addEventListener('click', function(){
      var name = prompt("분류 이름을 바꿔요. (비우면 분류와 항목을 모두 지워요)", g.cat);
      if (name === null) return;
      name = name.trim();
      if (!name){
        if (!confirm("'" + g.cat + "' 분류와 항목 " + g.items.length + "개를 지울까요?")) return;
        CHECKLIST.splice(gi,1);
      } else g.cat = name;
      commit();
    });
    var add = document.createElement('button');
    add.type = "button"; add.className = "addbtn small"; add.textContent = "+ 항목 추가";
    add.addEventListener('click', function(){ editCheck(null, g); });
    var next = el.nextElementSibling;
    while (next && next.classList.contains('ckitem')) next = next.nextElementSibling;
    body.insertBefore(add, next);
  });
  var b = document.createElement('button');
  b.type = "button"; b.className = "addbtn ghost"; b.textContent = "+ 분류 추가";
  b.addEventListener('click', function(){
    var name = prompt("새 분류 이름", "");
    if (!name || !name.trim()) return;
    CHECKLIST.push({ cat:name.trim(), items:[] }); commit();
  });
  body.appendChild(b);
}

/* ---------- 더보기 메뉴: GitHub 설정 · JSON 직접 편집 · 되돌리기 ---------- */
function openMenu(){
  openModal("수정 메뉴",
    "<button type='button' class='mitem' id='mGh'>🔑 GitHub 연결 설정<span>'GitHub에 올리기'에 필요한 토큰 입력</span></button>" +
    "<button type='button' class='mitem' id='mJson'>🧾 전체 데이터 직접 편집 (JSON)<span>교통 탭 · 다른 플랜 · 색상까지 모두</span></button>" +
    "<button type='button' class='mitem' id='mExport'>💾 데이터 파일로 받기<span>지금 내용을 data.json 으로 저장</span></button>" +
    "<button type='button' class='mitem danger' id='mDiscard'>↩️ 이 기기 수정 버리기<span>GitHub에 있는 원본으로 되돌려요</span></button>");
  $('mGh').addEventListener('click', function(){ openGhSettings(false); });
  $('mJson').addEventListener('click', openJson);
  $('mExport').addEventListener('click', function(){
    var blob = new Blob([JSON.stringify(DATA, null, 1) + "\n"], { type:'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = "data.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  });
  $('mDiscard').addEventListener('click', function(){
    if (!hasDraft()){ alert("버릴 수정 내용이 없어요."); return; }
    if (!confirm("이 기기에서 고친 내용을 모두 버리고 원본으로 되돌릴까요?")) return;
    lsDel(DRAFT_KEY); location.reload();
  });
}

function openJson(){
  openModal("전체 데이터 직접 편집",
    "<div class='fhelp' style='margin-top:0'>형식(쉼표 · 따옴표)이 틀리면 저장되지 않아요. 저장하면 이 기기에 보관되고, GitHub에 올리기로 반영해요.</div>" +
    "<textarea class='fin mono' id='jsonText' rows='16' spellcheck='false'>" + esc(JSON.stringify(DATA, null, 1)) + "</textarea>",
    "<div class='fleft'></div><button type='button' class='fbtn' id='jCancel'>취소</button>" +
    "<button type='button' class='fbtn primary' id='jSave'>저장</button>");
  $('jCancel').addEventListener('click', closeModal);
  $('jSave').addEventListener('click', function(){
    var obj;
    try { obj = JSON.parse($('jsonText').value); }
    catch(e){ alert("형식이 올바르지 않아요.\n" + e.message); return; }
    if (!obj || !Array.isArray(obj.days) || !obj.days.length || !Array.isArray(obj.food) || !Array.isArray(obj.checklist)){
      alert("days · food · checklist 항목이 있어야 해요."); return;
    }
    var d = lsGet(DRAFT_KEY);
    lsSet(DRAFT_KEY, { data:obj, baseSha:(d && d.data) ? d.baseSha : META.sha, ts:Date.now() });
    location.reload();
  });
}

function openGhSettings(thenPush){
  var c = ghCfg();
  openModal("GitHub 연결 설정",
    "<div class='fhelp' style='margin-top:0'>올리기를 하려면 이 저장소에 쓸 수 있는 토큰이 필요해요. 토큰은 <b>이 기기에만</b> 저장돼요.</div>" +
    "<ol class='ghsteps'>" +
      "<li>GitHub → 오른쪽 위 프로필 → <b>Settings</b> → <b>Developer settings</b></li>" +
      "<li><b>Personal access tokens → Fine-grained tokens → Generate new token</b></li>" +
      "<li>Repository access: <b>Only select repositories</b> → <b>" + esc(c.repo.split('/')[1]) + "</b></li>" +
      "<li>Permissions → Repository → <b>Contents: Read and write</b></li>" +
      "<li>만든 토큰(github_pat_…)을 아래에 붙여넣기</li>" +
    "</ol>" +
    "<label class='flab' for='ghToken'>토큰</label><input class='fin' id='ghToken' type='password' autocomplete='off' value='" + escA(c.token) + "' placeholder='github_pat_...'>" +
    "<label class='flab' for='ghRepo'>저장소</label><input class='fin' id='ghRepo' value='" + escA(c.repo) + "'>" +
    "<label class='flab' for='ghBranch'>브랜치</label><input class='fin' id='ghBranch' value='" + escA(c.branch) + "'>",
    "<div class='fleft'><button type='button' class='fbtn danger' id='ghClear'>토큰 지우기</button></div>" +
    "<button type='button' class='fbtn' id='ghCancel'>취소</button><button type='button' class='fbtn primary' id='ghSave'>저장</button>");
  $('ghCancel').addEventListener('click', closeModal);
  $('ghClear').addEventListener('click', function(){
    var cur = ghCfg(); cur.token = ''; lsSet(GH_KEY, cur); closeModal(); alert("토큰을 지웠어요.");
  });
  $('ghSave').addEventListener('click', function(){
    var repo = $('ghRepo').value.trim() || DEFAULT_REPO;
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)){ alert("저장소는 '사용자이름/저장소이름' 형식이에요."); return; }
    lsSet(GH_KEY, { token:$('ghToken').value.trim(), repo:repo, branch:$('ghBranch').value.trim() || DEFAULT_BRANCH });
    closeModal();
    if (thenPush) pushToGitHub();
  });
}

/* ---------- GitHub에 올리기 ---------- */
var pushing = false;
function pushToGitHub(){
  if (pushing) return;
  var cfg = ghCfg();
  if (!cfg.token){ openGhSettings(true); return; }
  if (!navigator.onLine){ alert("인터넷에 연결된 상태에서 눌러주세요. 수정 내용은 이 기기에 안전하게 저장돼 있어요."); return; }
  var btn = $('btnPush');
  pushing = true; btn.disabled = true; btn.textContent = "올리는 중…";
  var api = ghApi(cfg);
  function done(){ pushing = false; btn.disabled = false; btn.textContent = "GitHub에 올리기"; }

  fetch(api + '?ref=' + encodeURIComponent(cfg.branch) + '&t=' + Date.now(), { headers:ghHeaders(cfg), cache:'no-store' })
    .then(function(r){
      if (r.status === 404) return null;
      if (!r.ok) throw { status:r.status };
      return r.json();
    })
    .then(function(cur){
      var remoteSha = cur && cur.sha;
      var draft = lsGet(DRAFT_KEY), base = draft && draft.baseSha;
      if (remoteSha && base && remoteSha !== base &&
          !confirm("그 사이 다른 기기에서 먼저 고쳐서 올린 내용이 있어요.\n지금 이 기기 내용으로 덮어쓸까요?\n(취소하면 아무것도 바뀌지 않아요)")) throw { cancel:true };
      var body = { message:"웹에서 일정 수정", content:b64encode(JSON.stringify(DATA, null, 1) + "\n"), branch:cfg.branch };
      if (remoteSha) body.sha = remoteSha;
      return fetch(api, { method:'PUT', headers:ghHeaders(cfg, { 'Content-Type':'application/json' }), body:JSON.stringify(body) })
        .then(function(r){
          if (!r.ok) return r.json().catch(function(){ return {}; }).then(function(j){ throw { status:r.status, msg:j.message }; });
          return r.json();
        });
    })
    .then(function(res){
      done();
      META.sha = res.content && res.content.sha;
      lsSet(LAST_KEY, { data:DATA, sha:META.sha });
      lsDel(DRAFT_KEY);
      updateEditBar();
      alert("GitHub에 올렸어요! 다른 기기에서는 ⟳ 새로고침하면 바로 보여요.");
    })
    .catch(function(err){
      done();
      if (err && err.cancel) return;
      var s = err && err.status, m;
      if (s === 401) m = "토큰이 틀렸거나 만료됐어요. 메뉴 → GitHub 연결 설정에서 다시 넣어주세요.";
      else if (s === 403 || s === 404) m = "토큰 권한을 확인해주세요. (이 저장소 · Contents: Read and write)";
      else if (s === 409 || s === 422) m = "그 사이 원본이 바뀌어서 충돌했어요. 한 번 더 눌러주세요.";
      else m = "올리지 못했어요. 인터넷 연결을 확인해주세요.";
      alert(m + (err && err.msg ? "\n(" + err.msg + ")" : "") + "\n\n수정 내용은 이 기기에 그대로 저장돼 있어요.");
    });
}

$('btnEdit').addEventListener('click', function(){ setEdit(!EDIT); });
$('btnEdDone').addEventListener('click', function(){ setEdit(false); });
$('btnEdMore').addEventListener('click', openMenu);
$('btnPush').addEventListener('click', pushToGitHub);

/* ================= 시작 ================= */
netUpdate();
initSheet();
renderPlan();
renderChips();
renderFoodList();
renderTransit();
renderChecklist();
updateCheckProg();
show('map');
updateEditBar();
fetchWx();

} /* runApp */

})();
