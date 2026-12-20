  /* 1.2.2: Silinecek hesaplar (30 gün bekleyen hesap silme talepleri) */
  function loadDelq() {
    return api("admin_delq").then(function (r) {
      var box = $("subDelq");
      if (!box) { box = el("section", "card"); box.id = "subDelq"; box.style.margin = "14px 0"; var kb = $("subTen") || $("subKpi"); if (!kb) return; kb.parentNode.insertBefore(box, kb.nextSibling); }
      box.textContent = "";
      var hd = el("div", "ch"); hd.appendChild(el("h2", "", "Silinecek hesaplar")); hd.appendChild(el("span", "muted", "kullanıcı silme istedi · " + ((r && r.days) || 30) + " gün içinde giriş yaparsa iptal olur")); box.appendChild(hd);
      if (!r || !r.ok) { box.appendChild(el("p", "muted", "Liste alınamadı.")); return; }
      if (!r.list.length) { box.appendChild(el("p", "muted", "Silinme sırasında hesap yok.")); return; }
      var t = el("table", "tbl"), h = el("tr");
      ["E-posta", "Ad", "Talep", "Kalıcı silme", "Kalan"].forEach(function (x) { h.appendChild(el("th", "", x)); }); t.appendChild(h);
      r.list.forEach(function (u) {
        var tr = el("tr");
        [u.email, u.name || "—", dt(u.askedAt), dt(u.deleteAt), left(u.deleteAt)].forEach(function (x) { tr.appendChild(el("td", "", x)); });
        tr.style.cursor = "pointer"; tr.addEventListener("click", function () { userDetail(u.id); });
        t.appendChild(tr);
      });
      box.appendChild(t);
    }).catch(function () {});
  }
