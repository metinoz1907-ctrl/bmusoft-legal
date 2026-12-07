function admin_subs(): void {
    require_admin('subs');
    $p = sdb(); $n = now_ms(); $D = 86400000;
    // Yöneticinin kendi / inceleme hesapları sayılmaz (aktif abonelik, kayıt, ödeme ve dönüşüm)
    $skip = array_flip(array_map('strtolower', STATS_EXCLUDE));
    $tz = new DateTimeZone('Europe/Istanbul');
    $m0 = new DateTimeImmutable('first day of this month 00:00', $tz); $m0ms = $m0->getTimestamp() * 1000;
    $act = ['pro' => ['monthly' => 0, 'yearly' => 0, 'other' => 0], 'online' => ['monthly' => 0, 'yearly' => 0, 'other' => 0], 'plus' => ['monthly' => 0, 'yearly' => 0, 'other' => 0]];
    $via = ['appstore' => 0, 'playstore' => 0, 'iyzico' => 0, 'havale' => 0]; $mrr = 0.0; $exp7 = []; $exp30 = 0; $lapsed30 = 0; $total = 0;
    $users = []; $activeNow = []; $lapsedMonth = []; $regs = 0;
    foreach ($p->query('SELECT id, email, name, plan, plan_exp, plan_prod, created_at FROM users') as $u) {
        if (isset($skip[strtolower((string) $u['email'])])) continue;
        $id = (int) $u['id']; $users[$id] = 1;
        if ((int) $u['created_at'] >= $m0ms) $regs++;
        $plan = (string) $u['plan']; $e = (int) $u['plan_exp']; $prod = (string) $u['plan_prod'];
        if ($plan !== '' && $e > $n && isset($act[$plan])) {
            $total++; $activeNow[$id] = 1; $per = plan_period($prod); $act[$plan][$per !== '' ? $per : 'other']++;
            $v = plan_via($prod); if (isset($via[$v])) $via[$v]++;
            $mrr += plan_mrr($plan, $prod);
            if ($e - $n <= 7 * $D) $exp7[] = ['id' => $id, 'email' => $u['email'], 'plan' => $plan, 'exp' => $e, 'via' => $v];
            if ($e - $n <= 30 * $D) $exp30++;
        } elseif ($e > 0 && $e <= $n && strpos($prod, 'manual:none') !== 0) {
            if ($n - $e <= 30 * $D) $lapsed30++;
            if ($e >= $m0ms) $lapsedMonth[$id] = 1;   // bu ay süresi dolan, yenilenmeyen
        }
    }
    // aylık olaylar (son 12 ay)
    $months = [];
    for ($i = 11; $i >= 0; $i--) $months[$m0->modify("-$i month")->format('Y-m')] = ['k' => $m0->modify("-$i month")->format('Y-m'), 'new' => 0, 'renew' => 0, 'change' => 0, 'end' => 0, 'manual' => 0];
    $s = $p->prepare('SELECT e.at, e.kind, e.plan, e.prod, e.exp, e.via, e.user_id, u.email FROM sub_events e LEFT JOIN users u ON u.id = e.user_id WHERE e.at >= ? ORDER BY e.id DESC');
    $s->execute([$n - 370 * $D]); $ev = $s->fetchAll(); $recent = [];
    $fee = ['appstore' => 0.35, 'playstore' => 0.35, 'iyzico' => 0.05, 'havale' => 0.0];
    $gross = ['appstore' => 0.0, 'playstore' => 0.0, 'iyzico' => 0.0, 'havale' => 0.0]; $net = 0.0;
    $first = []; $newM = []; $endM = [];
    foreach ($ev as $e) { $uid = (int) $e['user_id']; $at = (int) $e['at']; if (in_array($e['kind'], ['new', 'renew', 'manual', 'change'], true) && $e['plan'] !== '') $first[$uid] = min($first[$uid] ?? PHP_INT_MAX, $at); }
    foreach ($ev as $e) {
        $uid = (int) $e['user_id']; $at = (int) $e['at']; $own = isset($skip[strtolower((string) $e['email'])]);
        if (count($recent) < 40) $recent[] = ['at' => $at, 'kind' => $e['kind'], 'plan' => $e['plan'], 'prod' => $e['prod'], 'exp' => (int) $e['exp'], 'via' => $e['via'], 'uid' => $uid, 'email' => $e['email'], 'own' => $own];
        if ($own) continue;
        $k = gmdate('Y-m', intdiv($at, 1000) + 3 * 3600);
        $kind = $e['kind'] === 'manual' ? 'manual' : ($e['kind'] === 'expire' || $e['kind'] === 'refund' || $e['kind'] === 'remove' ? 'end' : $e['kind']);
        if (isset($months[$k][$kind])) $months[$k][$kind]++;
        if ($at < $m0ms) continue;
        // bu ayın ödeme hareketleri (Türkiye liste fiyatıyla): yeni, yenileme, havale tanımı
        if (in_array($e['kind'], ['new', 'renew', 'manual'], true) && $e['plan'] !== '') {
            $v = (string) $e['via'] !== '' ? (string) $e['via'] : plan_via((string) $e['prod']);
            if (!isset($gross[$v])) $v = 'appstore';
            $amt = plan_price((string) $e['plan'], (string) $e['prod']);
            $gross[$v] += $amt; $net += $amt * (1 - $fee[$v]);
        }
        if ($e['kind'] === 'new' || ($e['kind'] === 'manual' && $e['plan'] !== '' && ($first[$uid] ?? 0) >= $m0ms)) $newM[$uid] = 1;
        if ($kind === 'end') $endM[$uid] = 1;
    }
    // bu ay iptal / sona eren: şu an aktif olmayan ve bu ay aboneliği biten
    $cancel = [];
    foreach ($lapsedMonth + $endM as $uid => $_) if (isset($users[$uid]) && !isset($activeNow[$uid])) $cancel[$uid] = 1;
    $newM = array_intersect_key($newM, $users);
    $carry = 0;
    foreach ($activeNow as $uid => $_) if (!isset($newM[$uid])) $carry++;
    foreach ($cancel as $uid => $_) if (!isset($newM[$uid])) $carry++;
    $g = array_sum($gross);
    usort($exp7, fn($a, $b) => $a['exp'] <=> $b['exp']);
    out(['ok' => true, 'at' => $n, 'active' => $act, 'total' => $total, 'via' => $via, 'mrr' => round($mrr), 'arr' => round($mrr * 12), 'exp7' => $exp7, 'exp30' => $exp30, 'lapsed30' => $lapsed30,
        'month' => ['k' => $m0->format('Y-m'), 'carry' => $carry, 'new' => count($newM), 'cancel' => count($cancel), 'total' => $total, 'regs' => $regs,
            'conv' => $regs > 0 ? round(count($newM) / $regs * 100, 1) : null, 'gross' => round($g), 'net' => round($net),
            'grossVia' => array_map(fn($x) => round($x), $gross), 'fee' => $fee],
        'excluded' => array_values(STATS_EXCLUDE), 'months' => array_values($months), 'recent' => $recent, 'prices' => PLAN_TRY]);
}

