/* Level 9: the analyses a collection unit runs every month, then four exams. */
(function (root) {
  /* The five DPD buckets, written the same way in every solution on this level. */
  const bucket = (col) => `CASE
      WHEN ${col} = 0 THEN 'Current'
      WHEN ${col} <= 30 THEN '1-30'
      WHEN ${col} <= 60 THEN '31-60'
      WHEN ${col} <= 90 THEN '61-90'
      ELSE '90+'
    END`;
  const bucketNo = (col) => `CASE
      WHEN ${col} = 0 THEN 0
      WHEN ${col} <= 30 THEN 1
      WHEN ${col} <= 60 THEN 2
      WHEN ${col} <= 90 THEN 3
      ELSE 4
    END`;
  const oneLine = (s) => s.replace(/\s+/g, ' ');
  const B = (col) => oneLine(bucket(col));
  const BN = (col) => oneLine(bucketNo(col));

  /* The checker's own division trap misses a formula holding a dotted alias, so rate missions add this one. */
  const WHOLE_NUMBER_TRAP = { re: /\b100\s*\*|\*\s*100\b(?!\.)/, msg: 'A whole number divided by a whole number loses its decimals. Write <code>100.0</code>.' };

  /* No usable row in this data sits exactly on a DPD limit, so these slips return the right numbers. requires catches them. */
  const ON_THE_LIMIT = (limits) => {
    const n = limits.join('|');
    const justUnder = limits.map((x) => x - 1).join('|');
    const a = limits[0];
    return {
      re: new RegExp(`^(?![\\s\\S]*(dpd\\w*\\s*\\)?\\s*(>=|<)\\s*(${n})\\b|\\b(${n})\\s*(<=|>)\\s*[\\w.]*dpd|dpd\\w*\\s+BETWEEN\\s+(${n})\\s+AND\\b|dpd\\w*\\s+BETWEEN\\s+\\d+\\s+AND\\s+(${justUnder})\\b))`, 'i'),
      msg: `The numbers match only because no loan sits exactly on a limit today. Above ${a} starts at ${a + 1}, so write <code>&gt; ${a}</code> or <code>&lt;= ${a}</code>.`
    };
  };

  /* SUM(DISTINCT) only works here because no two of these loans share a balance. Level 6 teaches why it is wrong. */
  const NO_SUM_DISTINCT = { re: /^(?![\s\S]*SUM\s*\(\s*DISTINCT)/i, msg: 'Right only by luck today. <code>SUM(DISTINCT ...)</code> counts two loans with the same balance once. Get the other table to one row per loan first.' };

  /* loans.dpd equals the 2026-10 snapshot today, so skipping the self-join returns the right numbers. */
  const OCT_FROM_SNAPSHOT = { re: /'2026-10'/, msg: 'The numbers match because <code>loans.dpd</code> equals the 2026-10 snapshot today. Read October from <code>loan_snapshots</code>, so it works for any two months.' };

  /* Pieces repeated across the attempts for the matrix and roll rate missions. */
  const MOVES = `FROM loan_snapshots s9 JOIN loan_snapshots s10 ON s10.loan_id = s9.loan_id AND s10.snapshot_month = '2026-10' JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND l.status <> 'Written Off'`;

  /* The same buckets with their limits one day out, for the attempts that must not pass. */
  const B_OFF = (col) => `CASE WHEN ${col} = 0 THEN 'Current' WHEN ${col} < 30 THEN '1-30' WHEN ${col} < 60 THEN '31-60' WHEN ${col} < 90 THEN '61-90' ELSE '90+' END`;
  const BN_OFF = (col) => `CASE WHEN ${col} = 0 THEN 0 WHEN ${col} < 30 THEN 1 WHEN ${col} < 60 THEN 2 WHEN ${col} < 90 THEN 3 ELSE 4 END`;
  const ROLL_RATE_OUT = `SELECT sep_bucket, COUNT(*) AS loans, SUM(rolled) AS rolled, ROUND(100.0 * SUM(rolled) / COUNT(*), 1) AS roll_rate_pct FROM moves WHERE sep_bucket <> '90+' GROUP BY sep_bucket ORDER BY MIN(sep_dpd);`;

  /* The kept test, used by the PTP mission's attempts. */
  const KEPT = `EXISTS (SELECT 1 FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date)`;

  /* A loan is on the book until the month of its write_off_date. A written-off loan with no date fails the second test, so it stays out. */
  const ON_BOOK = `WHERE l.status <> 'Written Off' OR substr(l.write_off_date, 1, 7) > s.snapshot_month`;

  /* Each exam's parts, so a wrong attempt can break exactly one thing. */
  const PACK_BOOK = (filter) => `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance, SUM(CASE WHEN s.collectibility >= 3 THEN s.outstanding ELSE 0 END) AS npl_balance, SUM(CASE WHEN s.dpd > 30 THEN s.outstanding ELSE 0 END) AS par_30_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id ${filter} GROUP BY s.snapshot_month`;
  const PACK_OUT = `SELECT b.snapshot_month, b.loans, b.book_balance, b.npl_balance, b.npl_balance - LAG(b.npl_balance) OVER (ORDER BY b.snapshot_month) AS npl_change, ROUND(100.0 * b.par_30_balance / b.book_balance, 2) AS par_30_pct, c.cash_collected FROM book b LEFT JOIN cash c ON c.snapshot_month = b.snapshot_month ORDER BY b.snapshot_month;`;

  const KOL_RULE = `CASE WHEN l.dpd = 0 THEN 1 WHEN l.dpd <= 90 THEN 2 WHEN l.dpd <= 120 THEN 3 WHEN l.dpd <= 180 THEN 4 ELSE 5 END`;
  const PACK_HEAD = `WITH RECURSIVE calendar(run_date) AS (SELECT '2026-01-01' UNION ALL SELECT date(run_date, '+1 day') FROM calendar WHERE run_date < '2026-10-31'), feeds AS (SELECT DISTINCT feed_name FROM batch_runs)`;
  const CHECK_KOL = `SELECT 'kol_vs_dpd' AS check_name, COUNT(*) AS rows_tested, SUM(CASE WHEN l.collectibility <> ${KOL_RULE} THEN 1 ELSE 0 END) AS failed_rows FROM loans l`;
  const CHECK_NO_COLLECTOR = `SELECT 'overdue_no_collector', COUNT(*), SUM(CASE WHEN NOT EXISTS (SELECT 1 FROM loan_assignments g WHERE g.loan_id = l.loan_id AND g.unassigned_date IS NULL) THEN 1 ELSE 0 END) FROM loans l WHERE l.dpd > 0 AND l.status <> 'Written Off'`;
  const CHECK_DOUBLE = `SELECT 'double_assigned_loans', COUNT(*), SUM(CASE WHEN h.active_rows >= 2 THEN 1 ELSE 0 END) FROM (SELECT g.loan_id, COUNT(*) AS active_rows FROM loan_assignments g WHERE g.unassigned_date IS NULL GROUP BY g.loan_id) h`;
  const CHECK_GAPS = `SELECT 'snapshot_gaps', COUNT(*), SUM(CASE WHEN m.months < 10 THEN 1 ELSE 0 END) FROM (SELECT s.loan_id, COUNT(*) AS months FROM loan_snapshots s GROUP BY s.loan_id) m`;
  const CHECK_BREAKS = `SELECT 'balance_breaks', (SELECT COUNT(*) FROM loans), COUNT(*) FROM (SELECT l.loan_id, l.outstanding FROM loans l EXCEPT SELECT s.loan_id, s.outstanding FROM loan_snapshots s WHERE s.snapshot_month = '2026-10') breaks`;
  const CHECK_RUNS = `SELECT 'missing_feed_runs', COUNT(*), SUM(CASE WHEN r.run_id IS NULL THEN 1 ELSE 0 END) FROM calendar d CROSS JOIN feeds f LEFT JOIN batch_runs r ON r.run_date = d.run_date AND r.feed_name = f.feed_name`;
  const CHECK_LOADED = `SELECT 'loaded_above_sent', COUNT(*), SUM(CASE WHEN r.rows_loaded > r.rows_sent THEN 1 ELSE 0 END) FROM batch_runs r`;
  const PACK_CHECKS = [CHECK_KOL, CHECK_NO_COLLECTOR, CHECK_DOUBLE, CHECK_GAPS, CHECK_BREAKS, CHECK_RUNS, CHECK_LOADED];
  /* The whole pack, with one check swapped out when a wrong attempt needs that. */
  const PACK = (swap = {}) => `${PACK_HEAD} ${PACK_CHECKS.map((c, i) => swap[i] || c).join(' UNION ALL ')};`;

  /* The scorecard's measures, each down to one row per collector. */
  const SCORE_CTES = `WITH cases AS (SELECT g.collector_id, COUNT(g.assignment_id) AS active_cases FROM loan_assignments g WHERE g.unassigned_date IS NULL GROUP BY g.collector_id), work AS (SELECT a.collector_id, COUNT(a.activity_id) AS attempts FROM collection_activities a WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit') GROUP BY a.collector_id), kept AS (SELECT a.collector_id, COUNT(a.activity_id) AS kept_promises FROM collection_activities a WHERE a.result = 'PTP' AND a.ptp_date <= '2026-10-31' AND a.ptp_date >= a.activity_date AND ${KEPT} GROUP BY a.collector_id)`;
  const CREDITED = `credited AS (SELECT g.collector_id, SUM(p.amount) AS cash_credited FROM payments p JOIN loan_assignments g ON g.loan_id = p.loan_id AND g.assigned_date <= p.payment_date AND (g.unassigned_date IS NULL OR g.unassigned_date >= p.payment_date) WHERE p.channel = 'Collector' GROUP BY g.collector_id)`;
  const SCORE_JOINS = `FROM collectors k LEFT JOIN cases ca ON ca.collector_id = k.collector_id LEFT JOIN work wk ON wk.collector_id = k.collector_id LEFT JOIN kept kp ON kp.collector_id = k.collector_id LEFT JOIN credited cr ON cr.collector_id = k.collector_id`;
  const SCORE_COLS = `k.team, k.collector_name, COALESCE(ca.active_cases, 0) AS active_cases, COALESCE(wk.attempts, 0) AS attempts, COALESCE(kp.kept_promises, 0) AS kept_promises, COALESCE(cr.cash_credited, 0) AS cash_credited`;

  /* The production bug exam. Each wrong attempt below leaves exactly one of the five bugs in. */
  const BUG_SQL = (o = {}) => {
    const latest = o.latestMax
      ? `latest AS (SELECT a.loan_id, MAX(a.activity_date) AS activity_date, 1 AS rn FROM collection_activities a WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit') GROUP BY a.loan_id)`
      : `latest AS (SELECT a.loan_id, a.activity_date, ROW_NUMBER() OVER (${o.noPartition ? '' : 'PARTITION BY a.loan_id '}ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn FROM collection_activities a WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit'))`;
    const cash = o.fanOut ? '' : `oct_cash AS (SELECT p.loan_id, SUM(p.amount) AS cash FROM payments p WHERE p.payment_date >= '2026-10-01' GROUP BY p.loan_id), `;
    const cashCol = o.fanOut ? 'COALESCE(SUM(p.amount), 0)' : 'COALESCE(SUM(oc.cash), 0)';
    const cashJoin = o.fanOut ? `LEFT JOIN payments p ON p.loan_id = l.loan_id AND p.payment_date >= '2026-10-01'` : `LEFT JOIN oct_cash oc ON oc.loan_id = l.loan_id`;
    const loansOn = o.statusInWhere ? '' : ` AND l.status <> 'Written Off'`;
    const whereExtra = o.statusInWhere ? ` AND l.status <> 'Written Off'` : '';
    const pct = o.avgRatios ? `ROUND(AVG(100.0 * c.stale_cases / c.active_cases) OVER (), 1)` : `ROUND(100.0 * SUM(c.stale_cases) OVER () / SUM(c.active_cases) OVER (), 1)`;
    const list = `SELECT a.collector_id FROM collection_activities a WHERE a.activity_date >= '2026-10-01'`;
    const silent = o.notIn
      ? `CASE WHEN c.collector_id NOT IN (${list}) THEN 1 ELSE 0 END`
      : o.listFilter
        ? `CASE WHEN c.collector_id NOT IN (${list} AND a.collector_id IS NOT NULL) THEN 1 ELSE 0 END`
        : `CASE WHEN NOT EXISTS (SELECT 1 FROM collection_activities a WHERE a.collector_id = c.collector_id AND a.activity_date >= '2026-10-01') THEN 1 ELSE 0 END`;
    return `WITH ${latest}, ${cash}cases AS (SELECT k.collector_id, k.collector_name, COUNT(l.loan_id) AS active_cases, COALESCE(SUM(l.outstanding), 0) AS active_balance, ${cashCol} AS oct_cash, SUM(CASE WHEN l.loan_id IS NOT NULL AND (lc.activity_date IS NULL OR lc.activity_date < '2026-10-15') THEN 1 ELSE 0 END) AS stale_cases FROM collectors k LEFT JOIN loan_assignments g ON g.collector_id = k.collector_id AND g.unassigned_date IS NULL LEFT JOIN loans l ON l.loan_id = g.loan_id${loansOn} LEFT JOIN latest lc ON lc.loan_id = l.loan_id AND lc.rn = 1 ${cashJoin} WHERE k.team = 'Field'${whereExtra} GROUP BY k.collector_id, k.collector_name) SELECT c.collector_name, c.active_cases, c.active_balance, c.oct_cash, c.stale_cases, ${pct} AS team_stale_pct, ${silent} AS silent_in_oct FROM cases c ORDER BY c.active_balance DESC;`;
  };

  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 9,
    title: 'Collection Analytics and Final Exam',
    rank: 'SQL Pro',
    tagline: 'The numbers people ask for every month, then the final exam.',
    goal: 'Build the monthly collection numbers, then pass the exam without help.',
    terms: {
      'migration matrix': 'A cross-tab that counts how many loans moved from each bucket to each other bucket.',
      'contact rate': 'The share of contact attempts that reached somebody. Each bank has its own exact rule.',
      'scorecard': 'A report with several measures side by side, one row per person or team.',
      'disbursed': 'Paid out to the borrower.',
      'roll-forward': 'A table that explains a balance from opening to closing, one movement per line.',
      'collection efficiency': 'Cash collected as a percent of the amount due. Each bank has its own exact rule.'
    },
    lessons: [
      {
        id: '9.1',
        title: 'PAR 30 and PAR 90 by branch',
        from: 'Citra, Head of Collection',
        teach: `<p>[[PAR]] 30 is the balance of loans more than 30 days late, as a percent of the whole [[book]]. One installment that late, and the full Rp 100 million loan counts. Written-off loans don't.</p>`,
        ex: [
          [`SELECT product,`, `For each product, show its name,`],
          [`  SUM(outstanding) AS total_outstanding,`, `its total balance,`],
          [`  ROUND(100.0 * SUM(CASE WHEN dpd > 60 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS par_60_pct`, `and the percent of that balance more than 60 days late,`],
          [`FROM loans`, `from the loans table,`],
          [`WHERE status <> 'Written Off'`, `leaving out written-off loans,`],
          [`GROUP BY product`, `with one row per product`],
          [`ORDER BY par_60_pct DESC;`, `and the highest PAR first.`]
        ],
        task: 'Which branches should worry me? Per <code>branch_name</code>: <code>total_outstanding</code>, <code>par_30_pct</code> (<code>dpd</code> above 30) and <code>par_90_pct</code> (<code>dpd</code> above 90), 2 decimals. No written-off loans. Highest PAR 30 first.',
        solution: `SELECT b.branch_name,
  SUM(l.outstanding) AS total_outstanding,
  ROUND(100.0 * SUM(CASE WHEN l.dpd > 30 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_30_pct,
  ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_90_pct
FROM loans l
JOIN branches b
  ON b.branch_id = l.branch_id
WHERE l.status <> 'Written Off'
GROUP BY b.branch_name
ORDER BY par_30_pct DESC;`,
        ordered: 'par_30_pct',
        altSolutions: [
          `WITH totals AS (SELECT l.branch_id, SUM(l.outstanding) AS total_outstanding, SUM(CASE WHEN l.dpd > 30 THEN l.outstanding ELSE 0 END) AS late_30, SUM(CASE WHEN l.dpd > 90 THEN l.outstanding ELSE 0 END) AS late_90 FROM loans l WHERE l.status <> 'Written Off' GROUP BY l.branch_id) SELECT b.branch_name, t.total_outstanding, ROUND(100.0 * t.late_30 / t.total_outstanding, 2) AS par_30_pct, ROUND(100.0 * t.late_90 / t.total_outstanding, 2) AS par_90_pct FROM totals t JOIN branches b ON b.branch_id = t.branch_id ORDER BY par_30_pct DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, ROUND(SUM(l.outstanding) FILTER (WHERE l.dpd > 30) * 100.0 / SUM(l.outstanding), 2) AS par_30_pct, ROUND(SUM(l.outstanding) FILTER (WHERE l.dpd > 90) * 100.0 / SUM(l.outstanding), 2) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_id, b.branch_name ORDER BY 3 DESC;`
        ],
        precision: 4,
        requires: [ON_THE_LIMIT([30, 90])],
        wrong: [
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, ROUND(100.0 * SUM(CASE WHEN l.dpd > 30 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_30_pct, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id GROUP BY b.branch_name ORDER BY par_30_pct DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, ROUND(100.0 * SUM(CASE WHEN l.dpd > 30 THEN 1 ELSE 0 END) / COUNT(*), 2) AS par_30_pct, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 2) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name ORDER BY par_30_pct DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, 100 * SUM(CASE WHEN l.dpd > 30 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding) AS par_30_pct, 100 * SUM(CASE WHEN l.dpd > 90 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name ORDER BY par_30_pct DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, ROUND(100.0 * SUM(CASE WHEN l.dpd > 30 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_30_pct, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' AND l.dpd > 30 GROUP BY b.branch_name ORDER BY par_30_pct DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, ROUND(100.0 * SUM(CASE WHEN l.dpd > 30 THEN l.outstanding ELSE 0 END) / (SELECT SUM(outstanding) FROM loans WHERE status <> 'Written Off'), 2) AS par_30_pct, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN l.outstanding ELSE 0 END) / (SELECT SUM(outstanding) FROM loans WHERE status <> 'Written Off'), 2) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name ORDER BY par_30_pct DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, ROUND(100.0 * SUM(CASE WHEN l.dpd >= 30 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_30_pct, ROUND(100.0 * SUM(CASE WHEN l.dpd >= 90 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name ORDER BY par_30_pct DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding, 100.0 * SUM(CASE WHEN l.dpd > 30 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding) AS par_30_pct, 100.0 * SUM(CASE WHEN l.dpd > 90 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding) AS par_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name ORDER BY par_30_pct DESC;`
        ],
        traps: [
          { re: /WHERE[^;]*\bdpd\s*>\s*\d/i, msg: 'This throws out the healthy loans too. Keep the <code>dpd</code> test inside the <code>CASE</code>.' },
          { re: /THEN\s+1\b/i, msg: 'This counts loans, but PAR is about balance. Use <code>outstanding</code> in both sums.' },
          { re: /\(\s*SELECT\s+SUM/i, msg: 'This divides by the total of all branches. Each branch needs its own.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: `Written-off loans don't belong in PAR. Add <code>status &lt;&gt; 'Written Off'</code> in <code>WHERE</code>.` },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['Join <code>loans</code> to <code>branches</code>, drop written-off loans in <code>WHERE</code>, group by <code>branch_name</code>. The <code>dpd</code> test goes inside a <code>CASE</code>.', 'PAR 30 is <code>ROUND(100.0 * SUM(CASE WHEN l.dpd &gt; 30 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2)</code>.'],
        win: `Semarang, 16%. But past 90 days it's Bandung. I'll call both.`,
        pattern: { sql: `ROUND(100.0 * SUM(CASE WHEN dpd > 30 THEN outstanding ELSE 0 END)\n  / SUM(outstanding), 2) AS par_30_pct`, note: 'PAR: late balance as a percent of total balance' }
      },
      {
        id: '9.2',
        title: 'Bucket migration matrix',
        from: 'Dimas, Portfolio Analyst',
        teach: `<p>A [[migration matrix]] has one row per starting [[bucket]] and one column per ending bucket. Label both months, with <code>Current</code> for 0 days, then write one <code>SUM(CASE ...)</code> per column. Sort by <code>MIN(sep_dpd)</code>, because the labels don't sort in bucket order.</p>`,
        ex: [
          [`WITH moves AS (`, `First make a step called moves`],
          [`  SELECT s8.collectibility AS kol_aug,`, `with each loan's Kol in August`],
          [`    s9.collectibility AS kol_sep`, `and its Kol in September,`],
          [`  FROM loan_snapshots s8`, `starting from the snapshot rows`],
          [`  JOIN loan_snapshots s9 ON s9.loan_id = s8.loan_id AND s9.snapshot_month = '2026-09'`, `paired with the same loan's September row`],
          [`  JOIN loans l ON l.loan_id = s8.loan_id`, `and its row in loans,`],
          [`  WHERE s8.snapshot_month = '2026-08' AND l.status <> 'Written Off'`, `using August as the start and no written-off loans,`],
          [`)`, `and then,`],
          [`SELECT kol_aug,`, `for each August grade,`],
          [`  SUM(CASE WHEN kol_sep <= 2 THEN 1 ELSE 0 END) AS to_kol_1_2,`, `count the loans that ended in Kol 1 or 2,`],
          [`  SUM(CASE WHEN kol_sep = 3 THEN 1 ELSE 0 END) AS to_kol_3,`, `those that ended in Kol 3,`],
          [`  SUM(CASE WHEN kol_sep = 4 THEN 1 ELSE 0 END) AS to_kol_4,`, `those that ended in Kol 4`],
          [`  SUM(CASE WHEN kol_sep = 5 THEN 1 ELSE 0 END) AS to_kol_5`, `and those that ended in Kol 5,`],
          [`FROM moves`, `reading from that step,`],
          [`GROUP BY kol_aug`, `with one row per August grade`],
          [`ORDER BY kol_aug;`, `from best grade to worst.`]
        ],
        task: 'Did the book get worse? Count where the loans went from the 2026-09 to the 2026-10 snapshot, no written-off loans. Per <code>sep_bucket</code> (<code>Current</code>, <code>1-30</code>, <code>31-60</code>, <code>61-90</code>, <code>90+</code>, in order): <code>to_current</code>, <code>to_1_30</code>, <code>to_31_60</code>, <code>to_61_90</code>, <code>to_90_plus</code>.',
        starter: `WITH moves AS (
  SELECT s9.dpd AS sep_dpd,
    -- add sep_bucket and oct_bucket here, one CASE for each month
  FROM loan_snapshots s9
  JOIN loan_snapshots s10
    ON s10.loan_id = s9.loan_id
    AND s10.snapshot_month = '2026-10'
  JOIN loans l
    ON l.loan_id = s9.loan_id
  WHERE s9.snapshot_month = '2026-09'
    AND l.status <> 'Written Off'
)
SELECT sep_bucket,
  -- add one SUM(CASE ...) for each column here
FROM moves
GROUP BY sep_bucket
ORDER BY MIN(sep_dpd);`,
        solution: `WITH moves AS (
  SELECT s9.dpd AS sep_dpd,
    ${bucket('s9.dpd')} AS sep_bucket,
    ${bucket('s10.dpd')} AS oct_bucket
  FROM loan_snapshots s9
  JOIN loan_snapshots s10
    ON s10.loan_id = s9.loan_id
    AND s10.snapshot_month = '2026-10'
  JOIN loans l
    ON l.loan_id = s9.loan_id
  WHERE s9.snapshot_month = '2026-09'
    AND l.status <> 'Written Off'
)
SELECT sep_bucket,
  SUM(CASE WHEN oct_bucket = 'Current' THEN 1 ELSE 0 END) AS to_current,
  SUM(CASE WHEN oct_bucket = '1-30' THEN 1 ELSE 0 END) AS to_1_30,
  SUM(CASE WHEN oct_bucket = '31-60' THEN 1 ELSE 0 END) AS to_31_60,
  SUM(CASE WHEN oct_bucket = '61-90' THEN 1 ELSE 0 END) AS to_61_90,
  SUM(CASE WHEN oct_bucket = '90+' THEN 1 ELSE 0 END) AS to_90_plus
FROM moves
GROUP BY sep_bucket
ORDER BY MIN(sep_dpd);`,
        ordered: 'sep_bucket',
        altSolutions: [
          `SELECT ${B('s9.dpd')} AS sep_bucket, SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) AS to_current, SUM(CASE WHEN s10.dpd BETWEEN 1 AND 30 THEN 1 ELSE 0 END) AS to_1_30, SUM(CASE WHEN s10.dpd BETWEEN 31 AND 60 THEN 1 ELSE 0 END) AS to_31_60, SUM(CASE WHEN s10.dpd BETWEEN 61 AND 90 THEN 1 ELSE 0 END) AS to_61_90, SUM(CASE WHEN s10.dpd > 90 THEN 1 ELSE 0 END) AS to_90_plus ${MOVES} GROUP BY sep_bucket ORDER BY MIN(s9.dpd);`,
          `WITH moves AS (SELECT ${B('s9.dpd')} AS sep_bucket, ${B('s10.dpd')} AS oct_bucket ${MOVES}) SELECT sep_bucket, COUNT(*) FILTER (WHERE oct_bucket = 'Current') AS to_current, COUNT(*) FILTER (WHERE oct_bucket = '1-30') AS to_1_30, COUNT(*) FILTER (WHERE oct_bucket = '31-60') AS to_31_60, COUNT(*) FILTER (WHERE oct_bucket = '61-90') AS to_61_90, COUNT(*) FILTER (WHERE oct_bucket = '90+') AS to_90_plus FROM moves GROUP BY sep_bucket ORDER BY CASE sep_bucket WHEN 'Current' THEN 0 WHEN '1-30' THEN 1 WHEN '31-60' THEN 2 WHEN '61-90' THEN 3 ELSE 4 END;`
        ],
        requires: [ON_THE_LIMIT([30, 60, 90]), OCT_FROM_SNAPSHOT],
        wrong: [
          `SELECT ${B('s9.dpd')} AS sep_bucket, SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) AS to_current, SUM(CASE WHEN s10.dpd BETWEEN 1 AND 30 THEN 1 ELSE 0 END) AS to_1_30, SUM(CASE WHEN s10.dpd BETWEEN 31 AND 60 THEN 1 ELSE 0 END) AS to_31_60, SUM(CASE WHEN s10.dpd BETWEEN 61 AND 90 THEN 1 ELSE 0 END) AS to_61_90, SUM(CASE WHEN s10.dpd > 90 THEN 1 ELSE 0 END) AS to_90_plus FROM loan_snapshots s9 JOIN loan_snapshots s10 ON s10.loan_id = s9.loan_id AND s10.snapshot_month = '2026-10' WHERE s9.snapshot_month = '2026-09' GROUP BY sep_bucket ORDER BY MIN(s9.dpd);`,
          `SELECT ${B('s9.dpd')} AS sep_bucket, SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) AS to_current, SUM(CASE WHEN s10.dpd BETWEEN 1 AND 30 THEN 1 ELSE 0 END) AS to_1_30, SUM(CASE WHEN s10.dpd BETWEEN 31 AND 60 THEN 1 ELSE 0 END) AS to_31_60, SUM(CASE WHEN s10.dpd BETWEEN 61 AND 90 THEN 1 ELSE 0 END) AS to_61_90, SUM(CASE WHEN s10.dpd > 90 THEN 1 ELSE 0 END) AS to_90_plus ${MOVES} GROUP BY sep_bucket ORDER BY sep_bucket;`,
          `SELECT ${B('s10.dpd')} AS sep_bucket, SUM(CASE WHEN s9.dpd = 0 THEN 1 ELSE 0 END) AS to_current, SUM(CASE WHEN s9.dpd BETWEEN 1 AND 30 THEN 1 ELSE 0 END) AS to_1_30, SUM(CASE WHEN s9.dpd BETWEEN 31 AND 60 THEN 1 ELSE 0 END) AS to_31_60, SUM(CASE WHEN s9.dpd BETWEEN 61 AND 90 THEN 1 ELSE 0 END) AS to_61_90, SUM(CASE WHEN s9.dpd > 90 THEN 1 ELSE 0 END) AS to_90_plus ${MOVES} GROUP BY sep_bucket ORDER BY MIN(s10.dpd);`,
          `SELECT ${B('s9.dpd')} AS sep_bucket, SUM(CASE WHEN l.dpd = 0 THEN 1 ELSE 0 END) AS to_current, SUM(CASE WHEN l.dpd BETWEEN 1 AND 29 THEN 1 ELSE 0 END) AS to_1_30, SUM(CASE WHEN l.dpd BETWEEN 30 AND 60 THEN 1 ELSE 0 END) AS to_31_60, SUM(CASE WHEN l.dpd > 60 THEN 1 ELSE 0 END) AS to_61_90, 0 AS to_90_plus ${MOVES} GROUP BY sep_bucket ORDER BY MIN(s9.dpd);`,
          `WITH moves AS (SELECT s9.dpd AS sep_dpd, ${B_OFF('s9.dpd')} AS sep_bucket, ${B_OFF('s10.dpd')} AS oct_bucket ${MOVES}) SELECT sep_bucket, SUM(CASE WHEN oct_bucket = 'Current' THEN 1 ELSE 0 END) AS to_current, SUM(CASE WHEN oct_bucket = '1-30' THEN 1 ELSE 0 END) AS to_1_30, SUM(CASE WHEN oct_bucket = '31-60' THEN 1 ELSE 0 END) AS to_31_60, SUM(CASE WHEN oct_bucket = '61-90' THEN 1 ELSE 0 END) AS to_61_90, SUM(CASE WHEN oct_bucket = '90+' THEN 1 ELSE 0 END) AS to_90_plus FROM moves GROUP BY sep_bucket ORDER BY MIN(sep_dpd);`,
          `WITH moves AS (SELECT s9.dpd AS sep_dpd, ${B('s9.dpd')} AS sep_bucket, ${B('l.dpd')} AS oct_bucket FROM loan_snapshots s9 JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND l.status <> 'Written Off') SELECT sep_bucket, SUM(CASE WHEN oct_bucket = 'Current' THEN 1 ELSE 0 END) AS to_current, SUM(CASE WHEN oct_bucket = '1-30' THEN 1 ELSE 0 END) AS to_1_30, SUM(CASE WHEN oct_bucket = '31-60' THEN 1 ELSE 0 END) AS to_31_60, SUM(CASE WHEN oct_bucket = '61-90' THEN 1 ELSE 0 END) AS to_61_90, SUM(CASE WHEN oct_bucket = '90+' THEN 1 ELSE 0 END) AS to_90_plus FROM moves GROUP BY sep_bucket ORDER BY MIN(sep_dpd);`
        ],
        traps: [
          { re: /ORDER\s+BY\s+(\w+\.)?sep_bucket/i, msg: 'By label, <code>Current</code> comes last. Sort by <code>MIN(sep_dpd)</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'Written-off loans are still in the snapshots. Join <code>loans</code> and filter on <code>status</code>.' },
          { re: /^(?![\s\S]*'2026-10')/i, msg: 'You need September and October side by side. Join <code>loan_snapshots</code> to itself, with the October month in the <code>ON</code>.' }
        ],
        hints: [`The query in the editor puts each loan's September and October on one row. Add two labels to the <code>moves</code> step.`, 'One <code>CASE</code> on <code>s9.dpd</code> named <code>sep_bucket</code>, and the same <code>CASE</code> on <code>s10.dpd</code> named <code>oct_bucket</code>.', `Under <code>SELECT sep_bucket,</code> write <code>SUM(CASE WHEN oct_bucket = 'Current' THEN 1 ELSE 0 END) AS to_current</code>, and the same for each other column.`],
        win: `Five went from 90+ to Current. All restructured, so I'm not celebrating.`,
        pattern: { sql: `WITH moves AS (\n  -- one row per loan: start_bucket, end_bucket\n)\nSELECT start_bucket,\n  SUM(CASE WHEN end_bucket = 'A' THEN 1 ELSE 0 END) AS to_a,\n  SUM(CASE WHEN end_bucket = 'B' THEN 1 ELSE 0 END) AS to_b\nFROM moves\nGROUP BY start_bucket;`, note: 'Migration matrix: start as rows, end as columns' }
      },
      {
        id: '9.3',
        title: 'Roll rate per bucket',
        from: 'Nadia, Credit Risk',
        teach: `<p>A [[roll rate]] is the share of a bucket that moved to a worse one a month later. A text label can't tell you which bucket is worse. So number them, from 0 for Current to 4 for 90+. Worse is then a higher number.</p>`,
        ex: [
          [`WITH moves AS (`, `First make a step called moves`],
          [`  SELECT CASE WHEN s8.dpd = 0 THEN 'Clean' WHEN s8.dpd <= 90 THEN 'Late' ELSE 'Bad' END AS stage,`, `with each loan's August stage,`],
          [`    CASE WHEN s8.dpd = 0 THEN 0 WHEN s8.dpd <= 90 THEN 1 ELSE 2 END AS aug_no,`, `the matching number for August`],
          [`    CASE WHEN s9.dpd = 0 THEN 0 WHEN s9.dpd <= 90 THEN 1 ELSE 2 END AS sep_no`, `and the number for September,`],
          [`  FROM loan_snapshots s8`, `starting from the snapshot rows`],
          [`  JOIN loan_snapshots s9 ON s9.loan_id = s8.loan_id AND s9.snapshot_month = '2026-09'`, `paired with the same loan's September row`],
          [`  JOIN loans l ON l.loan_id = s8.loan_id`, `and its row in loans,`],
          [`  WHERE s8.snapshot_month = '2026-08' AND l.status <> 'Written Off'`, `using August as the start and no written-off loans,`],
          [`)`, `and then,`],
          [`SELECT stage,`, `for each August stage, show its name,`],
          [`  COUNT(*) AS loans,`, `how many loans started there,`],
          [`  SUM(CASE WHEN sep_no > aug_no THEN 1 ELSE 0 END) AS rolled`, `and how many had a higher number a month later,`],
          [`FROM moves`, `reading from that step,`],
          [`GROUP BY stage`, `with one row per stage,`],
          [`ORDER BY MIN(aug_no);`, `from best stage to worst.`]
        ],
        task: 'Tell me which bucket to call first. Roll rates from 2026-09 to 2026-10, no written-off loans. Per <code>sep_bucket</code>, in order: <code>Current</code>, <code>1-30</code>, <code>31-60</code>, <code>61-90</code>. Leave out <code>90+</code>. <code>loans</code>, <code>rolled</code> (now in any worse bucket), <code>roll_rate_pct</code>, 1 decimal.',
        starter: `WITH moves AS (
  SELECT
    -- add sep_bucket, sep_no and oct_no here
  FROM loan_snapshots s9
  JOIN loan_snapshots s10
    ON s10.loan_id = s9.loan_id
    AND s10.snapshot_month = '2026-10'
  JOIN loans l
    ON l.loan_id = s9.loan_id
  WHERE s9.snapshot_month = '2026-09'
    AND l.status <> 'Written Off'
)
-- read from moves here, with one row per sep_bucket`,
        solution: `WITH moves AS (
  SELECT ${bucket('s9.dpd')} AS sep_bucket,
    ${bucketNo('s9.dpd')} AS sep_no,
    ${bucketNo('s10.dpd')} AS oct_no
  FROM loan_snapshots s9
  JOIN loan_snapshots s10
    ON s10.loan_id = s9.loan_id
    AND s10.snapshot_month = '2026-10'
  JOIN loans l
    ON l.loan_id = s9.loan_id
  WHERE s9.snapshot_month = '2026-09'
    AND l.status <> 'Written Off'
)
SELECT sep_bucket,
  COUNT(*) AS loans,
  SUM(CASE WHEN oct_no > sep_no THEN 1 ELSE 0 END) AS rolled,
  ROUND(100.0 * SUM(CASE WHEN oct_no > sep_no THEN 1 ELSE 0 END) / COUNT(*), 1) AS roll_rate_pct
FROM moves
WHERE sep_no < 4
GROUP BY sep_bucket
ORDER BY MIN(sep_no);`,
        ordered: 'sep_bucket',
        altSolutions: [
          `SELECT ${B('s9.dpd')} AS sep_bucket, COUNT(*) AS loans, SUM(CASE WHEN ${BN('s10.dpd')} > ${BN('s9.dpd')} THEN 1 ELSE 0 END) AS rolled, ROUND(100.0 * SUM(CASE WHEN ${BN('s10.dpd')} > ${BN('s9.dpd')} THEN 1 ELSE 0 END) / COUNT(*), 1) AS roll_rate_pct ${MOVES} AND s9.dpd <= 90 GROUP BY sep_bucket ORDER BY MIN(s9.dpd);`,
          `WITH moves AS (SELECT s9.dpd AS d9, s10.dpd AS d10 ${MOVES} AND s9.dpd <= 90), flagged AS (SELECT d9, ${B('d9')} AS sep_bucket, CASE WHEN (d9 = 0 AND d10 > 0) OR (d9 BETWEEN 1 AND 30 AND d10 > 30) OR (d9 BETWEEN 31 AND 60 AND d10 > 60) OR (d9 BETWEEN 61 AND 90 AND d10 > 90) THEN 1 ELSE 0 END AS rolled FROM moves) SELECT sep_bucket, COUNT(*) AS loans, SUM(rolled) AS rolled, ROUND(100.0 * SUM(rolled) / COUNT(*), 1) AS roll_rate_pct FROM flagged GROUP BY sep_bucket ORDER BY MIN(d9);`,
          `WITH bucketed AS (SELECT s.snapshot_month, s.loan_id, ${B('s.dpd')} AS dpd_bucket, ${BN('s.dpd')} AS bucket_no FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE l.status <> 'Written Off') SELECT sep.dpd_bucket AS sep_bucket, COUNT(*) AS loans, SUM(CASE WHEN oct.bucket_no > sep.bucket_no THEN 1 ELSE 0 END) AS rolled, ROUND(100.0 * SUM(CASE WHEN oct.bucket_no > sep.bucket_no THEN 1 ELSE 0 END) / COUNT(*), 1) AS roll_rate_pct FROM bucketed sep JOIN bucketed oct ON oct.loan_id = sep.loan_id AND oct.snapshot_month = '2026-10' WHERE sep.snapshot_month = '2026-09' AND sep.dpd_bucket <> '90+' GROUP BY sep.dpd_bucket, sep.bucket_no ORDER BY sep.bucket_no;`
        ],
        requires: [
          { re: /^(?![\s\S]*dpd\w*\s*>\s*[\w.]*dpd)/i, msg: 'This compares days. A loan that goes from 10 to 25 days is still in 1-30, so today it matches only by luck. Compare the bucket numbers.' },
          { re: /^(?![\s\S]*(\+\s*1\b|-\s*[\w.]+\s*=\s*1\b|\bEND\s*=\s*1\b))/i, msg: 'A loan can skip a bucket, today none did. Use <code>&gt;</code> on the bucket numbers.' },
          ON_THE_LIMIT([30, 60, 90]),
          OCT_FROM_SNAPSHOT
        ],
        wrong: [
          `SELECT ${B('s9.dpd')} AS sep_bucket, COUNT(*) AS loans, SUM(CASE WHEN ${B('s10.dpd')} <> ${B('s9.dpd')} THEN 1 ELSE 0 END) AS rolled, ROUND(100.0 * SUM(CASE WHEN ${B('s10.dpd')} <> ${B('s9.dpd')} THEN 1 ELSE 0 END) / COUNT(*), 1) AS roll_rate_pct ${MOVES} AND s9.dpd <= 90 GROUP BY sep_bucket ORDER BY MIN(s9.dpd);`,
          `SELECT ${B('s9.dpd')} AS sep_bucket, COUNT(*) AS loans, SUM(CASE WHEN ${BN('s10.dpd')} > ${BN('s9.dpd')} THEN 1 ELSE 0 END) AS rolled, ROUND(100.0 * SUM(CASE WHEN ${BN('s10.dpd')} > ${BN('s9.dpd')} THEN 1 ELSE 0 END) / COUNT(*), 1) AS roll_rate_pct ${MOVES} GROUP BY sep_bucket ORDER BY MIN(s9.dpd);`,
          `SELECT ${B('s9.dpd')} AS sep_bucket, COUNT(*) AS loans, SUM(CASE WHEN ${BN('s10.dpd')} > ${BN('s9.dpd')} THEN 1 ELSE 0 END) AS rolled, 100 * SUM(CASE WHEN ${BN('s10.dpd')} > ${BN('s9.dpd')} THEN 1 ELSE 0 END) / COUNT(*) AS roll_rate_pct ${MOVES} AND s9.dpd <= 90 GROUP BY sep_bucket ORDER BY MIN(s9.dpd);`,
          `WITH moves AS (SELECT s9.dpd AS sep_dpd, ${B('s9.dpd')} AS sep_bucket, CASE WHEN s10.dpd > s9.dpd THEN 1 ELSE 0 END AS rolled ${MOVES}) ${ROLL_RATE_OUT}`,
          `WITH moves AS (SELECT s9.dpd AS sep_dpd, ${B('s9.dpd')} AS sep_bucket, CASE WHEN ${BN('s10.dpd')} = ${BN('s9.dpd')} + 1 THEN 1 ELSE 0 END AS rolled ${MOVES}) ${ROLL_RATE_OUT}`,
          `WITH moves AS (SELECT s9.dpd AS sep_dpd, ${B_OFF('s9.dpd')} AS sep_bucket, CASE WHEN ${BN_OFF('s10.dpd')} > ${BN_OFF('s9.dpd')} THEN 1 ELSE 0 END AS rolled ${MOVES}) ${ROLL_RATE_OUT}`,
          `WITH moves AS (SELECT s9.dpd AS sep_dpd, ${B('s9.dpd')} AS sep_bucket, CASE WHEN ${BN('l.dpd')} > ${BN('s9.dpd')} THEN 1 ELSE 0 END AS rolled FROM loan_snapshots s9 JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND l.status <> 'Written Off') ${ROLL_RATE_OUT}`
        ],
        traps: [
          { re: /<>\s*(sep|s9|\w*)\.?(dpd_bucket|sep_bucket)|(oct_bucket|dpd_bucket)\s*<>\s*\w*\.?(sep_bucket|dpd_bucket)/i, msg: 'Another bucket can also be a better one. Compare the bucket numbers with <code>&gt;</code>.' },
          { re: /END\s*<>\s*CASE/i, msg: 'Another bucket can also be a better one. Compare the bucket numbers with <code>&gt;</code>.' },
          { re: /^(?![\s\S]*(<>\s*'90\+'|\b(AND|WHERE)\s+(\w+\.)?\w*dpd\s*<=\s*90|_no\s*(<\s*4|<=\s*3)))/i, msg: 'Nothing is worse than 90+. Leave that row out in <code>WHERE</code>.' },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['The join is already in the editor. Add <code>sep_bucket</code>, <code>sep_no</code> and <code>oct_no</code> where the comment is.', 'Number the buckets from 0 to 4, one <code>CASE</code> per month, with the same limits as the label.', 'Read from <code>moves</code> with <code>WHERE sep_no &lt; 4</code>, group by <code>sep_bucket</code>, sort by <code>MIN(sep_no)</code>.', '<code>rolled</code> is <code>SUM(CASE WHEN oct_no &gt; sep_no THEN 1 ELSE 0 END)</code>.'],
        win: 'The 1-30 bucket, then. Can I have the same per product?',
        pattern: { sql: `SUM(CASE WHEN oct_no > sep_no THEN 1 ELSE 0 END) AS rolled`, note: 'Roll rate: numbered buckets turn "worse" into a greater-than' },
      },
      {
        id: '9.4',
        title: 'Cure rate by product',
        from: 'Fitri, Desk Call lead',
        teach: '<p>A [[cure]] is a late loan that is on time again a month later. Divide by the loans that were late at the start, and by nothing else.</p>',
        ex: [
          [`SELECT c.employment,`, `For each employment type, show its name,`],
          [`  COUNT(*) AS overdue_aug,`, `how many loans were overdue at the end of August`],
          [`  SUM(CASE WHEN s9.dpd = 0 THEN 1 ELSE 0 END) AS cured_sep`, `and how many of those were current at the end of September,`],
          [`FROM loan_snapshots s8`, `starting from the snapshot rows`],
          [`JOIN loan_snapshots s9 ON s9.loan_id = s8.loan_id AND s9.snapshot_month = '2026-09'`, `paired with the same loan's September row,`],
          [`JOIN loans l ON l.loan_id = s8.loan_id`, `then its loan`],
          [`JOIN customers c ON c.customer_id = l.customer_id`, `and its customer,`],
          [`WHERE s8.snapshot_month = '2026-08'`, `keeping August as the start,`],
          [`  AND s8.dpd > 0`, `only loans overdue at that point,`],
          [`  AND l.status <> 'Written Off'`, `and no written-off loans,`],
          [`GROUP BY c.employment;`, `with one row per employment type.`]
        ],
        task: 'Which product recovers best? Take loans with <code>dpd</code> above 0 in the <code>2026-09</code> snapshot, not written off. Per <code>product</code>: <code>overdue_sep</code>, <code>cured_oct</code> (<code>dpd</code> 0 in <code>2026-10</code>) and <code>cure_rate_pct</code>, 1 decimal, highest first.',
        solution: `SELECT l.product,
  COUNT(*) AS overdue_sep,
  SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) AS cured_oct,
  ROUND(100.0 * SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS cure_rate_pct
FROM loan_snapshots s9
JOIN loan_snapshots s10
  ON s10.loan_id = s9.loan_id
  AND s10.snapshot_month = '2026-10'
JOIN loans l
  ON l.loan_id = s9.loan_id
WHERE s9.snapshot_month = '2026-09'
  AND s9.dpd > 0
  AND l.status <> 'Written Off'
GROUP BY l.product
ORDER BY cure_rate_pct DESC;`,
        ordered: 'cure_rate_pct',
        altSolutions: [
          `WITH overdue AS (SELECT s9.loan_id FROM loan_snapshots s9 JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND s9.dpd > 0 AND l.status <> 'Written Off'), cured AS (SELECT o.loan_id FROM overdue o JOIN loan_snapshots s10 ON s10.loan_id = o.loan_id WHERE s10.snapshot_month = '2026-10' AND s10.dpd = 0) SELECT l.product, COUNT(o.loan_id) AS overdue_sep, COUNT(k.loan_id) AS cured_oct, ROUND(100.0 * COUNT(k.loan_id) / COUNT(o.loan_id), 1) AS cure_rate_pct FROM overdue o JOIN loans l ON l.loan_id = o.loan_id LEFT JOIN cured k ON k.loan_id = o.loan_id GROUP BY l.product ORDER BY cure_rate_pct DESC;`,
          `SELECT l.product, COUNT(*) AS overdue_sep, COUNT(*) FILTER (WHERE s10.dpd = 0) AS cured_oct, ROUND(COUNT(*) FILTER (WHERE s10.dpd = 0) * 100.0 / COUNT(*), 1) AS cure_rate_pct FROM loan_snapshots s9 JOIN loan_snapshots s10 ON s10.loan_id = s9.loan_id JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND s10.snapshot_month = '2026-10' AND s9.dpd > 0 AND l.status <> 'Written Off' GROUP BY l.product ORDER BY 4 DESC;`
        ],
        requires: [OCT_FROM_SNAPSHOT],
        wrong: [
          `SELECT l.product, COUNT(*) AS overdue_sep, SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) AS cured_oct, ROUND(100.0 * SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS cure_rate_pct FROM loan_snapshots s9 JOIN loan_snapshots s10 ON s10.loan_id = s9.loan_id AND s10.snapshot_month = '2026-10' JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND s9.dpd > 0 GROUP BY l.product ORDER BY cure_rate_pct DESC;`,
          `SELECT l.product, COUNT(*) AS overdue_sep, SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) AS cured_oct, ROUND(100.0 * SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS cure_rate_pct FROM loan_snapshots s9 JOIN loan_snapshots s10 ON s10.loan_id = s9.loan_id AND s10.snapshot_month = '2026-10' JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND l.status <> 'Written Off' GROUP BY l.product ORDER BY cure_rate_pct DESC;`,
          `SELECT l.product, COUNT(*) AS overdue_sep, SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) AS cured_oct, ROUND(100.0 * SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS cure_rate_pct FROM loan_snapshots s9 JOIN loan_snapshots s10 ON s10.loan_id = s9.loan_id AND s10.snapshot_month = '2026-10' JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND s9.dpd > 0 AND s10.dpd = 0 AND l.status <> 'Written Off' GROUP BY l.product ORDER BY cure_rate_pct DESC;`,
          `SELECT l.product, COUNT(*) AS overdue_sep, SUM(CASE WHEN l.dpd = 0 THEN 1 ELSE 0 END) AS cured_oct, ROUND(100.0 * SUM(CASE WHEN l.dpd = 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS cure_rate_pct FROM loan_snapshots s9 JOIN loans l ON l.loan_id = s9.loan_id WHERE s9.snapshot_month = '2026-09' AND s9.dpd > 0 AND l.status <> 'Written Off' GROUP BY l.product ORDER BY cure_rate_pct DESC;`
        ],
        traps: [
          { re: /WHERE[^;]*s10\.dpd\s*=\s*0/i, msg: 'Now only cured loans are left, and every rate is 100%. Keep the October test inside the <code>CASE</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: `Written-off loans don't count here. Join <code>loans</code> and filter on <code>status</code>.` },
          { re: /^(?![\s\S]*dpd\s*(>\s*0|<>\s*0|>=\s*1))/i, msg: 'Divide only by loans that were late in September. Add <code>s9.dpd &gt; 0</code> in <code>WHERE</code>.' },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['Join <code>loan_snapshots</code> again for 2026-10, on <code>loan_id</code>, and join <code>loans</code> for <code>product</code> and <code>status</code>.', '<code>COUNT(*)</code> is <code>overdue_sep</code>, <code>SUM(CASE WHEN s10.dpd = 0 THEN 1 ELSE 0 END)</code> is <code>cured_oct</code>. Divide them, with <code>100.0 *</code> in front.'],
        win: `Home loans, 50%, but that's only 10 of them.`,
        pattern: { sql: `SELECT product,\n  COUNT(*) AS overdue_start,\n  SUM(CASE WHEN end_dpd = 0 THEN 1 ELSE 0 END) AS cured\nFROM start_month_joined_to_end_month\nWHERE start_dpd > 0\nGROUP BY product;`, note: 'Cure rate: overdue at the start, current at the end' }
      },
      {
        id: '9.5',
        title: 'Collection efficiency',
        from: 'Bu Ratna, Portfolio Manager',
        teach: '<p>[[Collection efficiency|collection efficiency]] is the cash that came in, as a percent of the [[installment]] due. Add up the cash per loan in a [[CTE]] first, or a loan with three payments counts its installment three times. <code>LEFT JOIN</code> it to keep loans that paid nothing.</p>',
        other: 'SQL Server, and Oracle before 23ai, refuse an alias in <code>GROUP BY</code>. Repeat the whole <code>CASE</code> there.',
        ex: [
          [`WITH cash AS (`, `First make a step called cash`],
          [`  SELECT p.loan_id, SUM(p.amount) AS sep_cash`, `with each loan's total cash`],
          [`  FROM payments p`, `from the payments`],
          [`  WHERE p.payment_date BETWEEN '2026-09-01' AND '2026-09-30'`, `made in September,`],
          [`    AND p.amount > 0`, `above zero,`],
          [`  GROUP BY p.loan_id`, `one row per loan,`],
          [`)`, `and then,`],
          [`SELECT l.product,`, `for each product, show its name,`],
          [`  SUM(l.installment) AS installment_due,`, `the installments due`],
          [`  COALESCE(SUM(ca.sep_cash), 0) AS cash_collected`, `and the cash collected, or 0 if none,`],
          [`FROM loans l`, `from the loans table,`],
          [`LEFT JOIN cash ca ON ca.loan_id = l.loan_id`, `keeping loans that paid nothing,`],
          [`WHERE l.status <> 'Written Off'`, `leaving out written-off loans,`],
          [`GROUP BY l.product;`, `with one row per product.`]
        ],
        task: 'Do late customers pay at all? 2026-09 snapshot, no written-off loans, per <code>sep_bucket</code> (<code>Current</code>, <code>1-30</code>, <code>31-60</code>, <code>61-90</code>, <code>90+</code>, in order): <code>installment_due</code> (sum of <code>installment</code>), <code>cash_collected</code> (October 2026 payments above 0, 0 if none), <code>efficiency_pct</code>, 1 decimal.',
        solution: `WITH cash AS (
  SELECT p.loan_id, SUM(p.amount) AS oct_cash
  FROM payments p
  WHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31'
    AND p.amount > 0
  GROUP BY p.loan_id
)
SELECT ${bucket('s.dpd')} AS sep_bucket,
  SUM(l.installment) AS installment_due,
  COALESCE(SUM(ca.oct_cash), 0) AS cash_collected,
  ROUND(100.0 * COALESCE(SUM(ca.oct_cash), 0) / SUM(l.installment), 1) AS efficiency_pct
FROM loan_snapshots s
JOIN loans l
  ON l.loan_id = s.loan_id
LEFT JOIN cash ca
  ON ca.loan_id = s.loan_id
WHERE s.snapshot_month = '2026-09'
  AND l.status <> 'Written Off'
GROUP BY sep_bucket
ORDER BY MIN(s.dpd);`,
        ordered: 'sep_bucket',
        altSolutions: [
          `WITH cash AS (SELECT loan_id, SUM(amount) AS oct_cash FROM payments WHERE strftime('%Y-%m', payment_date) = '2026-10' AND amount > 0 GROUP BY loan_id), start AS (SELECT s.loan_id, s.dpd, l.installment, ${B('s.dpd')} AS sep_bucket FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.snapshot_month = '2026-09' AND l.status <> 'Written Off') SELECT st.sep_bucket, SUM(st.installment) AS installment_due, SUM(COALESCE(ca.oct_cash, 0)) AS cash_collected, ROUND(100.0 * SUM(COALESCE(ca.oct_cash, 0)) / SUM(st.installment), 1) AS efficiency_pct FROM start st LEFT JOIN cash ca ON ca.loan_id = st.loan_id GROUP BY st.sep_bucket ORDER BY MIN(st.dpd);`
        ],
        requires: [ON_THE_LIMIT([30, 60, 90]), NO_SUM_DISTINCT],
        wrong: [
          `SELECT ${B('s.dpd')} AS sep_bucket, SUM(l.installment) AS installment_due, COALESCE(SUM(p.amount), 0) AS cash_collected, ROUND(100.0 * COALESCE(SUM(p.amount), 0) / SUM(l.installment), 1) AS efficiency_pct FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id LEFT JOIN payments p ON p.loan_id = s.loan_id AND p.payment_date BETWEEN '2026-10-01' AND '2026-10-31' AND p.amount > 0 WHERE s.snapshot_month = '2026-09' AND l.status <> 'Written Off' GROUP BY sep_bucket ORDER BY MIN(s.dpd);`,
          `WITH cash AS (SELECT p.loan_id, SUM(p.amount) AS oct_cash FROM payments p WHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31' AND p.amount > 0 GROUP BY p.loan_id) SELECT ${B('s.dpd')} AS sep_bucket, SUM(l.installment) AS installment_due, COALESCE(SUM(ca.oct_cash), 0) AS cash_collected, ROUND(100.0 * COALESCE(SUM(ca.oct_cash), 0) / SUM(l.installment), 1) AS efficiency_pct FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id JOIN cash ca ON ca.loan_id = s.loan_id WHERE s.snapshot_month = '2026-09' AND l.status <> 'Written Off' GROUP BY sep_bucket ORDER BY MIN(s.dpd);`,
          `WITH cash AS (SELECT p.loan_id, SUM(p.amount) AS oct_cash FROM payments p WHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31' AND p.amount > 0 GROUP BY p.loan_id) SELECT ${B('s.dpd')} AS sep_bucket, SUM(l.installment) AS installment_due, COALESCE(SUM(ca.oct_cash), 0) AS cash_collected, ROUND(100.0 * COALESCE(SUM(ca.oct_cash), 0) / SUM(l.installment), 1) AS efficiency_pct FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id LEFT JOIN cash ca ON ca.loan_id = s.loan_id WHERE s.snapshot_month = '2026-09' GROUP BY sep_bucket ORDER BY MIN(s.dpd);`,
          `WITH cash AS (SELECT p.loan_id, SUM(p.amount) AS oct_cash FROM payments p WHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31' AND p.amount > 0 GROUP BY p.loan_id) SELECT ${B('s.dpd')} AS sep_bucket, SUM(l.installment) AS installment_due, COALESCE(SUM(ca.oct_cash), 0) AS cash_collected, ROUND(100.0 * COALESCE(SUM(ca.oct_cash), 0) / SUM(l.installment), 1) AS efficiency_pct FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id LEFT JOIN cash ca ON ca.loan_id = s.loan_id WHERE s.snapshot_month = '2026-09' AND l.status <> 'Written Off' GROUP BY sep_bucket ORDER BY sep_bucket;`
        ],
        traps: [
          { re: /LEFT\s+JOIN\s+payments/i, msg: 'A loan with two payments counts its installment twice. Add up the cash per loan in a CTE first.' },
          { re: /^(?![\s\S]*LEFT\s+JOIN)/i, msg: 'A plain JOIN drops the loans that paid nothing. Use a <code>LEFT JOIN</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'Nothing is due on written-off loans here. Filter on <code>status</code>.' },
          { re: /ORDER\s+BY\s+(\w+\.)?sep_bucket/i, msg: 'By label, <code>Current</code> comes last. Sort by <code>MIN(s.dpd)</code>.' },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['Start with a CTE: one row per loan with its October cash, only payments above 0.', 'Then the 2026-09 rows of <code>loan_snapshots</code>, joined to <code>loans</code> for <code>installment</code> and <code>status</code>, and <code>LEFT JOIN</code> your CTE.', 'Group by the bucket <code>CASE</code>, sort by <code>MIN(s.dpd)</code>. The cash is <code>COALESCE(SUM(ca.oct_cash), 0)</code>.'],
        win: '90+ pays 50% and 1-30 only 24%? I want to see those loans.',
        pattern: { sql: `WITH cash AS (\n  SELECT loan_id, SUM(amount) AS period_cash\n  FROM payments\n  WHERE payment_date BETWEEN '2026-10-01' AND '2026-10-31'\n  GROUP BY loan_id\n)\nSELECT l.product,\n  SUM(l.installment) AS installment_due,\n  COALESCE(SUM(ca.period_cash), 0) AS cash_collected\nFROM loans l\nLEFT JOIN cash ca\n  ON ca.loan_id = l.loan_id\nGROUP BY l.product;`, note: 'Collection efficiency: cash per loan first, then against the installment' }
      },
      {
        id: '9.6',
        title: 'Flag each promise kept or not',
        from: 'Yusuf, Field team lead',
        teach: `<p>A [[PTP]] is kept when a payment arrives from <code>activity_date</code> to <code>ptp_date</code>, both days included. If not, it's a [[broken PTP]]. <code>EXISTS</code> also works inside <code>CASE</code>: 1 if there's a payment, 0 if there isn't. In <code>WHERE</code> it would drop the broken ones.</p>`,
        ex: [
          [`SELECT a.activity_id,`, `For each promise, show its id,`],
          [`  a.activity_date,`, `the day it was made,`],
          [`  a.ptp_date,`, `the day money was promised,`],
          [`  CASE WHEN EXISTS (`, `and a 1 when there is`],
          [`    SELECT 1 FROM payments p`, `a payment`],
          [`    WHERE p.loan_id = a.loan_id`, `on the same loan`],
          [`      AND p.payment_date BETWEEN a.activity_date AND a.ptp_date`, `between those two days,`],
          [`  ) THEN 1 ELSE 0 END AS kept`, `or a 0 when there is none,`],
          [`FROM collection_activities a`, `from the activities,`],
          [`WHERE a.result = 'PTP'`, `keeping only promises`],
          [`  AND a.loan_id = 118;`, `on loan 118.`]
        ],
        task: 'My team came back from September with many promises. Which ones were kept? <code>result</code> PTP, <code>activity_type</code> Visit, <code>activity_date</code> in September 2026: <code>activity_id</code>, <code>loan_id</code>, <code>ptp_date</code> and <code>kept</code>, 1 if the loan has any payment from <code>activity_date</code> to <code>ptp_date</code>, otherwise 0.',
        solution: `SELECT a.activity_id,
  a.loan_id,
  a.ptp_date,
  CASE WHEN EXISTS (
    SELECT 1
    FROM payments p
    WHERE p.loan_id = a.loan_id
      AND p.payment_date BETWEEN a.activity_date AND a.ptp_date
  ) THEN 1 ELSE 0 END AS kept
FROM collection_activities a
WHERE a.result = 'PTP'
  AND a.activity_type = 'Visit'
  AND a.activity_date BETWEEN '2026-09-01' AND '2026-09-30';`,
        altSolutions: [
          `SELECT a.activity_id, a.loan_id, a.ptp_date, ${KEPT} AS kept FROM collection_activities a WHERE a.result = 'PTP' AND a.activity_type = 'Visit' AND substr(a.activity_date, 1, 7) = '2026-09';`,
          `SELECT a.activity_id, a.loan_id, a.ptp_date, CASE WHEN (SELECT COUNT(*) FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date >= a.activity_date AND p.payment_date <= a.ptp_date) > 0 THEN 1 ELSE 0 END AS kept FROM collection_activities a WHERE a.result = 'PTP' AND a.activity_type = 'Visit' AND a.activity_date >= '2026-09-01' AND a.activity_date < '2026-10-01';`,
          `SELECT a.activity_id, a.loan_id, a.ptp_date, MAX(CASE WHEN p.payment_id IS NOT NULL THEN 1 ELSE 0 END) AS kept FROM collection_activities a LEFT JOIN payments p ON p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date WHERE a.result = 'PTP' AND a.activity_type = 'Visit' AND substr(a.activity_date, 1, 7) = '2026-09' GROUP BY a.activity_id, a.loan_id, a.ptp_date;`
        ],
        wrong: [
          `SELECT a.activity_id, a.loan_id, a.ptp_date, 1 AS kept FROM collection_activities a WHERE a.result = 'PTP' AND a.activity_type = 'Visit' AND a.activity_date BETWEEN '2026-09-01' AND '2026-09-30' AND ${KEPT};`,
          `SELECT a.activity_id, a.loan_id, a.ptp_date, CASE WHEN p.payment_id IS NOT NULL THEN 1 ELSE 0 END AS kept FROM collection_activities a LEFT JOIN payments p ON p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date WHERE a.result = 'PTP' AND a.activity_type = 'Visit' AND a.activity_date BETWEEN '2026-09-01' AND '2026-09-30';`,
          `SELECT a.activity_id, a.loan_id, a.ptp_date, CASE WHEN EXISTS (SELECT 1 FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date >= a.activity_date) THEN 1 ELSE 0 END AS kept FROM collection_activities a WHERE a.result = 'PTP' AND a.activity_type = 'Visit' AND a.activity_date BETWEEN '2026-09-01' AND '2026-09-30';`,
          `SELECT a.activity_id, a.loan_id, a.ptp_date, CASE WHEN EXISTS (SELECT 1 FROM payments p WHERE p.payment_date BETWEEN a.activity_date AND a.ptp_date) THEN 1 ELSE 0 END AS kept FROM collection_activities a WHERE a.result = 'PTP' AND a.activity_type = 'Visit' AND a.activity_date BETWEEN '2026-09-01' AND '2026-09-30';`,
          `SELECT a.activity_id, a.loan_id, a.ptp_date, CASE WHEN ${KEPT} THEN 1 ELSE 0 END AS kept FROM collection_activities a WHERE a.result = 'PTP' AND a.activity_date BETWEEN '2026-09-01' AND '2026-09-30';`
        ],
        traps: [
          { re: /^(?![\s\S]*(CASE\s+WHEN\s+EXISTS|SELECT\s+COUNT))[\s\S]*\bWHERE\b[\s\S]*\bEXISTS\b/i, msg: 'This drops the broken promises. Move it into a column: <code>CASE WHEN EXISTS (...) THEN 1 ELSE 0 END</code>.' },
          { re: /LEFT\s+JOIN\s+payments(?![\s\S]*\bMAX\b)/i, msg: 'A promise with two payments becomes two rows. Use <code>EXISTS</code>.' },
          { re: /^(?![\s\S]*(BETWEEN\s+(a\.)?activity_date|payment_date\s*<=?\s*(a\.)?ptp_date))/i, msg: `A payment weeks later doesn't count. The test needs an end too, at <code>ptp_date</code>.` },
          { re: /EXISTS\s*\(\s*SELECT\s+[^()]*\bFROM\s+payments\b(?![^()]*loan_id)/i, msg: 'This finds payments on any loan. Add <code>p.loan_id = a.loan_id</code> inside the <code>EXISTS</code>.' }
        ],
        hints: ['One row per promise. Filter on <code>result</code>, <code>activity_type</code> and the September dates.', 'Then a column <code>kept</code> with <code>CASE WHEN EXISTS (...) THEN 1 ELSE 0 END</code>.', 'Inside the <code>EXISTS</code>: <code>p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date</code>.'],
        win: 'Eight broken ones. Give me those addresses for tomorrow.',
        pattern: { sql: `CASE WHEN EXISTS (\n  SELECT 1\n  FROM payments p\n  WHERE p.loan_id = a.loan_id\n    AND p.payment_date BETWEEN a.activity_date AND a.ptp_date\n) THEN 1 ELSE 0 END AS kept`, note: 'PTP kept flag: one yes or no per promise' }
      },
      {
        id: '9.7',
        title: 'PTP kept rate by collector',
        from: 'Citra, Head of Collection',
        teach: `<p>Count only promises that were due by 2026-10-31. One that's due next week is neither kept nor broken. Put the flag from the last mission in a CTE, one row per promise, then divide <code>SUM(kept)</code> by <code>COUNT(*)</code>.</p>`,
        ex: [
          [`WITH due AS (`, `First make a step called due`],
          [`  SELECT a.activity_type,`, `with each promise's contact type`],
          [`    CASE WHEN EXISTS (`, `and a 1 when there is`],
          [`      SELECT 1 FROM payments p`, `a payment`],
          [`      WHERE p.loan_id = a.loan_id`, `on the same loan`],
          [`        AND p.payment_date BETWEEN a.activity_date AND a.ptp_date`, `between the contact date and the promised date,`],
          [`    ) THEN 1 ELSE 0 END AS kept`, `or a 0 when there is none,`],
          [`  FROM collection_activities a`, `taken from the activities,`],
          [`  WHERE a.result = 'PTP'`, `keeping only promises`],
          [`    AND a.ptp_date <= '2026-10-31'`, `that have already come due,`],
          [`)`, `and then,`],
          [`SELECT activity_type,`, `for each contact type, show its name,`],
          [`  COUNT(*) AS promises_due,`, `the promises due`],
          [`  SUM(kept) AS promises_kept`, `and how many were kept,`],
          [`FROM due`, `reading from that step,`],
          [`GROUP BY activity_type;`, `with one row per contact type.`]
        ],
        task: 'Whose promises hold? Per <code>collector_name</code>: <code>promises_due</code>, <code>promises_kept</code>, <code>kept_rate_pct</code> (1 decimal), highest first. Take <code>result</code> PTP with a <code>ptp_date</code> from <code>activity_date</code> to 2026-10-31. Kept is any payment on that loan from <code>activity_date</code> to <code>ptp_date</code>. Skip collectors without such a promise.',
        solution: `WITH due AS (
  SELECT a.collector_id,
    CASE WHEN EXISTS (
      SELECT 1
      FROM payments p
      WHERE p.loan_id = a.loan_id
        AND p.payment_date BETWEEN a.activity_date AND a.ptp_date
    ) THEN 1 ELSE 0 END AS kept
  FROM collection_activities a
  WHERE a.result = 'PTP'
    AND a.ptp_date <= '2026-10-31'
    AND a.ptp_date >= a.activity_date
)
SELECT k.collector_name,
  COUNT(*) AS promises_due,
  SUM(d.kept) AS promises_kept,
  ROUND(100.0 * SUM(d.kept) / COUNT(*), 1) AS kept_rate_pct
FROM due d
JOIN collectors k
  ON k.collector_id = d.collector_id
GROUP BY k.collector_name
ORDER BY kept_rate_pct DESC;`,
        ordered: 'kept_rate_pct',
        altSolutions: [
          `SELECT k.collector_name, COUNT(DISTINCT a.activity_id) AS promises_due, COUNT(DISTINCT CASE WHEN p.payment_id IS NOT NULL THEN a.activity_id END) AS promises_kept, ROUND(100.0 * COUNT(DISTINCT CASE WHEN p.payment_id IS NOT NULL THEN a.activity_id END) / COUNT(DISTINCT a.activity_id), 1) AS kept_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id LEFT JOIN payments p ON p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date WHERE a.result = 'PTP' AND a.ptp_date <= '2026-10-31' AND a.activity_date <= a.ptp_date GROUP BY k.collector_id, k.collector_name ORDER BY kept_rate_pct DESC;`,
          `SELECT k.collector_name, COUNT(*) AS promises_due, SUM(${KEPT}) AS promises_kept, ROUND(100.0 * SUM(${KEPT}) / COUNT(*), 1) AS kept_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' AND a.ptp_date BETWEEN a.activity_date AND '2026-10-31' GROUP BY k.collector_name ORDER BY kept_rate_pct DESC;`
        ],
        wrong: [
          `SELECT k.collector_name, COUNT(*) AS promises_due, COUNT(p.payment_id) AS promises_kept, ROUND(100.0 * COUNT(p.payment_id) / COUNT(*), 1) AS kept_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id LEFT JOIN payments p ON p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date WHERE a.result = 'PTP' AND a.ptp_date <= '2026-10-31' AND a.ptp_date >= a.activity_date GROUP BY k.collector_name ORDER BY kept_rate_pct DESC;`,
          `SELECT k.collector_name, COUNT(*) AS promises_due, SUM(${KEPT}) AS promises_kept, ROUND(100.0 * SUM(${KEPT}) / COUNT(*), 1) AS kept_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' AND a.ptp_date >= a.activity_date GROUP BY k.collector_name ORDER BY kept_rate_pct DESC;`,
          `SELECT k.collector_name, COUNT(*) AS promises_due, SUM(${KEPT}) AS promises_kept, ROUND(100.0 * SUM(${KEPT}) / COUNT(*), 1) AS kept_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' AND a.ptp_date <= '2026-10-31' GROUP BY k.collector_name ORDER BY kept_rate_pct DESC;`,
          `SELECT k.collector_name, COUNT(*) AS promises_due, SUM(EXISTS (SELECT 1 FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date >= a.activity_date)) AS promises_kept, ROUND(100.0 * SUM(EXISTS (SELECT 1 FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date >= a.activity_date)) / COUNT(*), 1) AS kept_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' AND a.ptp_date <= '2026-10-31' AND a.ptp_date >= a.activity_date GROUP BY k.collector_name ORDER BY kept_rate_pct DESC;`,
          `SELECT k.collector_name, COUNT(*) AS promises_due, SUM(CASE WHEN a.ptp_amount > 0 THEN 1 ELSE 0 END) AS promises_kept, ROUND(100.0 * SUM(CASE WHEN a.ptp_amount > 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS kept_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' AND a.ptp_date <= '2026-10-31' AND a.ptp_date >= a.activity_date GROUP BY k.collector_name ORDER BY kept_rate_pct DESC;`,
          `WITH due AS (SELECT a.collector_id, CASE WHEN ${KEPT} THEN 1 ELSE 0 END AS kept FROM collection_activities a WHERE a.result = 'PTP' AND a.ptp_date <= '2026-10-31' AND a.ptp_date >= a.activity_date) SELECT k.collector_name, COUNT(d.collector_id) AS promises_due, COALESCE(SUM(d.kept), 0) AS promises_kept, ROUND(100.0 * SUM(d.kept) / COUNT(d.collector_id), 1) AS kept_rate_pct FROM collectors k LEFT JOIN due d ON d.collector_id = k.collector_id GROUP BY k.collector_name ORDER BY kept_rate_pct DESC;`
        ],
        traps: [
          { re: /COUNT\s*\(\s*(p\.)?payment_id\s*\)/i, msg: 'A promise with two payments counts twice. Use <code>EXISTS</code>.' },
          { re: /^(?![\s\S]*'2026-10-31')/i, msg: `Some promises aren't due yet. Keep only <code>ptp_date &lt;= '2026-10-31'</code>.` },
          { re: /^(?![\s\S]*(ptp_date\s*>=?\s*(a\.)?activity_date|activity_date\s*<=?\s*(a\.)?ptp_date|ptp_date\s+BETWEEN\s+(a\.)?activity_date))/i, msg: 'Two promises are dated before their own activity. Drop them with <code>a.ptp_date &gt;= a.activity_date</code>.' },
          { re: /^(?![\s\S]*\bpayments\b)/i, msg: `A promised amount isn't money. The test has to look in <code>payments</code>.` },
          { re: /payment_date\s*>=?\s*(a\.)?activity_date(?![\s\S]*payment_date\s*<=?)/i, msg: `A payment weeks later doesn't count. The test needs an end too, at <code>ptp_date</code>.` },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['Put the flag from the last mission in a CTE, and keep <code>collector_id</code> in it.', 'Filter on <code>result</code> and on both date rules inside that CTE.', 'Join <code>collectors</code>, group by <code>collector_name</code>, and use <code>COUNT(*)</code> and <code>SUM(d.kept)</code>.', 'The rate is <code>ROUND(100.0 * SUM(d.kept) / COUNT(*), 1)</code>.'],
        win: 'Intan is at 78%, Ketut at 33%. From Monday they share a desk.',
        pattern: { sql: `WITH due AS (\n  SELECT a.collector_id,\n    CASE WHEN EXISTS (...) THEN 1 ELSE 0 END AS kept\n  FROM collection_activities a\n  WHERE a.result = 'PTP'\n    AND a.ptp_date <= '2026-10-31'\n)\nSELECT collector_id,\n  COUNT(*) AS promises_due,\n  SUM(kept) AS promises_kept\nFROM due\nGROUP BY collector_id;`, note: 'Kept rate: flag each promise already due, then add the flags' },
      },
      {
        id: '9.8',
        title: 'Broken promises nobody chased',
        from: 'Fitri, Desk Call lead',
        teach: `<p><code>date(ptp_date, '+7 day')</code> is a deadline one week after the promise. <code>NOT EXISTS</code> finds the promises with no activity up to then. A payment can also be too small, so add up what came in and compare it with <code>ptp_amount</code>.</p>`,
        other: 'SQL Server writes <code>DATEADD(day, 7, ptp_date)</code>. On PostgreSQL and Oracle a date column takes <code>ptp_date + 7</code>.',
        ex: [
          [`SELECT a.activity_id, a.ptp_date,`, `Show each promise and its promised date,`],
          [`  date(a.ptp_date, '+7 day') AS chase_by`, `plus the deadline to chase it,`],
          [`FROM collection_activities a`, `from the activities,`],
          [`WHERE a.result = 'PTP'`, `keeping only promises`],
          [`  AND a.loan_id = 118`, `on loan 118`],
          [`  AND NOT EXISTS (`, `where there is no`],
          [`    SELECT 1 FROM collection_activities f`, `other activity`],
          [`    WHERE f.loan_id = a.loan_id`, `on the same loan`],
          [`      AND f.activity_date > a.ptp_date`, `after the promised date`],
          [`      AND f.activity_date <= date(a.ptp_date, '+7 day')`, `and by the deadline,`],
          [`  );`, `which ends the test.`]
        ],
        task: 'Who lets promises go? Per <code>collector_name</code>, <code>result</code> PTP, <code>ptp_date</code> from <code>activity_date</code> to 2026-10-24: <code>promises_due</code>, <code>kept_in_full</code> (payments from <code>activity_date</code> to <code>ptp_date</code> reach <code>ptp_amount</code>), <code>broken</code> (no payment then), <code>not_chased</code> (broken, no activity on the loan within 7 days after <code>ptp_date</code>). Most <code>not_chased</code> first.',
        solution: `WITH promises AS (
  SELECT a.loan_id, a.collector_id, a.ptp_date, a.ptp_amount,
    (
      SELECT SUM(p.amount)
      FROM payments p
      WHERE p.loan_id = a.loan_id
        AND p.payment_date BETWEEN a.activity_date AND a.ptp_date
    ) AS paid
  FROM collection_activities a
  WHERE a.result = 'PTP'
    AND a.ptp_date >= a.activity_date
    AND a.ptp_date <= '2026-10-24'
)
SELECT k.collector_name,
  COUNT(*) AS promises_due,
  SUM(CASE WHEN pr.paid >= pr.ptp_amount THEN 1 ELSE 0 END) AS kept_in_full,
  SUM(CASE WHEN pr.paid IS NULL THEN 1 ELSE 0 END) AS broken,
  SUM(CASE WHEN pr.paid IS NULL AND NOT EXISTS (
    SELECT 1
    FROM collection_activities f
    WHERE f.loan_id = pr.loan_id
      AND f.activity_date > pr.ptp_date
      AND f.activity_date <= date(pr.ptp_date, '+7 day')
  ) THEN 1 ELSE 0 END) AS not_chased
FROM promises pr
JOIN collectors k
  ON k.collector_id = pr.collector_id
GROUP BY k.collector_name
ORDER BY not_chased DESC;`,
        ordered: 'not_chased',
        altSolutions: [
          `WITH promises AS (SELECT a.activity_id, a.loan_id, a.collector_id, a.ptp_date, a.ptp_amount, CASE WHEN EXISTS (SELECT 1 FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date) THEN 0 ELSE 1 END AS is_broken, (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date) AS paid FROM collection_activities a WHERE a.result = 'PTP' AND a.ptp_date BETWEEN a.activity_date AND '2026-10-24'), flagged AS (SELECT pr.*, CASE WHEN pr.is_broken = 1 AND NOT EXISTS (SELECT 1 FROM collection_activities f WHERE f.loan_id = pr.loan_id AND f.activity_date > pr.ptp_date AND f.activity_date <= date(pr.ptp_date, '+7 days')) THEN 1 ELSE 0 END AS unchased FROM promises pr) SELECT k.collector_name, COUNT(*) AS promises_due, SUM(CASE WHEN fl.paid >= fl.ptp_amount THEN 1 ELSE 0 END) AS kept_in_full, SUM(fl.is_broken) AS broken, SUM(fl.unchased) AS not_chased FROM flagged fl JOIN collectors k ON k.collector_id = fl.collector_id GROUP BY k.collector_name ORDER BY not_chased DESC;`
        ],
        wrong: [
          `WITH promises AS (SELECT a.loan_id, a.collector_id, a.ptp_date, a.ptp_amount, (SELECT SUM(p.amount) FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date) AS paid FROM collection_activities a WHERE a.result = 'PTP' AND a.ptp_date >= a.activity_date AND a.ptp_date <= '2026-10-31') SELECT k.collector_name, COUNT(*) AS promises_due, SUM(CASE WHEN pr.paid >= pr.ptp_amount THEN 1 ELSE 0 END) AS kept_in_full, SUM(CASE WHEN pr.paid IS NULL THEN 1 ELSE 0 END) AS broken, SUM(CASE WHEN pr.paid IS NULL AND NOT EXISTS (SELECT 1 FROM collection_activities f WHERE f.loan_id = pr.loan_id AND f.activity_date > pr.ptp_date AND f.activity_date <= date(pr.ptp_date, '+7 day')) THEN 1 ELSE 0 END) AS not_chased FROM promises pr JOIN collectors k ON k.collector_id = pr.collector_id GROUP BY k.collector_name ORDER BY not_chased DESC;`,
          `WITH promises AS (SELECT a.loan_id, a.collector_id, a.ptp_date, a.ptp_amount, (SELECT SUM(p.amount) FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date) AS paid FROM collection_activities a WHERE a.result = 'PTP' AND a.ptp_date >= a.activity_date AND a.ptp_date <= '2026-10-24') SELECT k.collector_name, COUNT(*) AS promises_due, SUM(CASE WHEN pr.paid IS NOT NULL THEN 1 ELSE 0 END) AS kept_in_full, SUM(CASE WHEN pr.paid IS NULL THEN 1 ELSE 0 END) AS broken, SUM(CASE WHEN pr.paid IS NULL AND NOT EXISTS (SELECT 1 FROM collection_activities f WHERE f.loan_id = pr.loan_id AND f.activity_date > pr.ptp_date AND f.activity_date <= date(pr.ptp_date, '+7 day')) THEN 1 ELSE 0 END) AS not_chased FROM promises pr JOIN collectors k ON k.collector_id = pr.collector_id GROUP BY k.collector_name ORDER BY not_chased DESC;`,
          `WITH promises AS (SELECT a.loan_id, a.collector_id, a.ptp_date, a.ptp_amount, (SELECT SUM(p.amount) FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date) AS paid FROM collection_activities a WHERE a.result = 'PTP' AND a.ptp_date >= a.activity_date AND a.ptp_date <= '2026-10-24') SELECT k.collector_name, COUNT(*) AS promises_due, SUM(CASE WHEN pr.paid >= pr.ptp_amount THEN 1 ELSE 0 END) AS kept_in_full, SUM(CASE WHEN pr.paid IS NULL THEN 1 ELSE 0 END) AS broken, SUM(CASE WHEN pr.paid IS NULL AND NOT EXISTS (SELECT 1 FROM collection_activities f WHERE f.loan_id = pr.loan_id AND f.activity_date > pr.ptp_date) THEN 1 ELSE 0 END) AS not_chased FROM promises pr JOIN collectors k ON k.collector_id = pr.collector_id GROUP BY k.collector_name ORDER BY not_chased DESC;`,
          `WITH promises AS (SELECT a.loan_id, a.collector_id, a.ptp_date, a.ptp_amount, (SELECT SUM(p.amount) FROM payments p WHERE p.loan_id = a.loan_id AND p.payment_date BETWEEN a.activity_date AND a.ptp_date) AS paid FROM collection_activities a WHERE a.result = 'PTP' AND a.ptp_date >= a.activity_date AND a.ptp_date <= '2026-10-24') SELECT k.collector_name, COUNT(*) AS promises_due, SUM(CASE WHEN pr.paid >= pr.ptp_amount THEN 1 ELSE 0 END) AS kept_in_full, SUM(CASE WHEN pr.paid IS NULL THEN 1 ELSE 0 END) AS broken, SUM(CASE WHEN NOT EXISTS (SELECT 1 FROM collection_activities f WHERE f.loan_id = pr.loan_id AND f.activity_date > pr.ptp_date AND f.activity_date <= date(pr.ptp_date, '+7 day')) THEN 1 ELSE 0 END) AS not_chased FROM promises pr JOIN collectors k ON k.collector_id = pr.collector_id GROUP BY k.collector_name ORDER BY not_chased DESC;`
        ],
        traps: [
          { re: /^(?![\s\S]*2026-10-24)/i, msg: 'Take promises due by 2026-10-24, so each one had its full 7 days.' },
          { re: /^(?![\s\S]*\+7\s*days?)/i, msg: `The follow-up has a deadline. Compare the activity date with <code>date(ptp_date, '+7 day')</code>.` },
          { re: /^(?![\s\S]*ptp_amount\s*(<=|<)|[\s\S]*(>=|>)\s*\w*\.?ptp_amount)/i, msg: '<code>kept_in_full</code> compares everything paid in that time with <code>ptp_amount</code>.' },
          { re: /JOIN\s+payments/i, msg: 'A promise with two payments counts twice. Add up the payments with a subquery per promise.' }
        ],
        hints: ['A CTE with one row per promise, and a subquery column <code>paid</code> with the payments from <code>activity_date</code> to <code>ptp_date</code>. No payment gives NULL.', '<code>kept_in_full</code> tests <code>paid &gt;= ptp_amount</code>, <code>broken</code> tests <code>paid IS NULL</code>.', `<code>not_chased</code> tests <code>paid IS NULL AND NOT EXISTS (...)</code>: an activity on that loan after <code>ptp_date</code>, up to <code>date(ptp_date, '+7 day')</code>.`],
        win: `102 broken promises nobody followed up. So that's our next week.`,
        pattern: { sql: `SUM(CASE WHEN paid IS NULL AND NOT EXISTS (\n  SELECT 1\n  FROM collection_activities f\n  WHERE f.loan_id = pr.loan_id\n    AND f.activity_date > pr.ptp_date\n    AND f.activity_date <= date(pr.ptp_date, '+7 day')\n) THEN 1 ELSE 0 END) AS not_chased`, note: 'Broken promises with no follow-up by a deadline' }
      },
      {
        id: '9.9',
        title: 'Contact rate by team',
        from: 'Yusuf, Field team lead',
        teach: '<p>[[Contact rate|contact rate]] is the share of attempts that reached somebody. The SQL is short, but people argue about the rule. This is ours:</p><ul><li>An attempt is a Call, WhatsApp or Visit. Letters and SMS only go one way.</li><li>Reached is Contacted, PTP, Paid or Refused.</li><li>No Answer, Not Home and Wrong Number reached nobody.</li></ul>',
        ex: [
          [`SELECT a.activity_type,`, `For each way of trying, show its name,`],
          [`  COUNT(*) AS attempts,`, `how many attempts were made`],
          [`  ROUND(100.0 * SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) / COUNT(*), 1) AS contact_rate_pct`, `and the percent of them that reached someone,`],
          [`FROM collection_activities a`, `from the activities,`],
          [`WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')`, `using two-way attempts only,`],
          [`GROUP BY a.activity_type`, `with one row per type`],
          [`ORDER BY contact_rate_pct DESC;`, `and the best rate first.`]
        ],
        task: `My people say they reach more customers than Desk Call. Check it. Per <code>team</code>: <code>attempts</code>, <code>reached</code> and <code>contact_rate_pct</code> (1 decimal), highest first. Attempts are Call, WhatsApp and Visit, even if the loan doesn't exist. Reached is <code>result</code> Contacted, PTP, Paid or Refused.`,
        solution: `SELECT k.team,
  COUNT(*) AS attempts,
  SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) AS reached,
  ROUND(100.0 * SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) / COUNT(*), 1) AS contact_rate_pct
FROM collection_activities a
JOIN collectors k
  ON k.collector_id = a.collector_id
WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')
GROUP BY k.team
ORDER BY contact_rate_pct DESC;`,
        ordered: 'contact_rate_pct',
        altSolutions: [
          `WITH attempts AS (SELECT k.team, CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END AS was_reached FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.activity_type <> 'SP Letter' AND a.activity_type <> 'Auto SMS') SELECT team, COUNT(*) AS attempts, SUM(was_reached) AS reached, ROUND(100.0 * SUM(was_reached) / COUNT(*), 1) AS contact_rate_pct FROM attempts GROUP BY team ORDER BY contact_rate_pct DESC;`,
          `SELECT k.team, COUNT(*) AS attempts, SUM(CASE WHEN a.result NOT IN ('No Answer', 'Not Home', 'Wrong Number') THEN 1 ELSE 0 END) AS reached, ROUND(SUM(CASE WHEN a.result NOT IN ('No Answer', 'Not Home', 'Wrong Number') THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) AS contact_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit') GROUP BY k.team ORDER BY 4 DESC;`
        ],
        wrong: [
          `SELECT k.team, COUNT(*) AS attempts, SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) AS reached, ROUND(100.0 * SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) / COUNT(*), 1) AS contact_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id GROUP BY k.team ORDER BY contact_rate_pct DESC;`,
          `SELECT k.team, COUNT(*) AS attempts, SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid') THEN 1 ELSE 0 END) AS reached, ROUND(100.0 * SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid') THEN 1 ELSE 0 END) / COUNT(*), 1) AS contact_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit') GROUP BY k.team ORDER BY contact_rate_pct DESC;`,
          `SELECT k.team, COUNT(*) AS attempts, SUM(CASE WHEN a.result = 'Contacted' THEN 1 ELSE 0 END) AS reached, ROUND(100.0 * SUM(CASE WHEN a.result = 'Contacted' THEN 1 ELSE 0 END) / COUNT(*), 1) AS contact_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit') GROUP BY k.team ORDER BY contact_rate_pct DESC;`,
          `SELECT k.team, COUNT(*) AS attempts, SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) AS reached, ROUND(100.0 * SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) / COUNT(*), 1) AS contact_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit') AND a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') GROUP BY k.team ORDER BY contact_rate_pct DESC;`,
          `SELECT k.team, COUNT(a.activity_id) AS attempts, SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) AS reached, ROUND(100.0 * SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) / COUNT(a.activity_id), 1) AS contact_rate_pct FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id AND a.activity_type IN ('Call', 'WhatsApp', 'Visit') GROUP BY k.team ORDER BY contact_rate_pct DESC;`,
          `SELECT k.team, COUNT(*) AS attempts, SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) AS reached, ROUND(100.0 * SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END) / COUNT(*), 1) AS contact_rate_pct FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id JOIN loans l ON l.loan_id = a.loan_id WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit') GROUP BY k.team ORDER BY contact_rate_pct DESC;`
        ],
        traps: [
          { re: /^(?![\s\S]*activity_type)/i, msg: 'Your count has letters and SMS in it. Filter on <code>activity_type</code>.' },
          { re: /JOIN\s+loans\b/i, msg: `Three activities have a loan that doesn't exist, and this loses them. You only need <code>collectors</code>.` },
          { re: /WHERE[\s\S]*\bresult\s+IN\b[\s\S]*GROUP\s+BY/i, msg: 'This removes the failed attempts, and every rate is 100%. Keep <code>result</code> inside the <code>CASE</code>.' },
          { re: /'Delivered'|'Sent'/i, msg: 'Delivered and Sent belong to letters and SMS. They stay out.' },
          { re: /^(?![\s\S]*'Refused')(?![\s\S]*NOT\s+IN)/i, msg: 'Somebody who refuses was still reached. Add Refused to Contacted, PTP and Paid.' },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['The team is in <code>collectors</code>, so join it to <code>collection_activities</code>.', 'Filter <code>activity_type</code> in <code>WHERE</code>. Test <code>result</code> inside a <code>CASE</code>, because failed attempts must stay in the count.', `<code>reached</code> is <code>SUM(CASE WHEN a.result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END)</code>. Divide it by <code>COUNT(*)</code>, times <code>100.0</code>.`],
        win: 'Told you. Field 71%, Desk Call 54%. Can you send this to Fitri too?',
        pattern: { sql: `SUM(CASE WHEN result IN ('Contacted', 'PTP', 'Paid', 'Refused') THEN 1 ELSE 0 END)\n  * 100.0 / COUNT(*)`, note: 'Contact rate: test results inside CASE, and attempt types in WHERE' }
      },
      {
        id: '9.10',
        title: 'Stale cases',
        from: 'Budi, Field Collection lead',
        teach: `<p>Number each loan's attempts with <code>ROW_NUMBER</code>, newest first, and take <code>rn = 1</code>. A loan nobody tried has no such row. So <code>LEFT JOIN</code>, with <code>rn = 1</code> in the <code>ON</code>. <code>julianday</code> turns dates into numbers you can subtract.</p>`,
        other: '<code>julianday</code> is SQLite. SQL Server has <code>DATEDIFF(day, start_date, end_date)</code>, PostgreSQL and Oracle subtract two dates directly.',
        ex: [
          [`WITH ranked AS (`, `First make a step called ranked`],
          [`  SELECT p.loan_id, p.payment_date,`, `with each payment's loan and date,`],
          [`    ROW_NUMBER() OVER (PARTITION BY p.loan_id ORDER BY p.payment_date DESC, p.payment_id DESC) AS rn`, `numbered inside each loan with the latest as 1,`],
          [`  FROM payments p`, `from the payments,`],
          [`)`, `and then`],
          [`SELECT l.loan_id, rk.payment_date AS last_payment,`, `show each loan and its last payment,`],
          [`  julianday('2026-10-31') - julianday(rk.payment_date) AS days_since`, `with the days from then to 2026-10-31,`],
          [`FROM loans l`, `from the loans table,`],
          [`LEFT JOIN ranked rk ON rk.loan_id = l.loan_id AND rk.rn = 1`, `keeping loans with no payment,`],
          [`WHERE l.collectibility = 4`, `for Kol 4 loans,`],
          [`ORDER BY l.loan_id`, `in loan ID order,`],
          [`LIMIT 5;`, `and stop after 5 rows.`]
        ],
        task: 'Which late loans has nobody touched? <code>dpd</code> above 0, not written off, last Call, WhatsApp or Visit more than 30 days before 2026-10-31, or none at all. Find it with <code>ROW_NUMBER</code>. <code>loan_id</code>, <code>dpd</code>, <code>outstanding</code>, <code>last_contact</code>, <code>days_since</code>, largest balance first.',
        solution: `WITH ranked AS (
  SELECT a.loan_id, a.activity_date,
    ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn
  FROM collection_activities a
  WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')
)
SELECT l.loan_id, l.dpd, l.outstanding,
  rk.activity_date AS last_contact,
  julianday('2026-10-31') - julianday(rk.activity_date) AS days_since
FROM loans l
LEFT JOIN ranked rk
  ON rk.loan_id = l.loan_id
  AND rk.rn = 1
WHERE l.dpd > 0
  AND l.status <> 'Written Off'
  AND (
    rk.activity_date IS NULL
    OR julianday('2026-10-31') - julianday(rk.activity_date) > 30
  )
ORDER BY l.outstanding DESC;`,
        ordered: 'outstanding',
        altSolutions: [
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC) AS rn FROM collection_activities a WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')), latest AS (SELECT loan_id, activity_date FROM ranked WHERE rn = 1) SELECT l.loan_id, l.dpd, l.outstanding, la.activity_date AS last_contact, julianday('2026-10-31') - julianday(la.activity_date) AS days_since FROM loans l LEFT JOIN latest la ON la.loan_id = l.loan_id WHERE l.dpd > 0 AND l.status <> 'Written Off' AND (la.activity_date IS NULL OR la.activity_date < date('2026-10-31', '-30 day')) ORDER BY l.outstanding DESC;`
        ],
        requires: [{ re: /\bROW_NUMBER\b/i, msg: 'The result is right. Now find the last attempt with <code>ROW_NUMBER</code>, as Budi asked.' }],
        wrong: [
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, ROW_NUMBER() OVER (ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn FROM collection_activities a WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')) SELECT l.loan_id, l.dpd, l.outstanding, rk.activity_date AS last_contact, julianday('2026-10-31') - julianday(rk.activity_date) AS days_since FROM loans l LEFT JOIN ranked rk ON rk.loan_id = l.loan_id AND rk.rn = 1 WHERE l.dpd > 0 AND l.status <> 'Written Off' AND (rk.activity_date IS NULL OR julianday('2026-10-31') - julianday(rk.activity_date) > 30) ORDER BY l.outstanding DESC;`,
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn FROM collection_activities a WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')) SELECT l.loan_id, l.dpd, l.outstanding, rk.activity_date AS last_contact, julianday('2026-10-31') - julianday(rk.activity_date) AS days_since FROM loans l JOIN ranked rk ON rk.loan_id = l.loan_id AND rk.rn = 1 WHERE l.dpd > 0 AND l.status <> 'Written Off' AND julianday('2026-10-31') - julianday(rk.activity_date) > 30 ORDER BY l.outstanding DESC;`,
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date, a.activity_id) AS rn FROM collection_activities a WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')) SELECT l.loan_id, l.dpd, l.outstanding, rk.activity_date AS last_contact, julianday('2026-10-31') - julianday(rk.activity_date) AS days_since FROM loans l LEFT JOIN ranked rk ON rk.loan_id = l.loan_id AND rk.rn = 1 WHERE l.dpd > 0 AND l.status <> 'Written Off' AND (rk.activity_date IS NULL OR julianday('2026-10-31') - julianday(rk.activity_date) > 30) ORDER BY l.outstanding DESC;`,
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn FROM collection_activities a) SELECT l.loan_id, l.dpd, l.outstanding, rk.activity_date AS last_contact, julianday('2026-10-31') - julianday(rk.activity_date) AS days_since FROM loans l LEFT JOIN ranked rk ON rk.loan_id = l.loan_id AND rk.rn = 1 WHERE l.dpd > 0 AND l.status <> 'Written Off' AND (rk.activity_date IS NULL OR julianday('2026-10-31') - julianday(rk.activity_date) > 30) ORDER BY l.outstanding DESC;`
        ],
        traps: [
          { re: /ROW_NUMBER\s*\(\s*\)\s*OVER\s*\(\s*ORDER/i, msg: 'Now only one loan in the whole table gets number 1. Add <code>PARTITION BY a.loan_id</code>.' },
          { re: /\bFROM\s+loans\s+l\s+JOIN\s+ranked|\bJOIN\s+ranked(?![\s\S]*LEFT)/i, msg: 'This drops the loans nobody tried, and Budi wants those most. Use a <code>LEFT JOIN</code>.' },
          { re: /^(?![\s\S]*activity_type)/i, msg: `SMS and letters don't count here. Filter on Call, WhatsApp and Visit.` },
          { re: /WHERE[\s\S]*\brn\s*=\s*1/i, msg: 'In <code>WHERE</code> this drops the loans nobody tried. Move <code>rn = 1</code> into the <code>ON</code>.' }
        ],
        hints: [`A CTE that numbers each loan's attempts, newest first, with <code>PARTITION BY a.loan_id</code>.`, 'Start from <code>loans</code> and <code>LEFT JOIN</code> the CTE with <code>rn = 1</code> in the <code>ON</code>.', `<code>days_since</code> is <code>julianday('2026-10-31') - julianday(rk.activity_date)</code>. In <code>WHERE</code>, put <code>rk.activity_date IS NULL OR</code> that difference above 30 in brackets.`],
        win: 'More than I thought. Send me the 19 nobody ever tried first.',
        pattern: { sql: `WITH ranked AS (\n  SELECT id, event_date,\n    ROW_NUMBER() OVER (PARTITION BY id ORDER BY event_date DESC) AS rn\n  FROM table_name\n)\nSELECT p.id, r.event_date,\n  julianday('2026-10-31') - julianday(r.event_date) AS days_since\nFROM parent_table p\nLEFT JOIN ranked r\n  ON r.id = p.id\n  AND r.rn = 1;`, note: 'Latest row per group, and how long ago it was' }
      },
      {
        id: '9.11',
        title: 'Vintage analysis',
        from: 'Rudi, Credit Risk',
        teach: '<p>A [[vintage]] is all loans [[disbursed]] in the same period. "Ever past 90" is a question about one loan, so take <code>MAX(dpd)</code> per loan in a CTE first. Keep the written-off loans here. Without them the old years look better than they were.</p>',
        other: 'For the year, SQL Server has <code>YEAR(disbursed_date)</code>, PostgreSQL and Oracle <code>EXTRACT(YEAR FROM disbursed_date)</code>.',
        ex: [
          [`WITH worst AS (`, `First make a step called worst`],
          [`  SELECT s.loan_id, MAX(s.dpd) AS worst_dpd`, `with each loan's highest DPD`],
          [`  FROM loan_snapshots s`, `across its snapshots,`],
          [`  GROUP BY s.loan_id`, `one row per loan,`],
          [`)`, `and then,`],
          [`SELECT l.product,`, `for each product, show its name,`],
          [`  COUNT(*) AS loans,`, `how many loans it has`],
          [`  SUM(CASE WHEN w.worst_dpd > 30 THEN 1 ELSE 0 END) AS ever_30`, `and how many were ever more than 30 days late,`],
          [`FROM loans l`, `from the loans table`],
          [`JOIN worst w ON w.loan_id = l.loan_id`, `joined to that step,`],
          [`GROUP BY l.product;`, `with one row per product.`]
        ],
        task: `I think the newer loans are worse. All loans, written-off ones too, per <code>disbursed_year</code> (from <code>disbursed_date</code>), oldest first: <code>loans</code>, <code>ever_90</code> (<code>dpd</code> above 90 in any snapshot) and <code>ever_90_pct</code>, their share of that year's loans, 1 decimal.`,
        solution: `WITH worst AS (
  SELECT s.loan_id, MAX(s.dpd) AS worst_dpd
  FROM loan_snapshots s
  GROUP BY s.loan_id
)
SELECT strftime('%Y', l.disbursed_date) AS disbursed_year,
  COUNT(*) AS loans,
  SUM(CASE WHEN w.worst_dpd > 90 THEN 1 ELSE 0 END) AS ever_90,
  ROUND(100.0 * SUM(CASE WHEN w.worst_dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS ever_90_pct
FROM loans l
JOIN worst w
  ON w.loan_id = l.loan_id
GROUP BY disbursed_year
ORDER BY disbursed_year;`,
        ordered: 'disbursed_year',
        altSolutions: [
          `SELECT substr(l.disbursed_date, 1, 4) AS disbursed_year, COUNT(*) AS loans, SUM(CASE WHEN EXISTS (SELECT 1 FROM loan_snapshots s WHERE s.loan_id = l.loan_id AND s.dpd > 90) THEN 1 ELSE 0 END) AS ever_90, ROUND(100.0 * SUM(CASE WHEN EXISTS (SELECT 1 FROM loan_snapshots s WHERE s.loan_id = l.loan_id AND s.dpd > 90) THEN 1 ELSE 0 END) / COUNT(*), 1) AS ever_90_pct FROM loans l GROUP BY disbursed_year ORDER BY disbursed_year;`,
          `SELECT strftime('%Y', l.disbursed_date) AS disbursed_year, COUNT(DISTINCT l.loan_id) AS loans, COUNT(DISTINCT CASE WHEN s.dpd > 90 THEN l.loan_id END) AS ever_90, ROUND(100.0 * COUNT(DISTINCT CASE WHEN s.dpd > 90 THEN l.loan_id END) / COUNT(DISTINCT l.loan_id), 1) AS ever_90_pct FROM loans l LEFT JOIN loan_snapshots s ON s.loan_id = l.loan_id GROUP BY disbursed_year ORDER BY 1;`
        ],
        requires: [ON_THE_LIMIT([90])],
        wrong: [
          `SELECT strftime('%Y', l.disbursed_date) AS disbursed_year, COUNT(*) AS loans, SUM(CASE WHEN s.dpd > 90 THEN 1 ELSE 0 END) AS ever_90, ROUND(100.0 * SUM(CASE WHEN s.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS ever_90_pct FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id GROUP BY disbursed_year ORDER BY disbursed_year;`,
          `SELECT strftime('%Y', l.disbursed_date) AS disbursed_year, COUNT(*) AS loans, SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) AS ever_90, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS ever_90_pct FROM loans l GROUP BY disbursed_year ORDER BY disbursed_year;`,
          `WITH worst AS (SELECT s.loan_id, MAX(s.dpd) AS worst_dpd FROM loan_snapshots s GROUP BY s.loan_id) SELECT strftime('%Y', l.disbursed_date) AS disbursed_year, COUNT(*) AS loans, SUM(CASE WHEN w.worst_dpd > 90 THEN 1 ELSE 0 END) AS ever_90, ROUND(100.0 * SUM(CASE WHEN w.worst_dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS ever_90_pct FROM loans l JOIN worst w ON w.loan_id = l.loan_id WHERE l.status <> 'Written Off' GROUP BY disbursed_year ORDER BY disbursed_year;`,
          `WITH worst AS (SELECT s.loan_id, MAX(s.dpd) AS worst_dpd FROM loan_snapshots s GROUP BY s.loan_id) SELECT strftime('%Y', l.disbursed_date) AS disbursed_year, COUNT(*) AS loans, SUM(CASE WHEN w.worst_dpd > 90 THEN 1 ELSE 0 END) AS ever_90, ROUND(100.0 * SUM(CASE WHEN w.worst_dpd > 90 THEN 1 ELSE 0 END) / (SELECT COUNT(*) FROM loans), 1) AS ever_90_pct FROM loans l JOIN worst w ON w.loan_id = l.loan_id GROUP BY disbursed_year ORDER BY disbursed_year;`,
          `WITH worst AS (SELECT s.loan_id, MAX(s.dpd) AS worst_dpd FROM loan_snapshots s GROUP BY s.loan_id) SELECT strftime('%Y', l.disbursed_date) AS disbursed_year, COUNT(*) AS loans, SUM(CASE WHEN w.worst_dpd >= 90 THEN 1 ELSE 0 END) AS ever_90, ROUND(100.0 * SUM(CASE WHEN w.worst_dpd >= 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS ever_90_pct FROM loans l JOIN worst w ON w.loan_id = l.loan_id GROUP BY disbursed_year ORDER BY disbursed_year;`
        ],
        traps: [
          { re: /JOIN\s+loan_snapshots/i, msg: 'This counts every loan about 10 times. Bring the snapshots down to one row per loan first.' },
          { re: /^(?![\s\S]*loan_snapshots)/i, msg: '<code>loans.dpd</code> is only today. "Ever" is in <code>loan_snapshots</code>.' },
          { re: /Written Off/i, msg: 'Keep the written-off loans in this one. Rudi asked for all loans.' },
          { re: /\(\s*SELECT\s+COUNT\s*\(\s*\*\s*\)\s+FROM\s+loans\s*\)/i, msg: `The percent is of each year's own loans. Divide by <code>COUNT(*)</code> of the group.` },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['A CTE from <code>loan_snapshots</code> with <code>loan_id</code> and <code>MAX(dpd) AS worst_dpd</code>, grouped by <code>loan_id</code>.', `Join it to <code>loans</code>, group by <code>strftime('%Y', l.disbursed_date)</code>, and count with <code>SUM(CASE WHEN w.worst_dpd &gt; 90 THEN 1 ELSE 0 END)</code>.`],
        win: '2025 is the youngest and already the worst, 25.8%. Who approved those?',
        pattern: { sql: `WITH worst AS (\n  SELECT loan_id, MAX(dpd) AS worst_dpd\n  FROM loan_snapshots\n  GROUP BY loan_id\n)\nSELECT strftime('%Y', l.disbursed_date) AS disbursed_year,\n  COUNT(*) AS loans,\n  SUM(CASE WHEN w.worst_dpd > 90 THEN 1 ELSE 0 END) AS ever_90\nFROM loans l\nJOIN worst w ON w.loan_id = l.loan_id\nGROUP BY disbursed_year;`, note: 'Vintage: one row per loan first, then group by year' }
      },
      {
        id: '9.12',
        title: 'Recovery rate by product',
        from: 'Ayu, Recovery team lead',
        teach: '<p>After a [[write-off]] we still collect, and that cash is called [[Recovery|recovery]]. <code>outstanding</code> stays frozen after the write-off, so divide by that. Add up the payments per loan first, or a loan with two payments counts its balance twice ([[fan-out]]).</p>',
        ex: [
          [`WITH recovered AS (`, `First make a step called recovered`],
          [`  SELECT p.loan_id, SUM(p.amount) AS cash_after`, `with each loan's total cash`],
          [`  FROM payments p`, `from the payments`],
          [`  JOIN loans l ON l.loan_id = p.loan_id`, `joined to their loan,`],
          [`  WHERE p.payment_date > l.write_off_date`, `counting only money after the write-off,`],
          [`  GROUP BY p.loan_id`, `one row per loan,`],
          [`)`, `and then,`],
          [`SELECT substr(l.write_off_date, 1, 7) AS write_off_month,`, `for each write-off month, show the month,`],
          [`  SUM(l.outstanding) AS balance_written_off,`, `the balance written off`],
          [`  COALESCE(SUM(rec.cash_after), 0) AS recovered`, `and the cash recovered, or 0 if none,`],
          [`FROM loans l`, `from the loans table,`],
          [`LEFT JOIN recovered rec ON rec.loan_id = l.loan_id`, `keeping loans with no recovery,`],
          [`WHERE l.status = 'Written Off'`, `for written-off loans`],
          [`  AND l.write_off_date IS NOT NULL`, `that have a date,`],
          [`GROUP BY write_off_month`, `with one row per month,`],
          [`ORDER BY write_off_month;`, `oldest first.`]
        ],
        task: 'What did my team get back on written-off loans? Per <code>product</code>, only loans that have a <code>write_off_date</code>: <code>loans_written_off</code>, <code>balance_written_off</code>, <code>recovered</code> (payments after the write-off date, 0 if none), <code>recovery_pct</code> (<code>recovered</code> as a percent of the balance, 2 decimals), highest first.',
        solution: `WITH recovered AS (
  SELECT p.loan_id, SUM(p.amount) AS cash_after
  FROM payments p
  JOIN loans l
    ON l.loan_id = p.loan_id
  WHERE p.payment_date > l.write_off_date
  GROUP BY p.loan_id
)
SELECT l.product,
  COUNT(l.loan_id) AS loans_written_off,
  SUM(l.outstanding) AS balance_written_off,
  COALESCE(SUM(rec.cash_after), 0) AS recovered,
  ROUND(100.0 * COALESCE(SUM(rec.cash_after), 0) / SUM(l.outstanding), 2) AS recovery_pct
FROM loans l
LEFT JOIN recovered rec
  ON rec.loan_id = l.loan_id
WHERE l.status = 'Written Off'
  AND l.write_off_date IS NOT NULL
GROUP BY l.product
ORDER BY recovery_pct DESC;`,
        ordered: 'recovery_pct',
        altSolutions: [
          `WITH per_loan AS (SELECT l.product, l.outstanding, (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.loan_id = l.loan_id AND p.payment_date > l.write_off_date) AS cash_after FROM loans l WHERE l.status = 'Written Off' AND l.write_off_date IS NOT NULL) SELECT product, COUNT(*) AS loans_written_off, SUM(outstanding) AS balance_written_off, SUM(cash_after) AS recovered, ROUND(100.0 * SUM(cash_after) / SUM(outstanding), 2) AS recovery_pct FROM per_loan GROUP BY product ORDER BY recovery_pct DESC;`,
          `WITH written_off AS (SELECT l.loan_id, l.product, l.outstanding, l.write_off_date FROM loans l WHERE l.write_off_date IS NOT NULL), recovered AS (SELECT w.loan_id, SUM(p.amount) AS cash_after FROM written_off w JOIN payments p ON p.loan_id = w.loan_id AND p.payment_date > w.write_off_date GROUP BY w.loan_id) SELECT w.product, COUNT(*) AS loans_written_off, SUM(w.outstanding) AS balance_written_off, COALESCE(SUM(r.cash_after), 0) AS recovered, ROUND(COALESCE(SUM(r.cash_after), 0) * 100.0 / SUM(w.outstanding), 2) AS recovery_pct FROM written_off w LEFT JOIN recovered r ON r.loan_id = w.loan_id GROUP BY w.product ORDER BY 5 DESC;`
        ],
        precision: 4,
        requires: [NO_SUM_DISTINCT],
        wrong: [
          `WITH recovered AS (SELECT p.loan_id, SUM(p.amount) AS cash_after FROM payments p JOIN loans l ON l.loan_id = p.loan_id WHERE p.payment_date > l.write_off_date GROUP BY p.loan_id) SELECT l.product, COUNT(*) AS loans_written_off, SUM(l.outstanding) AS balance_written_off, SUM(r.cash_after) AS recovered, ROUND(100.0 * SUM(r.cash_after) / SUM(l.outstanding), 2) AS recovery_pct FROM loans l JOIN recovered r ON r.loan_id = l.loan_id WHERE l.status = 'Written Off' AND l.write_off_date IS NOT NULL GROUP BY l.product ORDER BY recovery_pct DESC;`,
          `SELECT l.product, COUNT(*) AS loans_written_off, SUM(l.outstanding) AS balance_written_off, COALESCE(SUM(p.amount), 0) AS recovered, ROUND(100.0 * COALESCE(SUM(p.amount), 0) / SUM(l.outstanding), 2) AS recovery_pct FROM loans l LEFT JOIN payments p ON p.loan_id = l.loan_id AND p.payment_date > l.write_off_date WHERE l.status = 'Written Off' AND l.write_off_date IS NOT NULL GROUP BY l.product ORDER BY recovery_pct DESC;`,
          `WITH recovered AS (SELECT p.loan_id, SUM(p.amount) AS cash_after FROM payments p GROUP BY p.loan_id) SELECT l.product, COUNT(*) AS loans_written_off, SUM(l.outstanding) AS balance_written_off, COALESCE(SUM(r.cash_after), 0) AS recovered, ROUND(100.0 * COALESCE(SUM(r.cash_after), 0) / SUM(l.outstanding), 2) AS recovery_pct FROM loans l LEFT JOIN recovered r ON r.loan_id = l.loan_id WHERE l.status = 'Written Off' AND l.write_off_date IS NOT NULL GROUP BY l.product ORDER BY recovery_pct DESC;`,
          `WITH recovered AS (SELECT p.loan_id, SUM(p.amount) AS cash_after FROM payments p JOIN loans l ON l.loan_id = p.loan_id WHERE p.payment_date > l.write_off_date GROUP BY p.loan_id) SELECT l.product, COUNT(*) AS loans_written_off, SUM(l.outstanding) AS balance_written_off, COALESCE(SUM(r.cash_after), 0) AS recovered, ROUND(100.0 * COALESCE(SUM(r.cash_after), 0) / SUM(l.outstanding), 2) AS recovery_pct FROM loans l LEFT JOIN recovered r ON r.loan_id = l.loan_id WHERE l.status = 'Written Off' GROUP BY l.product ORDER BY recovery_pct DESC;`,
          `WITH recovered AS (SELECT p.loan_id, SUM(p.amount) AS cash_after FROM payments p JOIN loans l ON l.loan_id = p.loan_id WHERE p.payment_date > l.write_off_date GROUP BY p.loan_id) SELECT l.product, COUNT(*) AS loans_written_off, SUM(l.outstanding) AS balance_written_off, SUM(r.cash_after) AS recovered, ROUND(100.0 * SUM(r.cash_after) / SUM(l.outstanding), 2) AS recovery_pct FROM loans l LEFT JOIN recovered r ON r.loan_id = l.loan_id WHERE l.status = 'Written Off' AND l.write_off_date IS NOT NULL GROUP BY l.product ORDER BY recovery_pct DESC;`,
          `SELECT l.product, COUNT(DISTINCT l.loan_id) AS loans_written_off, SUM(DISTINCT l.outstanding) AS balance_written_off, COALESCE(SUM(p.amount), 0) AS recovered, ROUND(100.0 * COALESCE(SUM(p.amount), 0) / SUM(DISTINCT l.outstanding), 2) AS recovery_pct FROM loans l LEFT JOIN payments p ON p.loan_id = l.loan_id AND p.payment_date > l.write_off_date WHERE l.status = 'Written Off' AND l.write_off_date IS NOT NULL GROUP BY l.product ORDER BY recovery_pct DESC;`,
          `WITH recovered AS (SELECT p.loan_id, SUM(p.amount) AS cash_after FROM payments p JOIN loans l ON l.loan_id = p.loan_id WHERE p.payment_date > l.write_off_date GROUP BY p.loan_id) SELECT l.product, COUNT(*) AS loans_written_off, SUM(l.outstanding) AS balance_written_off, COALESCE(SUM(r.cash_after), 0) AS recovered, 100.0 * COALESCE(SUM(r.cash_after), 0) / SUM(l.outstanding) AS recovery_pct FROM loans l LEFT JOIN recovered r ON r.loan_id = l.loan_id WHERE l.status = 'Written Off' AND l.write_off_date IS NOT NULL GROUP BY l.product ORDER BY recovery_pct DESC;`
        ],
        traps: [
          { re: /^(?![\s\S]*LEFT\s+JOIN)(?![\s\S]*\(\s*SELECT\s+COALESCE)/i, msg: 'This drops loans that paid nothing, and KPR disappears. Use a <code>LEFT JOIN</code>.' },
          { re: /LEFT\s+JOIN\s+payments/i, msg: 'A loan with two payments counts its balance twice. Add up the payments per loan in a CTE first.' },
          { re: /^(?![\s\S]*(write_off_date\s*<|>\s*(l\.|w\.)?write_off_date))/i, msg: 'Payments before the write-off are normal collection. Take only <code>payment_date &gt; write_off_date</code>.' },
          { re: /^(?![\s\S]*COALESCE)/i, msg: 'A product with no payments shows NULL here, and Ayu wants 0. Use <code>COALESCE(..., 0)</code>.' },
          { re: /^(?![\s\S]*write_off_date\s+IS\s+NOT\s+NULL)/i, msg: 'Two written-off loans have no <code>write_off_date</code>. Leave them out with <code>write_off_date IS NOT NULL</code>.' },
          WHOLE_NUMBER_TRAP
        ],
        hints: ['In a CTE, join <code>payments</code> to <code>loans</code>, keep <code>p.payment_date &gt; l.write_off_date</code>, group by <code>p.loan_id</code>.', 'Start from <code>loans</code> and <code>LEFT JOIN</code> that CTE. Filter on <code>status</code> and <code>write_off_date IS NOT NULL</code>, group by <code>product</code>.', '<code>recovered</code> is <code>COALESCE(SUM(rec.cash_after), 0)</code>.'],
        win: 'Over a billion written off on home loans, and zero came back. Ouch.',
        pattern: { sql: `WITH recovered AS (\n  SELECT p.loan_id, SUM(p.amount) AS cash_after\n  FROM payments p\n  JOIN loans l ON l.loan_id = p.loan_id\n  WHERE p.payment_date > l.write_off_date\n  GROUP BY p.loan_id\n)\nSELECT ...,\n  COALESCE(SUM(rec.cash_after), 0) AS recovered\nFROM loans l\nLEFT JOIN recovered rec ON rec.loan_id = l.loan_id`, note: 'Recovery: total cash per loan first, then LEFT JOIN to keep the zeros' }
      },
      {
        id: '9.13',
        title: 'Collector scorecard',
        from: 'Citra, Head of Collection',
        teach: `<p>For a [[scorecard]], don't join assignments and activities directly, that multiplies the rows. Give each measure its own CTE, one row per collector. Start from all collectors, <code>LEFT JOIN</code> each CTE, turn NULL into 0 with <code>COALESCE</code>, and rank at the end.</p><ul><li><code>kept_promises</code>: as in 9.7. <code>ptp_date</code> from <code>activity_date</code> to 2026-10-31, any payment on the loan from <code>activity_date</code> to <code>ptp_date</code></li><li><code>cash_credited</code>: payments with <code>channel</code> Collector, on loans they had that day, first and last day included</li></ul>`,
        other: 'Oracle and PostgreSQL put NULL first in a <code>DESC</code> sort. Without <code>COALESCE</code>, somebody with nothing would rank first.',
        ex: [
          [`WITH book AS (`, `First make a step called book`],
          [`  SELECT l.branch_id, COUNT(l.loan_id) AS loans`, `with the number of loans per branch`],
          [`  FROM loans l`, `from the loans table,`],
          [`  WHERE l.status <> 'Written Off'`, `leaving out write-offs,`],
          [`  GROUP BY l.branch_id`, `one row per branch,`],
          [`),`, `and next`],
          [`staff AS (`, `make a step called staff`],
          [`  SELECT k.branch_id, COUNT(k.collector_id) AS people`, `with the number of people per branch`],
          [`  FROM collectors k`, `from the collectors table,`],
          [`  GROUP BY k.branch_id`, `one row per branch,`],
          [`)`, `and then`],
          [`SELECT b.branch_name,`, `show each branch's name,`],
          [`  COALESCE(bk.loans, 0) AS loans,`, `its loans or a zero,`],
          [`  COALESCE(st.people, 0) AS people,`, `its people or a zero,`],
          [`  RANK() OVER (ORDER BY COALESCE(bk.loans, 0) DESC) AS loan_rank`, `and its rank by loans, with ties sharing a rank,`],
          [`FROM branches b`, `starting from every branch,`],
          [`LEFT JOIN book bk ON bk.branch_id = b.branch_id`, `adding the first step`],
          [`LEFT JOIN staff st ON st.branch_id = b.branch_id`, `and the second step,`],
          [`ORDER BY loan_rank;`, `with the top rank first.`]
        ],
        task: 'Field against Agency. One row per collector, 0 if nothing: <code>team</code>, <code>collector_name</code>, <code>active_cases</code> (no <code>unassigned_date</code>), <code>attempts</code> (Call, WhatsApp, Visit), <code>kept_promises</code>, <code>cash_credited</code>, <code>kept_rank</code> (<code>RANK</code> within the team, most promises kept first). Sort by <code>team</code>, then <code>kept_rank</code>.',
        solution: `WITH cases AS (
  SELECT g.collector_id, COUNT(g.assignment_id) AS active_cases
  FROM loan_assignments g
  WHERE g.unassigned_date IS NULL
  GROUP BY g.collector_id
),
work AS (
  SELECT a.collector_id, COUNT(a.activity_id) AS attempts
  FROM collection_activities a
  WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')
  GROUP BY a.collector_id
),
kept AS (
  SELECT a.collector_id, COUNT(a.activity_id) AS kept_promises
  FROM collection_activities a
  WHERE a.result = 'PTP'
    AND a.ptp_date <= '2026-10-31'
    AND a.ptp_date >= a.activity_date
    AND EXISTS (
      SELECT 1
      FROM payments p
      WHERE p.loan_id = a.loan_id
        AND p.payment_date BETWEEN a.activity_date AND a.ptp_date
    )
  GROUP BY a.collector_id
),
credited AS (
  SELECT g.collector_id, SUM(p.amount) AS cash_credited
  FROM payments p
  JOIN loan_assignments g
    ON g.loan_id = p.loan_id
    AND g.assigned_date <= p.payment_date
    AND (g.unassigned_date IS NULL OR g.unassigned_date >= p.payment_date)
  WHERE p.channel = 'Collector'
  GROUP BY g.collector_id
)
SELECT k.team,
  k.collector_name,
  COALESCE(ca.active_cases, 0) AS active_cases,
  COALESCE(wk.attempts, 0) AS attempts,
  COALESCE(kp.kept_promises, 0) AS kept_promises,
  COALESCE(cr.cash_credited, 0) AS cash_credited,
  RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank
FROM collectors k
LEFT JOIN cases ca
  ON ca.collector_id = k.collector_id
LEFT JOIN work wk
  ON wk.collector_id = k.collector_id
LEFT JOIN kept kp
  ON kp.collector_id = k.collector_id
LEFT JOIN credited cr
  ON cr.collector_id = k.collector_id
WHERE k.team IN ('Field', 'Agency')
ORDER BY k.team, kept_rank;`,
        ordered: 'kept_rank',
        altSolutions: [
          `${SCORE_CTES}, ${CREDITED}, scored AS (SELECT ${SCORE_COLS} ${SCORE_JOINS} WHERE k.team IN ('Field', 'Agency')) SELECT team, collector_name, active_cases, attempts, kept_promises, cash_credited, RANK() OVER (PARTITION BY team ORDER BY kept_promises DESC) AS kept_rank FROM scored ORDER BY team, kept_rank;`,
          `${SCORE_CTES}, credited AS (SELECT k.collector_id, SUM(p.amount) AS cash_credited FROM collectors k JOIN loan_assignments g ON g.collector_id = k.collector_id JOIN payments p ON p.loan_id = g.loan_id AND p.channel = 'Collector' AND p.payment_date BETWEEN g.assigned_date AND COALESCE(g.unassigned_date, '9999-12-31') GROUP BY k.collector_id) SELECT ${SCORE_COLS}, RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank ${SCORE_JOINS} WHERE k.team IN ('Field', 'Agency') ORDER BY k.team, kept_rank;`
        ],
        wrong: [
          `${SCORE_CTES}, ${CREDITED} SELECT ${SCORE_COLS}, RANK() OVER (ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank ${SCORE_JOINS} WHERE k.team IN ('Field', 'Agency') ORDER BY k.team, kept_rank;`,
          `${SCORE_CTES}, ${CREDITED} SELECT ${SCORE_COLS}, DENSE_RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank ${SCORE_JOINS} WHERE k.team IN ('Field', 'Agency') ORDER BY k.team, kept_rank;`,
          `${SCORE_CTES}, credited AS (SELECT g.collector_id, SUM(p.amount) AS cash_credited FROM payments p JOIN loan_assignments g ON g.loan_id = p.loan_id AND g.unassigned_date IS NULL WHERE p.channel = 'Collector' GROUP BY g.collector_id) SELECT ${SCORE_COLS}, RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank ${SCORE_JOINS} WHERE k.team IN ('Field', 'Agency') ORDER BY k.team, kept_rank;`,
          `${SCORE_CTES}, credited AS (SELECT g.collector_id, SUM(p.amount) AS cash_credited FROM payments p JOIN loan_assignments g ON g.loan_id = p.loan_id AND g.assigned_date <= p.payment_date AND g.unassigned_date IS NULL OR g.unassigned_date >= p.payment_date WHERE p.channel = 'Collector' GROUP BY g.collector_id) SELECT ${SCORE_COLS}, RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank ${SCORE_JOINS} WHERE k.team IN ('Field', 'Agency') ORDER BY k.team, kept_rank;`,
          `${SCORE_CTES}, ${CREDITED} SELECT ${SCORE_COLS}, RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank FROM collectors k JOIN cases ca ON ca.collector_id = k.collector_id JOIN work wk ON wk.collector_id = k.collector_id JOIN kept kp ON kp.collector_id = k.collector_id LEFT JOIN credited cr ON cr.collector_id = k.collector_id WHERE k.team IN ('Field', 'Agency') ORDER BY k.team, kept_rank;`,
          `${SCORE_CTES}, ${CREDITED} SELECT ${SCORE_COLS}, RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC) AS kept_rank ${SCORE_JOINS} WHERE k.team = 'Field' ORDER BY k.team, kept_rank;`
        ],
        traps: [
          { re: /DENSE_RANK|ROW_NUMBER/i, msg: 'Citra asked for <code>RANK</code>. The others number ties differently.' },
          { re: /RANK\s*\(\s*\)\s*OVER\s*\(\s*ORDER/i, msg: 'This ranks everybody in one list. Add <code>PARTITION BY k.team</code>.' },
          { re: /\bFROM\s+collectors\s+k\s+JOIN\b/i, msg: 'A plain JOIN drops people with nothing. Use <code>LEFT JOIN</code> and <code>COALESCE</code>.' },
          { re: /LEFT\s+JOIN\s+(loan_assignments|collection_activities)[\s\S]*LEFT\s+JOIN\s+(loan_assignments|collection_activities)/i, msg: 'Two tables with many rows per collector multiply each other. Give each measure its own CTE.' },
          { re: /^(?![\s\S]*unassigned_date\s+IS\s+NULL)/i, msg: 'An active case has no end date. Count only <code>unassigned_date IS NULL</code>.' },
          { re: /^(?![\s\S]*assigned_date\s*<=|[\s\S]*BETWEEN\s+g\.assigned_date)/i, msg: 'The cash belongs to whoever had the loan that day. Compare <code>payment_date</code> with both assignment dates in the <code>ON</code>.' }
        ],
        hints: ['For the cash, join <code>payments</code> to <code>loan_assignments</code>: assigned on or before <code>payment_date</code>, and not unassigned before it.', `<code>FROM collectors k</code>, a <code>LEFT JOIN</code> for each CTE, and <code>WHERE k.team IN ('Field', 'Agency')</code>.`, '<code>RANK() OVER (PARTITION BY k.team ORDER BY COALESCE(kp.kept_promises, 0) DESC)</code>, and every measure in <code>COALESCE(..., 0)</code>.'],
        win: `Five people with nothing. Four are team leads. Who's the fifth?`,
        pattern: { sql: `WITH measure_a AS (\n  SELECT person_id, COUNT(some_id) AS a FROM ... GROUP BY person_id\n),\nmeasure_b AS (\n  SELECT person_id, COUNT(some_id) AS b FROM ... GROUP BY person_id\n)\nSELECT p.name,\n  COALESCE(x.a, 0) AS a,\n  COALESCE(y.b, 0) AS b,\n  RANK() OVER (ORDER BY COALESCE(y.b, 0) DESC) AS b_rank\nFROM people p\nLEFT JOIN measure_a x ON x.person_id = p.person_id\nLEFT JOIN measure_b y ON y.person_id = p.person_id;`, note: 'Scorecard: one CTE per measure, LEFT JOIN each to the full list, then rank' }
      },
      {
        id: '9.14',
        title: 'The book as it stood',
        from: 'Dimas, Portfolio Analyst',
        teach: `<p><code>status &lt;&gt; 'Written Off'</code> is about today. A loan written off in June was still on the book in May, and this filter takes it out of May too. For the past, compare the month of <code>write_off_date</code> with the snapshot month.</p>`,
        ex: [
          [`SELECT COUNT(*) AS loans,`, `Show how many loans`],
          [`  SUM(s.outstanding) AS book_balance`, `and how much balance were on the book,`],
          [`FROM loan_snapshots s`, `from the snapshots`],
          [`JOIN loans l ON l.loan_id = s.loan_id`, `joined to each loan,`],
          [`WHERE s.snapshot_month = '2026-06'`, `at the end of June,`],
          [`  AND (l.status <> 'Written Off'`, `keeping a loan that is not written off today`],
          [`    OR substr(l.write_off_date, 1, 7) > s.snapshot_month);`, `or one written off after that month.`]
        ],
        task: 'I need the book as it stood at each month end. Per <code>snapshot_month</code>, oldest first: <code>loans</code> and <code>book_balance</code>. A loan is out from the month of its <code>write_off_date</code>. Written-off loans without a date are out of every month.',
        solution: `SELECT s.snapshot_month,
  COUNT(*) AS loans,
  SUM(s.outstanding) AS book_balance
FROM loan_snapshots s
JOIN loans l
  ON l.loan_id = s.loan_id
WHERE l.status <> 'Written Off'
  OR substr(l.write_off_date, 1, 7) > s.snapshot_month
GROUP BY s.snapshot_month
ORDER BY s.snapshot_month;`,
        ordered: 'snapshot_month',
        altSolutions: [
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE l.status <> 'Written Off' OR strftime('%Y-%m', l.write_off_date) > s.snapshot_month GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`,
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE l.status <> 'Written Off' OR l.write_off_date >= date(s.snapshot_month || '-01', '+1 month') GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`
        ],
        wrong: [
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE l.status <> 'Written Off' GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`,
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE l.write_off_date IS NULL OR substr(l.write_off_date, 1, 7) > s.snapshot_month GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`,
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE l.status <> 'Written Off' OR l.write_off_date > s.snapshot_month GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`,
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE l.status <> 'Written Off' OR substr(l.write_off_date, 1, 7) >= s.snapshot_month GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`,
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance FROM loan_snapshots s GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`
        ],
        traps: [
          { re: /^(?![\s\S]*write_off_date)/i, msg: `Today's <code>status</code> takes a loan out of every month. Use <code>write_off_date</code>.` },
          { re: /^(?![\s\S]*status)[\s\S]*write_off_date\s+IS\s+NULL/i, msg: 'This keeps the two written-off loans without a date. Test <code>status</code> too.' },
          { re: /\bwrite_off_date\s*>=?\s*(\w+\.)?snapshot_month/i, msg: 'A full date like 2026-06-15 sorts after 2026-06. Compare months: <code>substr(write_off_date, 1, 7)</code>.' }
        ],
        hints: ['Group <code>loan_snapshots</code> by <code>snapshot_month</code>, and join <code>loans</code> for <code>status</code> and <code>write_off_date</code>.', `A row stays if the loan isn't Written Off today, or was written off in a later month.`, `<code>WHERE l.status &lt;&gt; 'Written Off' OR substr(l.write_off_date, 1, 7) &gt; s.snapshot_month</code>`],
        win: 'Thanks. Now my old charts finally make sense.',
        pattern: { sql: `SELECT s.snapshot_month,\n  COUNT(*) AS loans,\n  SUM(s.outstanding) AS book_balance\nFROM loan_snapshots s\nJOIN loans l\n  ON l.loan_id = s.loan_id\nWHERE l.status <> 'Written Off'\n  OR substr(l.write_off_date, 1, 7) > s.snapshot_month\nGROUP BY s.snapshot_month;`, note: 'The book as it stood at each month end' }
      },
      {
        id: '9.15',
        title: 'NPL roll-forward',
        from: 'Citra, Head of Collection',
        teach: `<p>A [[roll-forward]] explains a change: opening, one line per movement, closing. Put each loan's two snapshots on one row in a CTE, then stack the lines with <code>UNION ALL</code>.</p><table class="plain"><tr><th>line_no</th><th>line</th><th>Which loans</th><th><code>amount</code> (balance)</th></tr><tr><td>1</td><td><code>Opening</code></td><td>NPL in September</td><td>September</td></tr><tr><td>2</td><td><code>Written off</code></td><td>NPL in September, written off in October</td><td>September, negative</td></tr><tr><td>3</td><td><code>Left NPL</code></td><td>NPL in September, not in October</td><td>September, negative</td></tr><tr><td>4</td><td><code>Entered NPL</code></td><td>NPL only in October</td><td>October</td></tr><tr><td>5</td><td><code>Closing</code></td><td>NPL in October</td><td>October</td></tr></table>`,
        ex: [
          [`WITH moves AS (`, `First make a step called moves`],
          [`  SELECT s8.collectibility AS kol_aug, s9.collectibility AS kol_sep`, `with each loan's grade in August and in September,`],
          [`  FROM loan_snapshots s8`, `starting from the snapshot rows`],
          [`  JOIN loan_snapshots s9 ON s9.loan_id = s8.loan_id AND s9.snapshot_month = '2026-09'`, `paired with the same loan's September row,`],
          [`  WHERE s8.snapshot_month = '2026-08'`, `using August as the start,`],
          [`)`, `and then`],
          [`SELECT 1 AS line_no, 'Opening' AS line, COUNT(*) AS loans FROM moves WHERE kol_aug >= 3`, `count the NPL loans in August,`],
          [`UNION ALL`, `stack underneath`],
          [`SELECT 2, 'Closing', COUNT(*) FROM moves WHERE kol_sep >= 3`, `the NPL loans in September,`],
          [`ORDER BY line_no;`, `in line order.`]
        ],
        task: 'Why did NPL (Kol 3 or worse) fall in October? All five lines of the table, from the 2026-09 and 2026-10 snapshots: <code>line_no</code>, <code>line</code>, <code>loans</code>, <code>amount</code>. Book as it stood, so loans written off in October count in September only.',
        solution: `WITH moves AS (
  SELECT l.status,
    s9.collectibility AS kol_sep,
    s9.outstanding AS bal_sep,
    s10.collectibility AS kol_oct,
    s10.outstanding AS bal_oct
  FROM loans l
  JOIN loan_snapshots s9
    ON s9.loan_id = l.loan_id
    AND s9.snapshot_month = '2026-09'
  JOIN loan_snapshots s10
    ON s10.loan_id = l.loan_id
    AND s10.snapshot_month = '2026-10'
  WHERE l.status <> 'Written Off'
    OR substr(l.write_off_date, 1, 7) = '2026-10'
)
SELECT 1 AS line_no, 'Opening' AS line, COUNT(*) AS loans, SUM(bal_sep) AS amount
FROM moves
WHERE kol_sep >= 3
UNION ALL
SELECT 2, 'Written off', COUNT(*), -SUM(bal_sep)
FROM moves
WHERE kol_sep >= 3
  AND status = 'Written Off'
UNION ALL
SELECT 3, 'Left NPL', COUNT(*), -SUM(bal_sep)
FROM moves
WHERE kol_sep >= 3
  AND kol_oct < 3
  AND status <> 'Written Off'
UNION ALL
SELECT 4, 'Entered NPL', COUNT(*), SUM(bal_oct)
FROM moves
WHERE kol_sep < 3
  AND kol_oct >= 3
  AND status <> 'Written Off'
UNION ALL
SELECT 5, 'Closing', COUNT(*), SUM(bal_oct)
FROM moves
WHERE kol_oct >= 3
  AND status <> 'Written Off'
ORDER BY line_no;`,
        ordered: 'line_no',
        altSolutions: [
          `WITH moves AS (SELECT l.status, s9.collectibility AS kol_sep, s9.outstanding AS bal_sep, s10.collectibility AS kol_oct, s10.outstanding AS bal_oct FROM loans l JOIN loan_snapshots s9 ON s9.loan_id = l.loan_id AND s9.snapshot_month = '2026-09' JOIN loan_snapshots s10 ON s10.loan_id = l.loan_id AND s10.snapshot_month = '2026-10' WHERE l.status <> 'Written Off' OR substr(l.write_off_date, 1, 7) >= '2026-10'), lines AS (SELECT CASE WHEN kol_sep >= 3 AND status = 'Written Off' THEN 2 WHEN kol_sep >= 3 AND kol_oct < 3 THEN 3 WHEN kol_sep < 3 AND kol_oct >= 3 AND status <> 'Written Off' THEN 4 END AS line_no, bal_sep, bal_oct FROM moves) SELECT 1 AS line_no, 'Opening' AS line, COUNT(*) AS loans, SUM(bal_sep) AS amount FROM moves WHERE kol_sep >= 3 UNION ALL SELECT line_no, CASE line_no WHEN 2 THEN 'Written off' WHEN 3 THEN 'Left NPL' ELSE 'Entered NPL' END, COUNT(*), CASE line_no WHEN 4 THEN SUM(bal_oct) ELSE -SUM(bal_sep) END FROM lines WHERE line_no IS NOT NULL GROUP BY line_no UNION ALL SELECT 5, 'Closing', COUNT(*), SUM(bal_oct) FROM moves WHERE kol_oct >= 3 AND status <> 'Written Off' ORDER BY line_no;`
        ],
        wrong: [
          `WITH moves AS (SELECT l.status, s9.collectibility AS kol_sep, s9.outstanding AS bal_sep, s10.collectibility AS kol_oct, s10.outstanding AS bal_oct FROM loans l JOIN loan_snapshots s9 ON s9.loan_id = l.loan_id AND s9.snapshot_month = '2026-09' JOIN loan_snapshots s10 ON s10.loan_id = l.loan_id AND s10.snapshot_month = '2026-10' WHERE l.status <> 'Written Off') SELECT 1 AS line_no, 'Opening' AS line, COUNT(*) AS loans, SUM(bal_sep) AS amount FROM moves WHERE kol_sep >= 3 UNION ALL SELECT 2, 'Written off', COUNT(*), -SUM(bal_sep) FROM moves WHERE kol_sep >= 3 AND status = 'Written Off' UNION ALL SELECT 3, 'Left NPL', COUNT(*), -SUM(bal_sep) FROM moves WHERE kol_sep >= 3 AND kol_oct < 3 AND status <> 'Written Off' UNION ALL SELECT 4, 'Entered NPL', COUNT(*), SUM(bal_oct) FROM moves WHERE kol_sep < 3 AND kol_oct >= 3 AND status <> 'Written Off' UNION ALL SELECT 5, 'Closing', COUNT(*), SUM(bal_oct) FROM moves WHERE kol_oct >= 3 AND status <> 'Written Off' ORDER BY line_no;`,
          `WITH moves AS (SELECT l.status, s9.collectibility AS kol_sep, s9.outstanding AS bal_sep, s10.collectibility AS kol_oct, s10.outstanding AS bal_oct FROM loans l JOIN loan_snapshots s9 ON s9.loan_id = l.loan_id AND s9.snapshot_month = '2026-09' JOIN loan_snapshots s10 ON s10.loan_id = l.loan_id AND s10.snapshot_month = '2026-10' WHERE l.status <> 'Written Off' OR substr(l.write_off_date, 1, 7) = '2026-10') SELECT 1 AS line_no, 'Opening' AS line, COUNT(*) AS loans, SUM(bal_sep) AS amount FROM moves WHERE kol_sep >= 3 UNION ALL SELECT 2, 'Written off', COUNT(*), SUM(bal_sep) FROM moves WHERE kol_sep >= 3 AND status = 'Written Off' UNION ALL SELECT 3, 'Left NPL', COUNT(*), SUM(bal_sep) FROM moves WHERE kol_sep >= 3 AND kol_oct < 3 AND status <> 'Written Off' UNION ALL SELECT 4, 'Entered NPL', COUNT(*), SUM(bal_oct) FROM moves WHERE kol_sep < 3 AND kol_oct >= 3 AND status <> 'Written Off' UNION ALL SELECT 5, 'Closing', COUNT(*), SUM(bal_oct) FROM moves WHERE kol_oct >= 3 AND status <> 'Written Off' ORDER BY line_no;`,
          `WITH moves AS (SELECT l.status, s9.collectibility AS kol_sep, s9.outstanding AS bal_sep, s10.collectibility AS kol_oct, s10.outstanding AS bal_oct FROM loans l JOIN loan_snapshots s9 ON s9.loan_id = l.loan_id AND s9.snapshot_month = '2026-09' JOIN loan_snapshots s10 ON s10.loan_id = l.loan_id AND s10.snapshot_month = '2026-10' WHERE l.status <> 'Written Off' OR substr(l.write_off_date, 1, 7) = '2026-10') SELECT 1 AS line_no, 'Opening' AS line, COUNT(*) AS loans, SUM(bal_sep) AS amount FROM moves WHERE kol_sep >= 3 UNION ALL SELECT 2, 'Written off', COUNT(*), -SUM(bal_sep) FROM moves WHERE kol_sep >= 3 AND status = 'Written Off' UNION ALL SELECT 3, 'Left NPL', COUNT(*), -SUM(bal_sep) FROM moves WHERE kol_sep >= 3 AND kol_oct < 3 AND status <> 'Written Off' UNION ALL SELECT 4, 'Entered NPL', COUNT(*), SUM(bal_oct) FROM moves WHERE kol_sep < 3 AND kol_oct >= 3 AND status <> 'Written Off' UNION ALL SELECT 5, 'Closing', COUNT(*), SUM(bal_oct) FROM moves WHERE kol_oct >= 3 ORDER BY line_no;`
        ],
        traps: [
          { re: /^(?![\s\S]*write_off_date)/i, msg: 'The loans written off in October are missing from your opening. Keep them with <code>write_off_date</code>.' },
          { re: /'Written off'\s*,\s*COUNT\s*\(\s*\*\s*\)\s*,\s*SUM|'Left NPL'\s*,\s*COUNT\s*\(\s*\*\s*\)\s*,\s*SUM/i, msg: `What leaves NPL needs a minus, or the lines don't add up: <code>-SUM(bal_sep)</code>.` },
          { re: /\bJOIN\s+payments\b/i, msg: `This is about balances, so you don't need <code>payments</code>.` }
        ],
        hints: ['The CTE first: <code>status</code>, Kol and balance in September, Kol and balance in October. Only loans that were on the book in September.', 'Each line is <code>SELECT line_no, label, COUNT(*), amount FROM moves WHERE ...</code>. Run each one alone before you stack them.', 'The lines must add up: 2,582,534,000 minus 617,228,000 minus 685,393,000 plus 73,676,000 is the closing balance.', 'Left NPL is <code>kol_sep &gt;= 3 AND kol_oct &lt; 3</code>, not written off. Entered NPL is the other way round.'],
        win: `Written off or restructured, all of it. So that's not good news.`,
        pattern: { sql: `SELECT 1 AS line_no, 'Opening' AS line, SUM(bal_start) AS amount FROM moves WHERE ...\nUNION ALL\nSELECT 2, 'Went out', -SUM(bal_start) FROM moves WHERE ...\nUNION ALL\nSELECT 3, 'Came in', SUM(bal_end) FROM moves WHERE ...\nUNION ALL\nSELECT 4, 'Closing', SUM(bal_end) FROM moves WHERE ...\nORDER BY line_no;`, note: 'Roll-forward: opening, movements, closing' }
      },
      {
        id: '9.16',
        type: 'quiz',
        title: 'Turn a request into a spec',
        teach: '<p>Before the SQL you need a [[spec]]: which period, which loans, how each number is defined, and who reads it. People leave that out when they ask. So ask back, it saves you doing the report twice.</p>',
        question: 'Citra stops at your desk: "How is recovery going?" You know <code>payments</code> and <code>write_off_date</code> well. What do you do first?',
        choices: [
          { t: 'Ask which period, which written-off loans, and whether costs are taken off the cash.', correct: true, why: 'Yes. Each of these changes the number. Write down what she says and read it back to her.' },
          { t: 'Run the recovery rate from this level and send it to her.', why: `That's your guess at the question. If she meant this year, after agency fees, you do it again, and she has already repeated the wrong number.` },
          { t: 'Ask her which tables and columns she wants.', why: `She doesn't know the tables, that's your part. Ask her about the period and the definition.` },
          { t: 'Send her every payment after a write-off, so she can decide.', why: 'Now she has a long list and still no answer.' }
        ],
        win: 'She meant this year, before costs. Now you can start.'
      },
      {
        id: '9.17',
        exam: true,
        title: 'Exam: monthly collection pack',
        from: 'Citra, Head of Collection',
        teach: '<p>The exam has four parts. No hints and no preview, but run as often as you like and look things up.</p><p>A loan leaves the book in the month of its <code>write_off_date</code>. Written-off loans without a date stay out of every month.</p>',
        task: 'My monthly pack. Per <code>snapshot_month</code>, oldest first, book as it stood: <code>loans</code>, <code>book_balance</code>, <code>npl_balance</code> (Kol 3 or worse), <code>npl_change</code> from the month before (first month empty), <code>par_30_pct</code> (<code>dpd</code> above 30, 2 decimals), <code>cash_collected</code> (payments above 0 that month, written-off loans too).',
        solution: `WITH book AS (
  SELECT s.snapshot_month,
    COUNT(s.loan_id) AS loans,
    SUM(s.outstanding) AS book_balance,
    SUM(CASE WHEN s.collectibility >= 3 THEN s.outstanding ELSE 0 END) AS npl_balance,
    SUM(CASE WHEN s.dpd > 30 THEN s.outstanding ELSE 0 END) AS par_30_balance
  FROM loan_snapshots s
  JOIN loans l
    ON l.loan_id = s.loan_id
  WHERE l.status <> 'Written Off'
    OR substr(l.write_off_date, 1, 7) > s.snapshot_month
  GROUP BY s.snapshot_month
),
cash AS (
  SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month,
    SUM(p.amount) AS cash_collected
  FROM payments p
  WHERE p.amount > 0
  GROUP BY strftime('%Y-%m', p.payment_date)
)
SELECT bk.snapshot_month,
  bk.loans,
  bk.book_balance,
  bk.npl_balance,
  bk.npl_balance - LAG(bk.npl_balance) OVER (ORDER BY bk.snapshot_month) AS npl_change,
  ROUND(100.0 * bk.par_30_balance / bk.book_balance, 2) AS par_30_pct,
  ca.cash_collected
FROM book bk
LEFT JOIN cash ca
  ON ca.snapshot_month = bk.snapshot_month
ORDER BY bk.snapshot_month;`,
        precision: 4,
        ordered: 'snapshot_month',
        altSolutions: [
          `WITH book AS (${PACK_BOOK(ON_BOOK)}) SELECT b.snapshot_month, b.loans, b.book_balance, b.npl_balance, b.npl_balance - LAG(b.npl_balance) OVER (ORDER BY b.snapshot_month) AS npl_change, ROUND(100.0 * b.par_30_balance / b.book_balance, 2) AS par_30_pct, (SELECT SUM(p.amount) FROM payments p WHERE p.amount > 0 AND substr(p.payment_date, 1, 7) = b.snapshot_month) AS cash_collected FROM book b ORDER BY b.snapshot_month;`,
          `WITH book AS (${PACK_BOOK(ON_BOOK)}), cash AS (SELECT substr(p.payment_date, 1, 7) AS m, SUM(CASE WHEN p.amount > 0 THEN p.amount ELSE 0 END) AS cash_collected FROM payments p GROUP BY m), trend AS (SELECT snapshot_month, loans, book_balance, npl_balance, LAG(npl_balance) OVER (ORDER BY snapshot_month) AS prior_npl, par_30_balance FROM book) SELECT t.snapshot_month, t.loans, t.book_balance, t.npl_balance, t.npl_balance - t.prior_npl AS npl_change, ROUND(t.par_30_balance * 100.0 / t.book_balance, 2) AS par_30_pct, c.cash_collected FROM trend t JOIN cash c ON c.m = t.snapshot_month ORDER BY t.snapshot_month;`,
          `WITH book AS (${PACK_BOOK(`WHERE NOT (l.status = 'Written Off' AND (l.write_off_date IS NULL OR strftime('%Y-%m', l.write_off_date) <= s.snapshot_month))`)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) ${PACK_OUT}`
        ],
        requires: [ON_THE_LIMIT([30])],
        wrong: [
          `SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance, SUM(CASE WHEN s.collectibility >= 3 THEN s.outstanding ELSE 0 END) AS npl_balance, SUM(CASE WHEN s.collectibility >= 3 THEN s.outstanding ELSE 0 END) - LAG(SUM(CASE WHEN s.collectibility >= 3 THEN s.outstanding ELSE 0 END)) OVER (ORDER BY s.snapshot_month) AS npl_change, ROUND(100.0 * SUM(CASE WHEN s.dpd > 30 THEN s.outstanding ELSE 0 END) / SUM(s.outstanding), 2) AS par_30_pct, SUM(p.amount) AS cash_collected FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id LEFT JOIN payments p ON p.loan_id = s.loan_id AND strftime('%Y-%m', p.payment_date) = s.snapshot_month AND p.amount > 0 ${ON_BOOK} GROUP BY s.snapshot_month ORDER BY s.snapshot_month;`,
          `WITH book AS (${PACK_BOOK('')}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) ${PACK_OUT}`,
          `WITH book AS (${PACK_BOOK(ON_BOOK)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p GROUP BY 1) ${PACK_OUT}`,
          `WITH book AS (${PACK_BOOK(ON_BOOK)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p JOIN loans l ON l.loan_id = p.loan_id WHERE p.amount > 0 AND l.status <> 'Written Off' GROUP BY 1) ${PACK_OUT}`,
          `WITH book AS (${PACK_BOOK(ON_BOOK)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) SELECT b.snapshot_month, b.loans, b.book_balance, b.npl_balance, b.npl_balance - LEAD(b.npl_balance) OVER (ORDER BY b.snapshot_month) AS npl_change, ROUND(100.0 * b.par_30_balance / b.book_balance, 2) AS par_30_pct, c.cash_collected FROM book b LEFT JOIN cash c ON c.snapshot_month = b.snapshot_month ORDER BY b.snapshot_month;`,
          /* Today's status used for every past month */
          `WITH book AS (${PACK_BOOK(`WHERE l.status <> 'Written Off'`)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) ${PACK_OUT}`,
          /* The two written-off loans with no date left in */
          `WITH book AS (${PACK_BOOK(`WHERE l.write_off_date IS NULL OR substr(l.write_off_date, 1, 7) > s.snapshot_month`)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) ${PACK_OUT}`,
          /* The loan kept in its write-off month */
          `WITH book AS (${PACK_BOOK(`WHERE l.status <> 'Written Off' OR substr(l.write_off_date, 1, 7) >= s.snapshot_month`)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) ${PACK_OUT}`,
          /* A full date compared with a month, which keeps the loan in its write-off month */
          `WITH book AS (${PACK_BOOK(`WHERE l.status <> 'Written Off' OR l.write_off_date > s.snapshot_month`)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) ${PACK_OUT}`,
          /* 0 in place of an empty first month */
          `WITH book AS (${PACK_BOOK(ON_BOOK)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) SELECT b.snapshot_month, b.loans, b.book_balance, b.npl_balance, COALESCE(b.npl_balance - LAG(b.npl_balance) OVER (ORDER BY b.snapshot_month), 0) AS npl_change, ROUND(100.0 * b.par_30_balance / b.book_balance, 2) AS par_30_pct, c.cash_collected FROM book b LEFT JOIN cash c ON c.snapshot_month = b.snapshot_month ORDER BY b.snapshot_month;`,
          /* No ROUND on the percent */
          `WITH book AS (${PACK_BOOK(ON_BOOK)}), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) SELECT b.snapshot_month, b.loans, b.book_balance, b.npl_balance, b.npl_balance - LAG(b.npl_balance) OVER (ORDER BY b.snapshot_month) AS npl_change, 100.0 * b.par_30_balance / b.book_balance AS par_30_pct, c.cash_collected FROM book b LEFT JOIN cash c ON c.snapshot_month = b.snapshot_month ORDER BY b.snapshot_month;`,
          /* DPD limit one day out */
          `WITH book AS (SELECT s.snapshot_month, COUNT(*) AS loans, SUM(s.outstanding) AS book_balance, SUM(CASE WHEN s.collectibility >= 3 THEN s.outstanding ELSE 0 END) AS npl_balance, SUM(CASE WHEN s.dpd >= 30 THEN s.outstanding ELSE 0 END) AS par_30_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id ${ON_BOOK} GROUP BY s.snapshot_month), cash AS (SELECT strftime('%Y-%m', p.payment_date) AS snapshot_month, SUM(p.amount) AS cash_collected FROM payments p WHERE p.amount > 0 GROUP BY 1) ${PACK_OUT}`
        ],
        win: 'NPL down 1.2 billion in October. And this time I know why.',
      },
      {
        id: '9.18',
        phone: [[`in the table on the left`, `in the table in the Brief`]],
        exam: true,
        title: 'Exam: system test pack',
        from: 'Maya, UAT lead',
        teach: `<table class="plain"><tr><th>check_name</th><th>Tests</th><th>Fails when</th></tr><tr><td><code>kol_vs_dpd</code></td><td>All loans</td><td>Kol 1 to 5 doesn't fit <code>dpd</code> 0, 1-90, 91-120, 121-180, 181+</td></tr><tr><td><code>overdue_no_collector</code></td><td><code>dpd</code> above 0, not Written Off</td><td>No active assignment (<code>unassigned_date</code> empty)</td></tr><tr><td><code>double_assigned_loans</code></td><td>Loans with active assignments</td><td>Two or more</td></tr><tr><td><code>snapshot_gaps</code></td><td>Loans with snapshots</td><td>Under 10 rows</td></tr><tr><td><code>balance_breaks</code></td><td>All loans</td><td><code>loan_id</code>, <code>outstanding</code> not in 2026-10 snapshot (<code>EXCEPT</code>)</td></tr><tr><td><code>missing_feed_runs</code></td><td>Every date 2026-01-01 to 2026-10-31, per [[feed]]</td><td>No <code>batch_runs</code> row</td></tr><tr><td><code>loaded_above_sent</code></td><td>All runs</td><td><code>rows_loaded</code> above <code>rows_sent</code></td></tr></table>`,
        task: 'The meeting is tonight. One query, one row per check in the table on the left, same names: <code>check_name</code>, <code>rows_tested</code>, <code>failed_rows</code>. No failures means 0, not a missing row. Build the dates with <code>WITH RECURSIVE</code>, every <code>WITH</code> at the very top.',
        solution: `WITH RECURSIVE calendar(run_date) AS (
  SELECT '2026-01-01'
  UNION ALL
  SELECT date(run_date, '+1 day')
  FROM calendar
  WHERE run_date < '2026-10-31'
),
feeds AS (
  SELECT DISTINCT feed_name
  FROM batch_runs
)
SELECT 'kol_vs_dpd' AS check_name,
  COUNT(*) AS rows_tested,
  SUM(CASE WHEN l.collectibility <> CASE
      WHEN l.dpd = 0 THEN 1
      WHEN l.dpd <= 90 THEN 2
      WHEN l.dpd <= 120 THEN 3
      WHEN l.dpd <= 180 THEN 4
      ELSE 5
    END THEN 1 ELSE 0 END) AS failed_rows
FROM loans l
UNION ALL
SELECT 'overdue_no_collector',
  COUNT(*),
  SUM(CASE WHEN NOT EXISTS (
      SELECT 1
      FROM loan_assignments g
      WHERE g.loan_id = l.loan_id
        AND g.unassigned_date IS NULL
    ) THEN 1 ELSE 0 END)
FROM loans l
WHERE l.dpd > 0
  AND l.status <> 'Written Off'
UNION ALL
SELECT 'double_assigned_loans',
  COUNT(*),
  SUM(CASE WHEN h.active_rows >= 2 THEN 1 ELSE 0 END)
FROM (
  SELECT g.loan_id, COUNT(*) AS active_rows
  FROM loan_assignments g
  WHERE g.unassigned_date IS NULL
  GROUP BY g.loan_id
) h
UNION ALL
SELECT 'snapshot_gaps',
  COUNT(*),
  SUM(CASE WHEN m.months < 10 THEN 1 ELSE 0 END)
FROM (
  SELECT s.loan_id, COUNT(*) AS months
  FROM loan_snapshots s
  GROUP BY s.loan_id
) m
UNION ALL
SELECT 'balance_breaks',
  (SELECT COUNT(*) FROM loans),
  COUNT(*)
FROM (
  SELECT l.loan_id, l.outstanding
  FROM loans l
  EXCEPT
  SELECT s.loan_id, s.outstanding
  FROM loan_snapshots s
  WHERE s.snapshot_month = '2026-10'
) breaks
UNION ALL
SELECT 'missing_feed_runs',
  COUNT(*),
  SUM(CASE WHEN NOT EXISTS (
      SELECT 1
      FROM batch_runs r
      WHERE r.run_date = d.run_date
        AND r.feed_name = f.feed_name
    ) THEN 1 ELSE 0 END)
FROM calendar d
CROSS JOIN feeds f
UNION ALL
SELECT 'loaded_above_sent',
  COUNT(*),
  SUM(CASE WHEN r.rows_loaded > r.rows_sent THEN 1 ELSE 0 END)
FROM batch_runs r;`,
        altSolutions: [
          PACK(),
          `${PACK_HEAD} SELECT 'kol_vs_dpd' AS check_name, (SELECT COUNT(*) FROM loans) AS rows_tested, (SELECT COUNT(*) FROM loans l WHERE l.collectibility <> ${KOL_RULE}) AS failed_rows UNION ALL SELECT 'overdue_no_collector', (SELECT COUNT(*) FROM loans WHERE dpd > 0 AND status <> 'Written Off'), (SELECT COUNT(*) FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id AND g.unassigned_date IS NULL WHERE l.dpd > 0 AND l.status <> 'Written Off' AND g.assignment_id IS NULL) UNION ALL SELECT 'double_assigned_loans', (SELECT COUNT(DISTINCT loan_id) FROM loan_assignments WHERE unassigned_date IS NULL), (SELECT COUNT(*) FROM (SELECT loan_id FROM loan_assignments WHERE unassigned_date IS NULL GROUP BY loan_id HAVING COUNT(*) >= 2)) UNION ALL SELECT 'snapshot_gaps', (SELECT COUNT(DISTINCT loan_id) FROM loan_snapshots), (SELECT COUNT(*) FROM (SELECT loan_id FROM loan_snapshots GROUP BY loan_id HAVING COUNT(*) < 10)) UNION ALL SELECT 'balance_breaks', (SELECT COUNT(*) FROM loans), (SELECT COUNT(*) FROM (SELECT loan_id, outstanding FROM loans EXCEPT SELECT loan_id, outstanding FROM loan_snapshots WHERE snapshot_month = '2026-10')) UNION ALL SELECT 'missing_feed_runs', (SELECT COUNT(*) FROM calendar CROSS JOIN feeds), (SELECT COUNT(*) FROM calendar d CROSS JOIN feeds f WHERE NOT EXISTS (SELECT 1 FROM batch_runs r WHERE r.run_date = d.run_date AND r.feed_name = f.feed_name)) UNION ALL SELECT 'loaded_above_sent', (SELECT COUNT(*) FROM batch_runs), (SELECT COUNT(*) FROM batch_runs WHERE rows_loaded > rows_sent);`
        ],
        requires: [
          ON_THE_LIMIT([90, 120, 180]),
          { re: /\bFROM\s+loans\b/i, msg: `Count <code>kol_vs_dpd</code> and <code>overdue_no_collector</code> from <code>loans</code>, don't type the numbers.` },
          { re: /\bloan_assignments\b/i, msg: `Test <code>overdue_no_collector</code> and <code>double_assigned_loans</code> against <code>loan_assignments</code>, don't type the numbers.` },
          { re: /\bloan_snapshots\b/i, msg: `Count <code>snapshot_gaps</code> and <code>balance_breaks</code> from <code>loan_snapshots</code>, don't type the numbers.` },
          { re: /\bEXCEPT\b/i, msg: '<code>balance_breaks</code> asks for <code>EXCEPT</code>. Compare the two tables that way.' },
          { re: /\bbatch_runs\b/i, msg: `Test <code>missing_feed_runs</code> and <code>loaded_above_sent</code> against <code>batch_runs</code>, don't type the numbers.` },
          { re: /\bRECURSIVE\b/i, msg: 'Dates taken from <code>batch_runs</code> miss a night when both feeds failed. Build them with <code>WITH RECURSIVE</code>.' }
        ],
        wrong: [
          `SELECT 'kol_vs_dpd' AS check_name, 502 AS rows_tested, 6 AS failed_rows UNION ALL SELECT 'overdue_no_collector', 91, 25 UNION ALL SELECT 'double_assigned_loans', 103, 4 UNION ALL SELECT 'snapshot_gaps', 502, 5 UNION ALL SELECT 'balance_breaks', 502, 2 UNION ALL SELECT 'missing_feed_runs', 608, 2 UNION ALL SELECT 'loaded_above_sent', 606, 0;`,
          `SELECT 'kol_vs_dpd' AS check_name, COUNT(*) AS rows_tested, 6 AS failed_rows FROM loans UNION ALL SELECT 'overdue_no_collector', 91, 25 UNION ALL SELECT 'double_assigned_loans', 103, 4 UNION ALL SELECT 'snapshot_gaps', 502, 5 UNION ALL SELECT 'balance_breaks', 502, 2 UNION ALL SELECT 'missing_feed_runs', 608, 608 - (SELECT COUNT(*) FROM batch_runs) UNION ALL SELECT 'loaded_above_sent', 606, 0;`,
          `${PACK_HEAD} SELECT 'kol_vs_dpd' AS check_name, COUNT(*) AS failed_rows FROM loans l WHERE l.collectibility <> ${KOL_RULE} UNION ALL SELECT 'loaded_above_sent', COUNT(*) FROM batch_runs r WHERE r.rows_loaded > r.rows_sent;`,
          PACK({ 0: `SELECT 'kol_vs_dpd' AS check_name, COUNT(*) AS rows_tested, SUM(CASE WHEN l.collectibility <> CASE WHEN l.dpd = 0 THEN 1 WHEN l.dpd <= 30 THEN 2 WHEN l.dpd <= 120 THEN 3 WHEN l.dpd <= 180 THEN 4 ELSE 5 END THEN 1 ELSE 0 END) AS failed_rows FROM loans l` }),
          PACK({ 1: `SELECT 'overdue_no_collector', COUNT(*), SUM(CASE WHEN NOT EXISTS (SELECT 1 FROM loan_assignments g WHERE g.loan_id = l.loan_id AND g.unassigned_date IS NULL) THEN 1 ELSE 0 END) FROM loans l WHERE l.dpd > 0` }),
          PACK({ 1: `SELECT 'overdue_no_collector', COUNT(*), SUM(CASE WHEN NOT EXISTS (SELECT 1 FROM loan_assignments g WHERE g.loan_id = l.loan_id) THEN 1 ELSE 0 END) FROM loans l WHERE l.dpd > 0 AND l.status <> 'Written Off'` }),
          PACK({ 2: `SELECT 'double_assigned_loans', COUNT(*), SUM(CASE WHEN h.active_rows >= 2 THEN 1 ELSE 0 END) FROM (SELECT g.loan_id, COUNT(*) AS active_rows FROM loan_assignments g GROUP BY g.loan_id) h` }),
          PACK({ 3: `SELECT 'snapshot_gaps', COUNT(*), SUM(CASE WHEN m.months <= 10 THEN 1 ELSE 0 END) FROM (SELECT s.loan_id, COUNT(*) AS months FROM loan_snapshots s GROUP BY s.loan_id) m` }),
          PACK({ 4: `SELECT 'balance_breaks', (SELECT COUNT(*) FROM loans), COUNT(*) FROM (SELECT l.loan_id, l.outstanding FROM loans l EXCEPT SELECT s.loan_id, s.outstanding FROM loan_snapshots s) breaks` }),
          PACK({ 5: `SELECT 'missing_feed_runs', COUNT(*), SUM(CASE WHEN r.run_id IS NULL THEN 1 ELSE 0 END) FROM calendar d CROSS JOIN feeds f LEFT JOIN batch_runs r ON r.run_date = d.run_date` }),
          PACK({ 6: `SELECT 'loaded_above_sent', COUNT(*), SUM(CASE WHEN r.rows_loaded < r.rows_sent THEN 1 ELSE 0 END) FROM batch_runs r` })
        ],
        win: `Six of seven fail. That's going to be a short meeting.`,
      },
      {
        id: '9.19',
        phone: [[`the list on the left`, `the list in the Brief`]],
        exam: true,
        type: 'fix',
        title: 'Exam: production bug',
        from: 'Budi, Field Collection lead',
        teach: '<p>The query runs without an error and has five bugs. Copy the inner <code>SELECT</code> of a step and run it alone to see what it returns. Cases are active assignments on loans not written off.</p><ul><li><code>oct_cash</code>: payments on those loans from 2026-10-01</li><li><code>stale_cases</code>: last Call, WhatsApp or Visit before 2026-10-15, or none</li><li><code>team_stale_pct</code>: all stale cases as a percent of all cases, 1 decimal</li><li><code>silent_in_oct</code>: 1 if the collector logged nothing from 2026-10-01, otherwise 0</li></ul>',
        task: `This report on my team went to Citra, and it's wrong. Fix it before she uses it. One row per Field collector, zeros included, largest <code>active_balance</code> first. Keep the columns, but each one must hold what the list on the left says.`,
        starter: `WITH latest AS (
  SELECT a.loan_id, a.activity_date,
    ROW_NUMBER() OVER (ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn
  FROM collection_activities a
  WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')
),
cases AS (
  SELECT k.collector_id, k.collector_name,
    COUNT(l.loan_id) AS active_cases,
    COALESCE(SUM(l.outstanding), 0) AS active_balance,
    COALESCE(SUM(p.amount), 0) AS oct_cash,
    SUM(CASE WHEN l.loan_id IS NOT NULL
      AND (lc.activity_date IS NULL OR lc.activity_date < '2026-10-15') THEN 1 ELSE 0 END) AS stale_cases
  FROM collectors k
  LEFT JOIN loan_assignments g
    ON g.collector_id = k.collector_id
    AND g.unassigned_date IS NULL
  LEFT JOIN loans l
    ON l.loan_id = g.loan_id
  LEFT JOIN latest lc
    ON lc.loan_id = l.loan_id
    AND lc.rn = 1
  LEFT JOIN payments p
    ON p.loan_id = l.loan_id
    AND p.payment_date >= '2026-10-01'
  WHERE k.team = 'Field'
    AND l.status <> 'Written Off'
  GROUP BY k.collector_id, k.collector_name
)
SELECT c.collector_name,
  c.active_cases,
  c.active_balance,
  c.oct_cash,
  c.stale_cases,
  ROUND(AVG(100.0 * c.stale_cases / c.active_cases) OVER (), 1) AS team_stale_pct,
  CASE WHEN c.collector_id NOT IN (
    SELECT a.collector_id
    FROM collection_activities a
    WHERE a.activity_date >= '2026-10-01'
  ) THEN 1 ELSE 0 END AS silent_in_oct
FROM cases c
ORDER BY c.active_balance DESC;`,
        solution: `WITH latest AS (
  SELECT a.loan_id, a.activity_date,
    ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn
  FROM collection_activities a
  WHERE a.activity_type IN ('Call', 'WhatsApp', 'Visit')
),
oct_cash AS (
  SELECT p.loan_id, SUM(p.amount) AS cash
  FROM payments p
  WHERE p.payment_date >= '2026-10-01'
  GROUP BY p.loan_id
),
cases AS (
  SELECT k.collector_id, k.collector_name,
    COUNT(l.loan_id) AS active_cases,
    COALESCE(SUM(l.outstanding), 0) AS active_balance,
    COALESCE(SUM(oc.cash), 0) AS oct_cash,
    SUM(CASE WHEN l.loan_id IS NOT NULL
      AND (lc.activity_date IS NULL OR lc.activity_date < '2026-10-15') THEN 1 ELSE 0 END) AS stale_cases
  FROM collectors k
  LEFT JOIN loan_assignments g
    ON g.collector_id = k.collector_id
    AND g.unassigned_date IS NULL
  LEFT JOIN loans l
    ON l.loan_id = g.loan_id
    AND l.status <> 'Written Off'
  LEFT JOIN latest lc
    ON lc.loan_id = l.loan_id
    AND lc.rn = 1
  LEFT JOIN oct_cash oc
    ON oc.loan_id = l.loan_id
  WHERE k.team = 'Field'
  GROUP BY k.collector_id, k.collector_name
)
SELECT c.collector_name,
  c.active_cases,
  c.active_balance,
  c.oct_cash,
  c.stale_cases,
  ROUND(100.0 * SUM(c.stale_cases) OVER () / SUM(c.active_cases) OVER (), 1) AS team_stale_pct,
  CASE WHEN NOT EXISTS (
    SELECT 1
    FROM collection_activities a
    WHERE a.collector_id = c.collector_id
      AND a.activity_date >= '2026-10-01'
  ) THEN 1 ELSE 0 END AS silent_in_oct
FROM cases c
ORDER BY c.active_balance DESC;`,
        ordered: 'active_balance',
        altSolutions: [
          BUG_SQL(),
          BUG_SQL({ listFilter: true }),
          BUG_SQL({ latestMax: true })
        ],
        precision: 4,
        requires: [NO_SUM_DISTINCT],
        wrong: [
          BUG_SQL({ noPartition: true }),
          BUG_SQL({ statusInWhere: true }),
          BUG_SQL({ notIn: true }),
          BUG_SQL({ avgRatios: true }),
          BUG_SQL({ fanOut: true }),
          BUG_SQL({ noPartition: true, statusInWhere: true, notIn: true, avgRatios: true, fanOut: true }),
          BUG_SQL().replace('ORDER BY c.active_balance DESC', 'ORDER BY c.collector_name')
        ],
        win: `27% stale. Citra gets this one, and I'll say sorry for the other.`,
      },
      {
        id: '9.20',
        mode: 'state',
        exam: true,
        title: 'Exam: the safe fix',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: '<p>The last part. Your test pack found four loans with two active assignments. Each got a new row on 2026-10-05, and nobody closed the old one.</p>',
        task: `Four loans have two collectors, and each thinks it's theirs. On the test copy, close the older assignment of each with <code>unassigned_date</code> 2026-10-04. In one Run: a SELECT of the rows, BEGIN, the UPDATE, a SELECT that shows no loan has two, COMMIT.`,
        solution: `SELECT g.assignment_id, g.loan_id, g.collector_id, g.assigned_date
FROM loan_assignments g
WHERE g.unassigned_date IS NULL
  AND g.loan_id IN (
    SELECT loan_id
    FROM loan_assignments
    WHERE unassigned_date IS NULL
    GROUP BY loan_id
    HAVING COUNT(*) > 1
  )
ORDER BY g.loan_id, g.assigned_date;

BEGIN;

UPDATE loan_assignments
SET unassigned_date = '2026-10-04'
WHERE assignment_id IN (2, 55, 145, 203);

SELECT loan_id, COUNT(*) AS active_rows
FROM loan_assignments
WHERE unassigned_date IS NULL
GROUP BY loan_id
HAVING COUNT(*) > 1;

COMMIT;`,
        stateQuery: `SELECT assignment_id, loan_id, collector_id, assigned_date, unassigned_date FROM loan_assignments`,
        altSolutions: [
          `SELECT * FROM loan_assignments WHERE loan_id IN (3, 85, 249, 331) AND unassigned_date IS NULL; BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE unassigned_date IS NULL AND assigned_date < '2026-10-05' AND loan_id IN (SELECT loan_id FROM loan_assignments WHERE unassigned_date IS NULL GROUP BY loan_id HAVING COUNT(*) > 1); SELECT COUNT(*) FROM loan_assignments WHERE loan_id IN (3, 85, 249, 331) AND unassigned_date IS NULL; COMMIT;`,
          `SELECT assignment_id, loan_id FROM loan_assignments WHERE unassigned_date IS NULL AND loan_id IN (3, 85, 249, 331); BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE assignment_id = 2; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE assignment_id = 55; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE assignment_id = 145; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE assignment_id = 203; SELECT loan_id, COUNT(*) FROM loan_assignments WHERE unassigned_date IS NULL GROUP BY loan_id HAVING COUNT(*) > 1; COMMIT;`
        ],
        requires: [
          { re: /\bSELECT\b[^;]*\bFROM\s+loan_assignments\b[^;]*;[\s\S]*\bBEGIN\b/i, msg: 'Fixed, but nobody saw the rows first. Add a SELECT from <code>loan_assignments</code> above <code>BEGIN</code>.' },
          { re: /\bBEGIN\b[\s\S]*\bUPDATE\b/i, msg: 'The UPDATE ran without a way back. Put <code>BEGIN</code> before it.' },
          { re: /\bUPDATE\b[^;]*\bWHERE\b/i, msg: 'Add a <code>WHERE</code> to the UPDATE, so you touch only those rows.' },
          { re: /\bUPDATE\b[\s\S]*;\s*SELECT\b[^;]*\bFROM\s+loan_assignments\b[^;]*;[\s\S]*\bCOMMIT\b/i, msg: 'Now check it: a SELECT from <code>loan_assignments</code> after the UPDATE, and <code>COMMIT</code> at the end.' }
        ],
        wrong: [
          `SELECT * FROM loan_assignments WHERE unassigned_date IS NULL; BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE assignment_id IN (332, 333, 334, 335); SELECT COUNT(*) FROM loan_assignments WHERE unassigned_date IS NULL; COMMIT;`,
          `SELECT * FROM loan_assignments WHERE unassigned_date IS NULL; BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE unassigned_date IS NULL; SELECT COUNT(*) FROM loan_assignments WHERE unassigned_date IS NULL; COMMIT;`,
          `SELECT * FROM loan_assignments WHERE unassigned_date IS NULL; BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-05' WHERE assignment_id IN (2, 55, 145, 203); SELECT COUNT(*) FROM loan_assignments WHERE unassigned_date IS NULL; COMMIT;`,
          `SELECT * FROM loan_assignments WHERE unassigned_date IS NULL; BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE assignment_id IN (2, 55, 145, 203); SELECT COUNT(*) FROM loan_assignments WHERE unassigned_date IS NULL; ROLLBACK;`,
          `UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE assignment_id IN (2, 55, 145, 203);`,
          `SELECT * FROM loan_assignments WHERE unassigned_date IS NULL; BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-04' WHERE loan_id IN (3, 85, 249, 331) AND unassigned_date IS NULL; SELECT COUNT(*) FROM loan_assignments WHERE unassigned_date IS NULL; COMMIT;`
        ],
        win: `One collector per loan again. You're not the new one anymore.`
      },
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
