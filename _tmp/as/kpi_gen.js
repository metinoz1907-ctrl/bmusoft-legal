    var M = subs.month || {}, gv = M.grossVia || {}, v = M.via || subs.via || {}, mon = M.k ? monLong(M.k) : "bu ay";
    var nav = $("subNav");
    if (!nav) {
      nav = el("div", "subnav"); nav.id = "subNav"; var kb = $("subKpi"); kb.parentNode.insertBefore(nav, kb);
    }
    nav.innerHTML = "";
    var bP = el("button", "btn", "‹ Önceki ay"), bN = el("button", "btn", "Sonraki ay ›"), lb = el("b", "", mon);
    bP.disabled = !M.k; bN.disabled = !!M.cur;
    bP.addEventListener("click", function () { subGo(-1); }); bN.addEventListener("click", function () { subGo(1); });
    nav.appendChild(bP); nav.appendChild(lb); nav.appendChild(bN);
    if (!M.cur) { var bC = el("button", "btn", "Bu aya dön"); bC.addEventListener("click", function () { subM = null; loadSubs(); }); nav.appendChild(bC); }
    kpiBox($("subKpi"), [
      [M.cur ? "Aktif abonelik" : "Ay sonunda aktif abonelik", nf(M.total != null ? M.total : subs.total), "App Store " + nf(v.appstore || 0) + " · Play Store " + nf(v.playstore || 0) + " · iyzico " + nf(v.iyzico || 0) + " · Havale " + nf(v.havale || 0), true],
      ["Toplam hareket tutarı", tl(M.gross || 0), "App Store " + tl(gv.appstore || 0) + " · Play Store " + tl(gv.playstore || 0) + " · iyzico " + tl(gv.iyzico || 0) + " · Havale " + tl(gv.havale || 0)],
      ["Net tutar", tl(M.net || 0), "App Store ve Play Store %35, iyzico %5 düşüldü; havale olduğu gibi"],
      ["Geçen aydan devreden", nf(M.carry || 0), "ay başında aktif olan abonelikler"],
      ["Yeni abone", nf(M["new"] || 0), mon + " içinde ilk kez abone olan"],
      ["İptal / sona eren", nf(M.cancel || 0), mon + " içinde bitip yenilenmeyen"],
      ["Toplam abone", nf(M.total || 0), (M.cur ? "şu an · " : "ay sonunda · ") + "devreden + yeni − iptal"],
      ["Kayıt", nf(M.regs || 0), mon + " içinde açılan hesaplar"],
      ["Kayıttan aboneliğe dönüşüm", M.conv == null ? "—" : "%" + String(M.conv).replace(".", ","), "yeni abone / kayıt"]
    ]);
