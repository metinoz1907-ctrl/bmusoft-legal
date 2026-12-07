    var tn = subs.tenure, tbx = $("subTen");
    if (!tbx) { tbx = el("section", "card"); tbx.id = "subTen"; tbx.style.margin = "14px 0"; var kb2 = $("subKpi"); kb2.parentNode.insertBefore(tbx, kb2.nextSibling); }
    tbx.textContent = ""; var thd = el("div", "ch"); thd.appendChild(el("h2", "", "Abonelik süresi")); thd.appendChild(el("span", "muted", "başlangıçtan bu yana · ay seçiminden bağımsız")); tbx.appendChild(thd);
    var trow = el("div", "kpis in"); tbx.appendChild(trow);
    var tpc = function (x) { return tn && tn.n ? "%" + Math.round(x / tn.n * 100) : "—"; }, tln = function (b) { return tpc(b[0]) + " · " + nf(b[1]) + " kişi hâlâ abone"; };
    if (tn) kpiBox(trow, [
      ["Bugüne kadar abone olan", nf(tn.n), "ortalama " + String(tn.avg).replace(".", ",") + " ay abone kaldı", true],
      ["Sadece 1 ay", nf(tn.b.le1[0]), tln(tn.b.le1)],
      ["1 aydan fazla", nf(tn.b.gt1[0]), tln(tn.b.gt1)],
      ["3 aydan fazla", nf(tn.b.gt3[0]), tln(tn.b.gt3)],
      ["6 aydan fazla", nf(tn.b.gt6[0]), tln(tn.b.gt6)]
    ]);
    tbx.appendChild(el("p", "note", "Süre, kişinin abone kaldığı toplam zamandır: ara verdiyse aradaki süre sayılmaz, devam edenlerde bugüne kadar sayılır. 1, 3 ve 6 aydan fazla grupları iç içedir (6 aydan fazla olan 3 ve 1 aydan fazla gruplarında da sayılır). Yöneticinin kendi hesapları sayılmaz."));
