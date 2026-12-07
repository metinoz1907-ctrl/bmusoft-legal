function plan_via(string $prod): string { return str_starts_with($prod, 'manual:') ? 'havale' : (str_starts_with($prod, 'iyzico:') ? 'iyzico' : (str_starts_with($prod, 'play:') || str_starts_with($prod, 'gplay:') ? 'playstore' : ($prod !== '' ? 'appstore' : ''))); }
/** Bir ödeme hareketinin tutarı (TL liste fiyatı): yıllık plan yıllık fiyat; havale "manual:havale:<ay>" ay sayısı kadar (12 ay = yıllık fiyat). */
function plan_price(string $plan, string $prod): float {
    if (!isset(PLAN_TRY[$plan])) return 0.0;
    if (preg_match('/^manual:havale:(\d+)/', $prod, $m)) { $mo = max(1, (int) $m[1]); return $mo >= 12 ? PLAN_TRY[$plan][1] * intdiv($mo, 12) + PLAN_TRY[$plan][0] * ($mo % 12) : PLAN_TRY[$plan][0] * $mo; }
    return plan_period($prod) === 'yearly' ? (float) PLAN_TRY[$plan][1] : (float) PLAN_TRY[$plan][0];
}
