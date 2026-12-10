/* Emanet Yönetim — Instagram sekmesi: Instagram yapay zekâ botunun ayarları, bilgi tabanı (prompt), deneme ve olay kaydı.
   admin.js'e dokunmaz: kendi sekmesini, sayfasını ve stil dosyasını (ig.css) kendisi ekler; yalnız ../ig.php ile konuşur. */
(function () {
  "use strict";
  var KEY = "emanet-online", info = null, pr = null, loaded = false, timer = 0;
  var $ = function (id) { return document.getElementById(id); };
  function sess() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function api(r, body) { var s = sess();
    return fetch("../ig.php?r=" + r, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (s && s.token || "") }, body: JSON.stringify(body || {}), credentials: "omit", cache: "no-store" })
      .then(function (x) { return x.json().catch(function () { return { ok: false, error: "server" }; }); })
      .catch(function () { return { ok: false, error: "net" }; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function dtt(ms) { return ms ? new Date(+ms).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }) : "—"; }
  function toast(t) { var d = document.createElement("div"); d.className = "igToast"; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  function authErr(r) { if (r.error === "admin_reauth" || r.error === "unauthorized") { localStorage.removeItem(KEY); location.replace("../giris.html"); return true; } return false; }
  var KIND = { dm: "DM yanıtı", yorum: "Yoruma yanıt", yorum_dm: "Fiyat → DM", begeni: "Beğeni", devir: "İnsana devredildi", devirde: "Devirde (sessiz)",
    sinir: "Günlük sınır doldu", kapali: "Bot kapalıyken", hata: "Hata", atlandi: "Yanıtlanmadı", dm_ek: "Metinsiz mesaj" };
  var ERR = { bad_token: "Token biçimi tanınmadı.", bad_secret: "Uygulama gizli anahtarı 32 karakterlik olmalı.", missing: "Önce hesap ID'si ve token girilmeli.", too_short: "Metin çok kısa.", too_long: "Metin çok uzun (en fazla 40.000 karakter).", forbidden: "Yetki yok.", ai: "Yapay zekâ yanıt vermedi.", graph: "Instagram isteği başarısız." };

  /* ---------- sekme ve sayfa iskeleti ---------- */
  var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "ig.css?v=1"; document.head.appendChild(css);
  var tabs = $("tabs"), app = $("app"); if (!tabs || !app) return;
  var a = document.createElement("a"); a.href = "#ig"; a.dataset.t = "ig"; a.textContent = "Instagram"; tabs.appendChild(a);
  var main = document.createElement("main"); main.dataset.tab = "ig"; main.hidden = true;
  main.innerHTML =
    '<section class="card"><div class="ch wrap"><h2>Instagram yapay zekâ botu <span class="muted">@emanetonlineapp</span></h2><div class="filters"><label class="igSw"><input type="checkbox" id="igOn"><span>Bot açık</span></label></div></div>' +
      '<div id="igWarn"></div><section class="kpis in" id="igKpi"></section>' +
      '<p class="note">Kurallar: DM\'ye DM\'den yanıt verir · yalnız emoji olan yorumu beğenir · fiyat soran yoruma fiyatı DM\'den gönderip yoruma not düşer · uygulamayla ilgili diğer yorumlara sistemle ilgili kısa yanıt yazar · spam/alakasız yorumlara dokunmaz · insan gereken DM\'de "ekibimiz dönecek" der ve o kişiye 24 saat susar.</p></section>' +
    '<details class="card igSet" id="igPr"><summary><b>Bilgi tabanı (prompt)</b><span id="igPrSum" class="muted"></span></summary><div id="igPrBody"><p class="note">Yükleniyor…</p></div></details>' +
    '<details class="card igSet" id="igTest"><summary><b>Dene</b><span class="muted">Instagram\'a bir şey gönderilmez</span></summary>' +
      '<div class="igRow"><div class="seg" id="igTMode"><button data-v="dm" class="on">DM</button><button data-v="yorum">Yorum</button></div></div>' +
      '<textarea id="igTIn" class="igIn" rows="3" placeholder="Örnek: Merhaba, Online paket ne kadar?"></textarea>' +
      '<div class="igAct"><button class="btn pri" id="igTGo">Botun yanıtını gör</button><span id="igTMsg" class="muted"></span></div><div id="igTOut"></div></details>' +
    '<details class="card igSet" id="igCfg"><summary><b>Meta bağlantısı ve ayarlar</b><span id="igCfgSum" class="muted"></span></summary><div id="igCfgBody"></div></details>' +
    '<section class="card"><div class="ch"><h2>Son olaylar</h2><span class="muted">son 200</span></div><div id="igLog" class="igLog"></div></section>';
  app.appendChild(main);

  var others = function () { return Array.prototype.filter.call(document.querySelectorAll("main[data-tab]"), function (m) { return m !== main; }); };
  function isIg() { return (location.hash || "").slice(1).split("/")[0] === "ig"; }
  function apply() {
    var on = isIg();
    if (main.hidden === on) main.hidden = !on;
    if (!on) { stop(); return; }
    others().forEach(function (m) { if (!m.hidden) m.hidden = true; });
    document.querySelectorAll("#tabs a").forEach(function (x) { x.classList.toggle("on", x === a); });
    if (!loaded) { loaded = true; load(); }
    start();
  }
  window.addEventListener("hashchange", function () { setTimeout(apply, 0); });
  // admin.js bilinmeyen sekmeyi Özet'e çevirir; Instagram açıkken başka bir sayfa görünür olursa geri al
  var mo = new MutationObserver(function () { if (isIg()) apply(); });
  others().forEach(function (m) { mo.observe(m, { attributes: true, attributeFilter: ["hidden"] }); });
  var wait = setInterval(function () { if (!app.hidden) { clearInterval(wait); apply(); } }, 300);
  function start() { if (!timer) timer = setInterval(function () { if (!document.hidden && isIg()) load(); }, 60000); }
  function stop() { if (timer) { clearInterval(timer); timer = 0; } }
  var rf = $("refresh"); if (rf) rf.addEventListener("click", function () { if (isIg()) load(); });

  /* ---------- veri ---------- */
  function load() {
    return api("admin_info").then(function (r) {
      if (!r.ok) { if (!authErr(r)) $("igWarn").innerHTML = '<p class="note bad">Yüklenemedi (' + esc(r.error) + ").</p>"; return; }
      info = r; head(); cfg(); logs();
    });
  }
  function head() {
    var s = info.set, t = s.today || {};
    $("igOn").checked = s.on;
    var w = [];
    if (!s.claudeKey) w.push("Claude anahtarı yok: YZ sekmesi › Canlı Destek ayarlarından girilen anahtar kullanılır.");
    if (!s.igId || !s.token) w.push("Meta bağlantısı eksik: aşağıda Instagram hesap ID'si ve token girilmeli.");
    if (!s.secret) w.push("Uygulama gizli anahtarı (App Secret) girilmedi; webhook mesajları doğrulanamaz.");
    if (s.err) w.push("Son hata: " + s.err);
    $("igWarn").innerHTML = w.map(function (x) { return '<p class="note bad">' + esc(x) + "</p>"; }).join("");
    var k = [["DM yanıtı", t.dm || 0], ["Yoruma yanıt", t.yorum || 0], ["Fiyat → DM", t.yorum_dm || 0], ["Beğeni", t.begeni || 0], ["Sınıra takılan", t.sinir || 0], ["Hata", t.hata || 0, !!t.hata]];
    $("igKpi").innerHTML = k.map(function (x) { return '<div class="kpi' + (x[2] ? " hl" : "") + '"><div class="n">' + x[1] + '</div><div class="l">' + x[0] + '</div><div class="s">bugün</div></div>'; }).join("");
  }
  $("igOn").addEventListener("change", function () { var v = this.checked;
    api("admin_set", { on: v }).then(function (r) { if (!r.ok) { authErr(r) || toast(ERR[r.error] || "Kaydedilemedi."); return; } info.set = r.set; head(); toast(v ? "Bot açıldı." : "Bot kapatıldı."); }); });

  function cfg() {
    var s = info.set;
    $("igCfgSum").textContent = (s.igId && s.token ? "bağlı" : "bağlı değil") + (s.lastHook ? " · son webhook " + dtt(s.lastHook) : "");
    if ($("igCfgBody").dataset.ok) return; $("igCfgBody").dataset.ok = "1";
    $("igCfgBody").innerHTML =
      '<div class="igGrid">' +
        f("Instagram hesap ID'si", '<input id="igId" inputmode="numeric" autocomplete="off">') +
        f("Instagram token (sistem kullanıcısı)", '<input id="igTok" type="password" autocomplete="off" placeholder="' + esc(s.token || "girilmedi") + '">') +
        f("Uygulama gizli anahtarı (App Secret)", '<input id="igSec" type="password" autocomplete="off" placeholder="' + esc(s.secret || "girilmedi") + '">') +
        f("Kişi başına günlük yanıt", '<input id="igLim" type="number" min="1" max="100">') +
        f("Model", '<input id="igModel" autocomplete="off">') +
        f("Fiyat yorumuna yazılan not", '<input id="igNote" autocomplete="off">') +
      "</div>" +
      '<div class="igAct"><button class="btn pri" id="igSave">Kaydet</button><button class="btn" id="igSub">Instagram\'ı webhook\'a abone et</button><span id="igCfgMsg" class="muted"></span></div>' +
      '<div class="igHook"><p class="note">Meta › Emanet › Instagram API › Configure webhooks alanına bunları gir, sonra <b>messages</b> ve <b>comments</b> alanlarına abone ol:</p>' +
        '<p><span class="muted">Callback URL</span><code>' + esc(s.hook) + '</code></p><p><span class="muted">Verify token</span><code>' + esc(s.verify) + "</code></p></div>";
    $("igId").value = s.igId; $("igLim").value = s.limit; $("igModel").value = s.model; $("igNote").value = s.dmNote;
    $("igSave").onclick = function () {
      var b = { igId: $("igId").value.trim(), limit: +$("igLim").value, model: $("igModel").value.trim(), dmNote: $("igNote").value.trim() };
      if ($("igTok").value.trim()) b.token = $("igTok").value.trim();
      if ($("igSec").value.trim()) b.secret = $("igSec").value.trim();
      $("igCfgMsg").textContent = "Kaydediliyor…";
      api("admin_set", b).then(function (r) { if (!r.ok) { if (!authErr(r)) $("igCfgMsg").textContent = ERR[r.error] || "Kaydedilemedi."; return; }
        info.set = r.set; $("igTok").value = ""; $("igSec").value = ""; $("igTok").placeholder = r.set.token || "girilmedi"; $("igSec").placeholder = r.set.secret || "girilmedi";
        $("igCfgMsg").textContent = ""; head(); cfg(); toast("Ayarlar kaydedildi."); });
    };
    $("igSub").onclick = function () { $("igCfgMsg").textContent = "Abone ediliyor…";
      api("admin_subscribe").then(function (r) { if (!r.ok) { if (!authErr(r)) $("igCfgMsg").textContent = (ERR[r.error] || "Olmadı.") + (r.detail ? " " + r.detail : ""); return; }
        info.set = r.set; $("igCfgMsg").textContent = "Abone edildi."; head(); }); };
  }
  function f(l, inp) { return '<div class="igF"><label>' + l + "</label>" + inp + "</div>"; }

  function logs() {
    var L = info.log, box = $("igLog");
    if (!L.length) { box.innerHTML = '<div class="igEmpty">Henüz olay yok.</div>'; return; }
    box.innerHTML = L.map(function (e) {
      return '<div class="igE' + (e.ok ? "" : " bad") + '"><div class="igEh"><span class="pill k-' + esc(e.kind) + '">' + esc(KIND[e.kind] || e.kind) + "</span><b>" + esc(e.uname ? "@" + e.uname : e.who) + '</b><small class="muted">' + dtt(e.at) + "</small></div>" +
        (e.in ? '<div class="igIn1">' + esc(e.in) + "</div>" : "") + (e.out ? '<div class="igOut1">' + esc(e.out) + "</div>" : "") + "</div>";
    }).join("");
  }

  /* ---------- bilgi tabanı ---------- */
  function prLoad(r) {
    pr = r; prSum();
    $("igPrBody").innerHTML =
      '<p class="note">Instagram botu her yanıtta bu metni okur: nasıl konuşacağı, Emanet özellikleri, fiyatlar, sık sorulanlar. Uygulama güncellenince (fiyat, yeni özellik, kural) burada düzeltip Kaydet\'e bas; bir sonraki mesajdan itibaren geçerli olur. DM/yorum kuralları ve günlük sınır bu metinden bağımsızdır.</p>' +
      '<textarea id="igPrT" class="igPrT" spellcheck="false"></textarea>' +
      '<div class="igAct"><button class="btn pri" id="igPrSave">Kaydet</button><button class="btn" id="igPrUndo">Kaydedilmemiş değişiklikleri geri al</button>' +
      (pr.custom ? '<button class="btn ghost" id="igPrReset">Varsayılan metne dön</button>' : "") + '<span id="igPrMsg" class="muted"></span></div>';
    var t = $("igPrT"); t.value = pr.text; cnt(); t.addEventListener("input", cnt);
    $("igPrSave").onclick = function () {
      if (t.value.trim().length < 50) { $("igPrMsg").textContent = "Metin çok kısa."; return; }
      $("igPrMsg").textContent = "Kaydediliyor…";
      api("admin_prompt", { do: "save", text: t.value }).then(function (r) { if (!r.ok) { if (!authErr(r)) $("igPrMsg").textContent = ERR[r.error] || "Kaydedilemedi."; return; } prLoad(r); toast("Bilgi tabanı kaydedildi."); });
    };
    $("igPrUndo").onclick = function () { t.value = pr.text; cnt(); };
    if ($("igPrReset")) $("igPrReset").onclick = function () {
      if (!confirm("Yaptığın değişiklikler silinip varsayılan metne dönülsün mü?")) return;
      api("admin_prompt", { do: "reset" }).then(function (r) { if (!r.ok) { authErr(r) || toast("Olmadı."); return; } prLoad(r); toast("Varsayılan metne dönüldü."); });
    };
  }
  function prSum() { $("igPrSum").textContent = pr ? (pr.custom ? "düzenlendi · " + dtt(pr.at) : "varsayılan metin") : ""; }
  function cnt() { var t = $("igPrT"), m = $("igPrMsg"); if (!t || !m) return; var ch = t.value !== pr.text; m.textContent = t.value.length.toLocaleString("tr-TR") + " karakter" + (ch ? " · kaydedilmemiş değişiklik var" : ""); m.classList.toggle("warn", ch); }
  $("igPr").addEventListener("toggle", function () {
    if (!this.open || pr) return;
    api("admin_prompt", {}).then(function (r) { if (!r.ok) { if (!authErr(r)) $("igPrBody").innerHTML = '<p class="note bad">Yüklenemedi.</p>'; return; } prLoad(r); });
  });

  /* ---------- deneme ---------- */
  var tmode = "dm";
  $("igTMode").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; tmode = b.dataset.v;
    this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); });
  $("igTGo").addEventListener("click", function () {
    var v = $("igTIn").value.trim(); if (!v) return;
    $("igTMsg").textContent = "Yanıt hazırlanıyor…"; $("igTOut").innerHTML = "";
    api("admin_test", { mode: tmode, text: v }).then(function (r) {
      $("igTMsg").textContent = "";
      if (!r.ok) { if (!authErr(r)) $("igTOut").innerHTML = '<p class="note bad">' + esc((ERR[r.error] || "Olmadı.") + (r.detail ? " " + r.detail : "")) + "</p>"; return; }
      var x = r.res, h;
      if (x.tur === "begeni") h = "<p><b>Yorum beğenilir.</b> (yalnız emoji)</p>";
      else if (tmode === "dm") h = '<div class="igOut1">' + esc(x.yanit) + "</div>" + (x.devret ? '<p class="note">İnsana devredilir: bot bu kişiye 24 saat yanıt vermez.</p>' : "");
      else if (x.tur === "fiyat") h = '<p class="note">Fiyat sorusu → DM\'den gider, yoruma not düşülür:</p><div class="igOut1">' + esc(x.dm_mesaji) + "</div>";
      else if (x.tur === "genel") h = '<p class="note">Yorumun altına yazılır:</p><div class="igOut1">' + esc(x.yorum_yaniti) + "</div>";
      else h = "<p>Yanıtlanmaz (spam ya da alakasız).</p>";
      $("igTOut").innerHTML = h;
    });
  });
})();
