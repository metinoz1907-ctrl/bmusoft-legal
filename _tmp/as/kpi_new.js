    var M = subs.month || {}, gv = M.grossVia || {}, v = subs.via || {}, mon = M.k ? monLbl(M.k) : "bu ay";
    kpiBox($("subKpi"), [
      ["Aktif abonelik", nf(subs.total), "App Store " + nf(v.appstore || 0) + " · Play Store " + nf(v.playstore || 0) + " · iyzico " + nf(v.iyzico || 0) + " · Havale " + nf(v.havale || 0), true],
      ["Toplam hareket tutarı · " + mon, tl(M.gross || 0), "App Store " + tl(gv.appstore || 0) + " · Play Store " + tl(gv.playstore || 0) + " · iyzico " + tl(gv.iyzico || 0) + " · Havale " + tl(gv.havale || 0)],
      ["Net tutar · " + mon, tl(M.net || 0), "App Store ve Play Store %35, iyzico %5 düşüldü; havale olduğu gibi"],
      ["Geçen aydan devreden", nf(M.carry || 0), "ay başında aktif olan abonelikler"],
      ["Bu ay yeni abone", nf(M["new"] || 0), "bu ay ilk kez abone olan"],
      ["Bu ay iptal / sona eren", nf(M.cancel || 0), "aboneliği bu ay bitip yenilenmeyen"],
      ["Bu ay toplam abone", nf(M.total || 0), "devreden + yeni − iptal"],
      ["Bu ay kayıt", nf(M.regs || 0), "bu ay açılan hesaplar"],
      ["Kayıttan aboneliğe dönüşüm", M.conv == null ? "—" : "%" + String(M.conv).replace(".", ","), "bu ay yeni abone / bu ay kayıt"]
    ]);
