function admin_subs(): void {
    require_admin('subs');
    $p = sdb(); $n = now_ms(); $D = 86400000;
    // Yöneticinin kendi / inceleme hesapları sayılmaz (aktif abonelik, kayıt, ödeme ve dönüşüm)
    $skip = array_flip(array_map('strtolower', STATS_EXCLUDE));
    $tz = new DateTimeZone('Europe/Istanbul');
    $cur = new DateTimeImmutable('first day of this month 00:00', $tz);
    $mArg = arg('m'); $sel = preg_match('/^\d{4}-\d{2}$/', $mArg) ? new DateTimeImmutable($mArg . '-01 00:00', $tz) : $cur;
    if ($sel > $cur) $sel = $cur;
    $isCur = $sel->format('Y-m') === $cur->format('Y-m');
    $S = $sel->getTimestamp() * 1000; $E = $isCur ? $n : $sel->modify('+1 month')->getTimestamp() * 1000;
    $act = ['pro' => ['monthly' => 0, 'yearly' => 0, 'other' => 0], 'online' => ['monthly' => 0, 'yearly' => 0, 'other' => 0], 'plus' => ['monthly' => 0, 'yearly' => 0, 'other' => 0]];
    $via0 = ['appstore' => 0, 'playstore' => 0, 'iyzico' => 0, 'havale' => 0];
    $via = $via0; $mrr = 0.0; $exp7 = []; $exp30 = 0; $lapsed30 = 0; $total = 0;
    $users = []; $uCreated = []; $activeNow = []; $lapsedM = []; $regs = 0; $minAt = $n;
    foreach ($p->query('SELECT id, email, name, plan, plan_exp, plan_prod, created_at FROM users') as $u) {
        if (isset($skip[strtolower((string) $u['email'])])) continue;
        $id = (int) $u['id']; $users[$id] = 1; $c = (int) $u['created_at']; $uCreated[$id] = $c;
        if ($c > 0) $minAt = min($minAt, $c);
        if ($c >= $S && $c < $E) $regs++;
        $plan = (string) $u['plan']; $e = (int) $u['plan_exp']; $prod = (string) $u['plan_prod'];
        if ($plan !== '' && $e > $n && isset($act[$plan])) {
            $total++; $v = plan_via($prod); $activeNow[$id] = $v !== '' ? $v : 'appstore'; $per = plan_period($prod); $act[$plan][$per !== '' ? $per : 'other']++;
            if (isset($via[$v])) $via[$v]++;
            $mrr += plan_mrr($plan, $prod);
            if ($e - $n <= 7 * $D) $exp7[] = ['id' => $id, 'email' => $u['email'], 'plan' => $plan, 'exp' => $e, 'via' => $v];
            if ($e - $n <= 30 * $D) $exp30++;
        } elseif ($e > 0 && $e <= $n && strpos($prod, 'manual:none') !== 0) {
            if ($n - $e <= 30 * $D) $lapsed30++;
            if ($e >= $S) $lapsedM[$id] = 1;   // bu ay süresi dolup yenilenmeyen
        }
    }
    // tüm abonelik olayları (eskiden yeniye): geçmiş ayların aktif abonelerini olaylardan kurmak için
    $all = $p->query('SELECT e.id, e.at, e.kind, e.plan, e.prod, e.exp, e.via, e.user_id, u.email FROM sub_events e LEFT JOIN users u ON u.id = e.user_id ORDER BY e.at ASC, e.id ASC')->fetchAll();
    $byU = []; $first = [];
    $isStart = fn($e) => in_array($e['kind'], ['new', 'renew', 'change', 'manual'], true) && (string) $e['plan'] !== '';
    foreach ($all as $e) {
        if (isset($skip[strtolower((string) $e['email'])])) continue;
        $uid = (int) $e['user_id']; $byU[$uid][] = $e; $minAt = min($minAt, (int) $e['at']);
        if ($isStart($e) && !isset($first[$uid])) $first[$uid] = (int) $e['at'];
    }
    // t anında aktif mi: t'den önceki son olay başlangıç türündeyse ve bitişi t'den sonraysa (kaynağıyla döner)
    $activeAt = function (array $list, int $t) use ($isStart): ?string {
        $until = 0; $v = '';
        foreach ($list as $e) { if ((int) $e['at'] > $t) break;
            if ($isStart($e)) { $until = (int) $e['exp']; $v = (string) $e['via'] !== '' ? (string) $e['via'] : plan_via((string) $e['prod']); } else $until = 0; }
        return $until > $t ? ($v !== '' ? $v : 'appstore') : null;
    };
    $fee = ['appstore' => 0.35, 'playstore' => 0.35, 'iyzico' => 0.05, 'havale' => 0.0];
    $gross = ['appstore' => 0.0, 'playstore' => 0.0, 'iyzico' => 0.0, 'havale' => 0.0]; $net = 0.0;
    $carry = []; $newM = []; $touched = []; $activeE = []; $viaM = $via0;
    foreach ($byU as $uid => $list) {
        if ($activeAt($list, $S - 1) !== null) { $carry[$uid] = 1; $touched[$uid] = 1; }
        foreach ($list as $e) {
            $at = (int) $e['at']; if ($at < $S || $at >= $E) continue;
            if ($isStart($e)) $touched[$uid] = 1;
            if ($e['kind'] === 'new' || ($e['kind'] === 'manual' && (string) $e['plan'] !== '' && ($first[$uid] ?? 0) >= $S)) $newM[$uid] = 1;
            if (in_array($e['kind'], ['new', 'renew', 'manual'], true) && (string) $e['plan'] !== '') {
                $v = (string) $e['via'] !== '' ? (string) $e['via'] : plan_via((string) $e['prod']); if (!isset($gross[$v])) $v = 'appstore';
                $amt = plan_price((string) $e['plan'], (string) $e['prod']); $gross[$v] += $amt; $net += $amt * (1 - $fee[$v]);
            }
        }
        if (!$isCur) { $v = $activeAt($list, $E - 1); if ($v !== null) { $activeE[$uid] = 1; if (isset($viaM[$v])) $viaM[$v]++; } }
    }
    if ($isCur) {
        // içinde bulunulan ay: güncel durum kullanıcı tablosundan (olay kaydı başlamadan önceki aboneler de sayılır)
        $activeE = $activeNow; $viaM = $via;
        foreach ($activeNow + $lapsedM as $uid => $_) { $touched[$uid] = 1; if (!isset($newM[$uid])) $carry[$uid] = 1; }
    }
    $cancel = array_diff_key($touched, $activeE);
    // abonelik süresi (başlangıçtan bu yana): her abonenin abone kaldığı toplam süre (aralar düşülür, devam edenlerde bugüne kadar)
    $ten = []; $MO = 30.44 * $D;
    foreach ($byU as $uid => $list) {
        $sum = 0; $st = 0; $en = 0;
        foreach ($list as $e) { $at = (int) $e['at'];
            if ($isStart($e)) { if ($en > $at && $st > 0) $en = max($en, (int) $e['exp']); else { if ($st > 0) $sum += max(0, min($en, $n) - $st); $st = $at; $en = (int) $e['exp']; } }
            elseif ($st > 0 && $en > $at) $en = $at; }
        if ($st > 0) $sum += max(0, min($en, $n) - $st);
        if ($sum > 0) $ten[$uid] = ['d' => $sum, 'on' => isset($activeNow[$uid])];
    }
    foreach ($activeNow as $uid => $_) if (!isset($ten[$uid])) { $ten[$uid] = ['d' => max(0, $n - ($uCreated[$uid] ?? $n)), 'on' => true]; }   // olay kaydı öncesi aboneler: hesap açılışından bu yana
    $tb = ['le1' => [0, 0], 'gt1' => [0, 0], 'gt3' => [0, 0], 'gt6' => [0, 0]]; $tsum = 0;
    foreach ($ten as $t) { $m = $t['d'] / $MO; $tsum += $m; $on = $t['on'] ? 1 : 0;
        if ($m <= 1) { $tb['le1'][0]++; $tb['le1'][1] += $on; } else { $tb['gt1'][0]++; $tb['gt1'][1] += $on; }
        if ($m > 3) { $tb['gt3'][0]++; $tb['gt3'][1] += $on; } if ($m > 6) { $tb['gt6'][0]++; $tb['gt6'][1] += $on; } }
    $tenure = ['n' => count($ten), 'avg' => count($ten) ? round($tsum / count($ten), 1) : 0, 'b' => $tb];
    // aylık olaylar (son 12 ay, grafik) ve son olaylar listesi
    $months = [];
    for ($i = 11; $i >= 0; $i--) $months[$cur->modify("-$i month")->format('Y-m')] = ['k' => $cur->modify("-$i month")->format('Y-m'), 'new' => 0, 'renew' => 0, 'change' => 0, 'end' => 0, 'manual' => 0];
    $recent = [];
    foreach (array_reverse($all) as $e) {
        $own = isset($skip[strtolower((string) $e['email'])]); $at = (int) $e['at'];
        if (count($recent) < 40) $recent[] = ['at' => $at, 'kind' => $e['kind'], 'plan' => $e['plan'], 'prod' => $e['prod'], 'exp' => (int) $e['exp'], 'via' => $e['via'], 'uid' => (int) $e['user_id'], 'email' => $e['email'], 'own' => $own];
        if ($own) continue;
        $k = gmdate('Y-m', intdiv($at, 1000) + 3 * 3600);
        $kind = $e['kind'] === 'manual' ? 'manual' : ($e['kind'] === 'expire' || $e['kind'] === 'refund' || $e['kind'] === 'remove' ? 'end' : $e['kind']);
        if (isset($months[$k][$kind])) $months[$k][$kind]++;
    }
    $g = array_sum($gross);
    usort($exp7, fn($a, $b) => $a['exp'] <=> $b['exp']);
    out(['ok' => true, 'at' => $n, 'active' => $act, 'total' => $total, 'via' => $via, 'mrr' => round($mrr), 'arr' => round($mrr * 12), 'exp7' => $exp7, 'exp30' => $exp30, 'lapsed30' => $lapsed30,
        'month' => ['k' => $sel->format('Y-m'), 'cur' => $isCur, 'min' => (new DateTimeImmutable('@' . intdiv($minAt, 1000)))->setTimezone($tz)->format('Y-m'),
            'carry' => count($carry), 'new' => count($newM), 'cancel' => count($cancel), 'total' => count($activeE), 'via' => $viaM, 'regs' => $regs,
            'conv' => $regs > 0 ? round(count($newM) / $regs * 100, 1) : null, 'gross' => round($g), 'net' => round($net),
            'grossVia' => array_map(fn($x) => round($x), $gross), 'fee' => $fee],
        'tenure' => $tenure, 'excluded' => array_values(STATS_EXCLUDE), 'months' => array_values($months), 'recent' => $recent, 'prices' => PLAN_TRY]);
}

