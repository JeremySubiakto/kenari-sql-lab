/* Level 6: bugs that raise no error. Most missions hand the learner a colleague's query to repair. */
(function (root) {
  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 6,
    title: "Debug a Colleague's Query",
    rank: 'Bug Hunter',
    tagline: 'No error message. Wrong answer anyway.',
    goal: 'Fix queries that run fine and give the wrong number.',
    terms: {
      'precedence': 'The order in which SQL applies AND and OR when there are no brackets.',
      'bare column': 'A column in SELECT that is not in GROUP BY and not inside SUM, COUNT or a similar function.'
    },
    lessons: [
      {
        id: '6.1',
        type: 'fix',
        title: 'On-time loans on the overdue list',
        from: 'Dimas, Portfolio Analyst',
        teach: `<p><code>AND</code> runs before <code>OR</code>. That order is called [[precedence]]. So <code>team = 'Field' OR team = 'Agency' AND branch_id = 1</code> means everybody in Field, plus Agency in branch 1. Put brackets around the <code>OR</code>.</p>`,
        ex: [
          [`SELECT collector_name, team, branch_id`, `Show each collector's name, team and branch`],
          [`FROM collectors`, `from the collectors table,`],
          [`WHERE (team = 'Field' OR team = 'Agency')`, `keeping people in Field or Agency`],
          [`  AND branch_id = 1;`, `who also sit in branch 1.`]
        ],
        task: 'My list of KTA and KKB loans over 90 [[DPD]], any status, goes to the field team today. Most of it is people who pay on time. Fix my query, please, and keep the four columns.',
        starter: `SELECT loan_id, product, dpd, outstanding
FROM loans
WHERE product = 'KTA' OR product = 'KKB' AND dpd > 90;`,
        solution: `SELECT loan_id, product, dpd, outstanding
FROM loans
WHERE (product = 'KTA' OR product = 'KKB')
  AND dpd > 90;`,
        altSolutions: [
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE product IN ('KTA', 'KKB') AND dpd > 90;`,
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE (product = 'KTA' AND dpd > 90) OR (product = 'KKB' AND dpd > 90);`,
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE dpd > 90 AND (product = 'KKB' OR product = 'KTA');`
        ],
        wrong: [
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE product = 'KTA' OR product = 'KKB' AND dpd > 90;`,
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE (product = 'KTA' OR product = 'KKB' AND dpd > 90);`,
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE product = 'KTA' AND dpd > 90 OR product = 'KKB';`,
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE product = 'KTA' AND product = 'KKB' AND dpd > 90;`,
          `SELECT loan_id, product, dpd, outstanding FROM loans WHERE (product = 'KTA' OR product = 'KKB') AND dpd > 90 AND status <> 'Written Off';`
        ],
        traps: [
          { re: /'KTA'\s+OR\s+(l\.)?product\s*=\s*'KKB'\s+AND/i, msg: `The <code>AND</code> still belongs to the KKB test only. Close the bracket right after <code>'KKB'</code>, so the two product tests sit together.` },
          { re: /dpd\s*>\s*90\s+OR\b/i, msg: 'The 90-day test now covers KTA only, so every KKB loan gets through. Keep one <code>dpd</code> test, outside the brackets around both products.' },
          { re: /'KTA'\s+AND\s+(l\.)?product\s*=\s*'KKB'/i, msg: `One loan can't be KTA and KKB at the same time, so nothing matches. Put <code>OR</code> between them, inside brackets.` },
          { re: /\bstatus\b/i, msg: 'Every status belongs on this list, written-off loans too. Take the <code>status</code> filter out.' }
        ],
        requires: [
          { re: /^(?![\s\S]*\bdpd\s*>=\s*90\b)/i, msg: 'The rows match only because no loan is at exactly 90 today. Over 90 starts at 91, so write <code>dpd &gt; 90</code>.' }
        ],
        hints: ['Run it and read the <code>dpd</code> column. There are KTA loans with 0.', '<code>AND</code> runs first, so <code>dpd &gt; 90</code> only counts for KKB. Every KTA loan gets through.', `<code>WHERE (product = 'KTA' OR product = 'KKB') AND dpd &gt; 90</code>`],
        win: `Good. Now they only drive to people who don't pay.`,
        pattern: { sql: `WHERE (col_a = 'a' OR col_a = 'b')\n  AND other_col > 90`, note: 'Brackets around OR when it sits beside AND' }
      },
      {
        id: '6.2',
        type: 'fix',
        title: 'A total bigger than the whole book',
        from: 'Sari, Digital Collection',
        teach: `<p>A loan with nine payments becomes nine rows after the join, and <code>SUM</code> adds its balance nine times. That's [[fan-out]].</p>[[demo:fanout]]<p>If a table only decides which loans count, don't join it. Use <code>IN</code> and a subquery.</p>`,
        ex: [
          [`SELECT SUM(l.outstanding) AS total_outstanding`, `Add up the balance, once per loan,`],
          [`FROM loans l`, `from the loans table,`],
          [`WHERE l.loan_id IN (`, `keeping only loans found in`],
          [`  SELECT a.loan_id`, `the list of loan IDs`],
          [`  FROM collection_activities a`, `in collection activities`],
          [`  WHERE a.activity_type = 'Visit');`, `that had a visit.`]
        ],
        task: 'How much is still owed on loans with at least one <code>Mobile</code> payment, any status? I get Rp 91 billion, and all our loans together are only Rp 34.7 billion. Count each loan once. One row, <code>total_outstanding</code>.',
        starter: `SELECT SUM(l.outstanding) AS total_outstanding
FROM loans l
JOIN payments p
  ON p.loan_id = l.loan_id
WHERE p.channel = 'Mobile';`,
        solution: `SELECT SUM(l.outstanding) AS total_outstanding
FROM loans l
WHERE l.loan_id IN (
  SELECT p.loan_id
  FROM payments p
  WHERE p.channel = 'Mobile'
);`,
        altSolutions: [
          `SELECT SUM(l.outstanding) AS total_outstanding FROM loans l WHERE EXISTS (SELECT 1 FROM payments p WHERE p.loan_id = l.loan_id AND p.channel = 'Mobile');`,
          `SELECT SUM(outstanding) AS total_outstanding FROM (SELECT DISTINCT l.loan_id, l.outstanding FROM loans l JOIN payments p ON p.loan_id = l.loan_id WHERE p.channel = 'Mobile');`,
          `WITH mobile_loans AS (SELECT DISTINCT loan_id FROM payments WHERE channel = 'Mobile') SELECT SUM(l.outstanding) AS total_outstanding FROM loans l JOIN mobile_loans m ON m.loan_id = l.loan_id;`,
          `SELECT SUM(l.outstanding) AS total_outstanding FROM loans l JOIN (SELECT loan_id FROM payments WHERE channel = 'Mobile' GROUP BY loan_id) m ON m.loan_id = l.loan_id;`
        ],
        wrong: [
          `SELECT SUM(l.outstanding) AS total_outstanding FROM loans l JOIN payments p ON p.loan_id = l.loan_id WHERE p.channel = 'Mobile';`,
          `SELECT SUM(DISTINCT l.outstanding) AS total_outstanding FROM loans l JOIN payments p ON p.loan_id = l.loan_id WHERE p.channel = 'Mobile';`,
          `SELECT SUM(outstanding) AS total_outstanding FROM loans WHERE loan_id IN (SELECT loan_id FROM payments);`,
          `SELECT SUM(outstanding) AS total_outstanding FROM loans;`
        ],
        traps: [
          { re: /^(?![\s\S]*'Mobile')/i, msg: `The <code>'Mobile'</code> filter is gone. Only loans with at least one Mobile payment count.` },
          { re: /SUM\s*\(\s*DISTINCT/i, msg: '<code>SUM(DISTINCT ...)</code> adds each amount once, so two loans with the same balance count as one. Keep one row per loan with <code>IN</code> or <code>EXISTS</code>.' },
          { re: /\bJOIN\s+payments\b(?![\s\S]*\bDISTINCT\b)(?![\s\S]*\bGROUP\s+BY\b)/i, msg: 'The join to <code>payments</code> still repeats every loan. Compare your total with Rp 34.7 billion, all loans together.' }
        ],
        hints: ['Change the first line to <code>SELECT l.loan_id, l.outstanding</code> and run it. The same loan comes back again and again.', 'Nothing from <code>payments</code> is in the answer. It only decides which loans count, so it can go into a subquery.', `Delete the join and write <code>WHERE l.loan_id IN (SELECT p.loan_id FROM payments p WHERE p.channel = 'Mobile')</code>`],
        win: 'Rp 31.1 billion. The 91 was already on a slide.',
        pattern: { sql: `SELECT SUM(l.amount) AS total\nFROM parent l\nWHERE l.id IN (\n  SELECT c.parent_id\n  FROM child c\n);`, note: 'Use a table with many matching rows as a filter, without repeating rows' }
      },
      {
        id: '6.3',
        type: 'fix',
        title: 'Counted activities, wanted loans',
        from: 'Fitri, Desk Call lead',
        teach: `<p>One row in <code>collection_activities</code> is one contact. That's its [[grain]]. So <code>COUNT(*)</code> counts contacts, and a loan called five times counts as five. <code>COUNT(DISTINCT loan_id)</code> counts it once.</p>`,
        ex: [
          [`SELECT channel,`, `Show each payment channel,`],
          [`  COUNT(*) AS payment_rows,`, `how many payment rows it has,`],
          [`  COUNT(DISTINCT loan_id) AS loans_paying`, `and how many different loans those rows belong to,`],
          [`FROM payments`, `from the payments table,`],
          [`WHERE payment_date BETWEEN '2026-09-01' AND '2026-09-30'`, `counting only September 2026,`],
          [`GROUP BY channel;`, `with one row per channel.`]
        ],
        task: 'How many different loans did each Desk Call collector work in October 2026? My numbers are too high, I think they count every contact. Only people with activity in October. <code>collector_name</code> and <code>loans_worked</code>.',
        starter: `SELECT k.collector_name, COUNT(*) AS loans_worked
FROM collection_activities a
JOIN collectors k
  ON k.collector_id = a.collector_id
WHERE k.team = 'Desk Call'
  AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31'
GROUP BY k.collector_id, k.collector_name;`,
        solution: `SELECT k.collector_name, COUNT(DISTINCT a.loan_id) AS loans_worked
FROM collection_activities a
JOIN collectors k
  ON k.collector_id = a.collector_id
WHERE k.team = 'Desk Call'
  AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31'
GROUP BY k.collector_id, k.collector_name;`,
        altSolutions: [
          `SELECT collector_name, COUNT(*) AS loans_worked FROM (SELECT DISTINCT k.collector_name, a.loan_id FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Desk Call' AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31') GROUP BY collector_name;`,
          `SELECT k.collector_name, COUNT(DISTINCT a.loan_id) AS loans_worked FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Desk Call' AND a.activity_date >= '2026-10-01' GROUP BY k.collector_id, k.collector_name;`
        ],
        wrong: [
          `SELECT k.collector_name, COUNT(a.loan_id) AS loans_worked FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Desk Call' AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31' GROUP BY k.collector_name;`,
          `SELECT k.collector_name, COUNT(DISTINCT a.activity_id) AS loans_worked FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Desk Call' AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31' GROUP BY k.collector_name;`,
          `SELECT k.collector_name, COUNT(DISTINCT a.loan_id) AS loans_worked FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Desk Call' GROUP BY k.collector_name;`,
          `SELECT DISTINCT k.collector_name, COUNT(*) AS loans_worked FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Desk Call' AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31' GROUP BY k.collector_name;`,
          `SELECT k.collector_name, COUNT(DISTINCT a.loan_id) AS loans_worked FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Desk Call' AND a.activity_type = 'Call' AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31' GROUP BY k.collector_id, k.collector_name;`,
          `SELECT k.collector_name, COUNT(DISTINCT a.loan_id) AS loans_worked FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id AND a.activity_date BETWEEN '2026-10-01' AND '2026-10-31' WHERE k.team = 'Desk Call' GROUP BY k.collector_id, k.collector_name;`
        ],
        traps: [
          { re: /\bLEFT\s+JOIN\b/i, msg: 'Only people with activity in October belong here, so the plain <code>JOIN</code> is right.' },
          { re: /activity_type\s*=/i, msg: 'WhatsApp and letters count as work too. Take the <code>activity_type</code> filter out.' },
          { re: /^(?![\s\S]*\bDISTINCT\b)[\s\S]*COUNT\s*\(\s*\*\s*\)/i, msg: '<code>COUNT(*)</code> counts rows, and one row is one contact. Fitri wants different loans.' },
          { re: /COUNT\s*\(\s*a\.loan_id\s*\)|COUNT\s*\(\s*loan_id\s*\)/i, msg: '<code>COUNT(a.loan_id)</code> still counts every row with a loan ID. Put <code>DISTINCT</code> inside the brackets.' },
          { re: /DISTINCT\s+(a\.)?activity_id/i, msg: 'Every activity has its own ID, so this still counts every contact. Count different <code>loan_id</code> values.' },
          { re: /^(?![\s\S]*2026-10)/i, msg: 'The October filter is gone, so this counts the whole year. Put the date test back.' },
          { re: /SELECT\s+DISTINCT[\s\S]*COUNT\s*\(\s*\*\s*\)/i, msg: `<code>SELECT DISTINCT</code> works after the counting, so the counts don't change. Put <code>DISTINCT</code> inside <code>COUNT( )</code>.` }
        ],
        hints: ['What is one row of <code>collection_activities</code>? A contact. Fitri wants loans.', 'Only the <code>COUNT</code> has to change. The join and the filters are fine.', '<code>COUNT(DISTINCT a.loan_id) AS loans_worked</code>'],
        win: `Ketut goes from 16 to 7. He won't like this.`,
        pattern: { sql: `SELECT group_col, COUNT(DISTINCT id_col) AS things\nFROM table_name\nGROUP BY group_col;`, note: 'Count different things, not rows' }
      },
      {
        id: '6.4',
        type: 'fix',
        title: 'The collectors who vanished',
        from: 'Yusuf, Field team lead',
        teach: '<p>A <code>LEFT JOIN</code> fills unmatched rows with [[NULL]]. A date test in <code>WHERE</code> then removes them, because NULL is in no range.</p>[[demo:join-left]]<p>Test the joined table in <code>ON</code>, the first one in <code>WHERE</code>. An <code>IS NULL</code> for missing rows stays in <code>WHERE</code>.</p>',
        ex: [
          [`SELECT k.collector_name, COUNT(g.assignment_id) AS new_loans`, `Show each collector's name and new loan count`],
          [`FROM collectors k`, `starting from all collectors,`],
          [`LEFT JOIN loan_assignments g ON g.collector_id = k.collector_id`, `attaching their assignments, if any,`],
          [`  AND g.assigned_date >= '2026-07-01'`, `but matching only assignments from July 2026 onward,`],
          [`WHERE k.team = 'Agency'`, `for Agency people,`],
          [`GROUP BY k.collector_id, k.collector_name;`, `with one row per collector.`]
        ],
        task: 'Who did nothing last week? I have 13 people in Field and my list shows 8. Every Field collector with their number of activities from 25 to 31 October 2026, zeros included. <code>collector_name</code> and <code>activities</code>.',
        starter: `SELECT k.collector_name, COUNT(a.activity_id) AS activities
FROM collectors k
LEFT JOIN collection_activities a
  ON a.collector_id = k.collector_id
WHERE k.team = 'Field'
  AND a.activity_date BETWEEN '2026-10-25' AND '2026-10-31'
GROUP BY k.collector_id, k.collector_name;`,
        solution: `SELECT k.collector_name, COUNT(a.activity_id) AS activities
FROM collectors k
LEFT JOIN collection_activities a
  ON a.collector_id = k.collector_id
  AND a.activity_date BETWEEN '2026-10-25' AND '2026-10-31'
WHERE k.team = 'Field'
GROUP BY k.collector_id, k.collector_name;`,
        altSolutions: [
          `SELECT k.collector_name, (SELECT COUNT(*) FROM collection_activities a WHERE a.collector_id = k.collector_id AND a.activity_date BETWEEN '2026-10-25' AND '2026-10-31') AS activities FROM collectors k WHERE k.team = 'Field';`,
          `WITH last_week AS (SELECT * FROM collection_activities WHERE activity_date BETWEEN '2026-10-25' AND '2026-10-31') SELECT k.collector_name, COUNT(a.activity_id) AS activities FROM collectors k LEFT JOIN last_week a ON a.collector_id = k.collector_id WHERE k.team = 'Field' GROUP BY k.collector_id, k.collector_name;`,
          `SELECT k.collector_name, SUM(CASE WHEN a.activity_date BETWEEN '2026-10-25' AND '2026-10-31' THEN 1 ELSE 0 END) AS activities FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id WHERE k.team = 'Field' GROUP BY k.collector_id, k.collector_name;`,
          `SELECT k.collector_name, COUNT(a.activity_id) AS activities FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id AND a.activity_date >= '2026-10-25' AND a.activity_date <= '2026-10-31' WHERE k.team = 'Field' GROUP BY k.collector_name;`
        ],
        wrong: [
          `SELECT k.collector_name, COUNT(*) AS activities FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id AND a.activity_date BETWEEN '2026-10-25' AND '2026-10-31' WHERE k.team = 'Field' GROUP BY k.collector_id, k.collector_name;`,
          `SELECT k.collector_name, COUNT(a.activity_id) AS activities FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id WHERE k.team = 'Field' AND (a.activity_date BETWEEN '2026-10-25' AND '2026-10-31' OR a.activity_id IS NULL) GROUP BY k.collector_id, k.collector_name;`,
          `SELECT k.collector_name, COUNT(a.activity_id) AS activities FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id WHERE k.team = 'Field' AND (a.activity_date BETWEEN '2026-10-25' AND '2026-10-31' OR a.activity_date IS NULL) GROUP BY k.collector_id, k.collector_name;`,
          `SELECT k.collector_name, COUNT(a.activity_id) AS activities FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id AND k.team = 'Field' AND a.activity_date BETWEEN '2026-10-25' AND '2026-10-31' GROUP BY k.collector_id, k.collector_name;`,
          `SELECT k.collector_name, COUNT(a.activity_id) AS activities FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id WHERE k.team = 'Field' GROUP BY k.collector_id, k.collector_name;`
        ],
        traps: [
          { re: /\bWHERE\b[\s\S]*\bactivity_date\s+(BETWEEN|>=|>|<=|<)/i, msg: 'The date test is still in <code>WHERE</code>, so people with nothing in that week are thrown out. Move it up into <code>ON</code>.' },
          { re: /^(?![\s\S]*activity_date)/i, msg: 'The date test is gone, so this counts the whole year. Put it in <code>ON</code>.' },
          { re: /a\.activity_id\s+IS\s+NULL|a\.activity_date\s+IS\s+NULL/i, msg: 'This keeps people with no activity ever, but loses those who only worked in other weeks, like Maria Setiawan. Move the date test into <code>ON</code>.' },
          { re: /\bON\b(?:(?!\bWHERE\b)[\s\S])*k\.team\s*=\s*'Field'/i, msg: `With the team test in <code>ON</code>, all 33 collectors come back. It's about the first table, so keep it in <code>WHERE</code>.` }
        ],
        hints: ['Run it and count the names. Five of the 13 are missing, and the <code>WHERE</code> removed them.', 'Four of them have no activity at all, so their date is NULL. Maria Setiawan only worked in other weeks.', `Move <code>AND a.activity_date BETWEEN '2026-10-25' AND '2026-10-31'</code> up into the <code>ON</code>. <code>WHERE k.team = 'Field'</code> stays.`],
        win: `One of those zeros is me. Let's keep that between us.`,
        pattern: { sql: `SELECT l.name, COUNT(r.id) AS matches\nFROM left_table l\nLEFT JOIN right_table r\n  ON r.left_id = l.id\n  AND r.some_date >= '2026-10-01'\nWHERE l.team = 'Field'\nGROUP BY l.id, l.name;`, note: 'Test the joined table in ON, the first table in WHERE. IS NULL for rows with no match stays in WHERE.' }
      },
      {
        id: '6.5',
        type: 'fix',
        title: 'NOT IN returned nothing',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: '<p>One <code>NULL</code> in a <code>NOT IN</code> list and no row passes. You get no error, only an empty result. Take the NULLs out with <code>IS NOT NULL</code>, or use <code>NOT EXISTS</code>.</p>',
        ex: [
          [`SELECT collector_name, team`, `Show each person's name and team`],
          [`FROM collectors`, `from the collectors table,`],
          [`WHERE team = 'Agency'`, `keeping Agency staff`],
          [`  AND collector_id NOT IN (`, `whose ID is not in`],
          [`    SELECT supervisor_id`, `the list of bosses`],
          [`    FROM collectors`, `from the same table,`],
          [`    WHERE supervisor_id IS NOT NULL);`, `with the empty boss entry removed first.`]
        ],
        task: 'Who has logged nothing at all? My query says nobody, and I already told my boss everyone is working. Please fix it. <code>collector_id</code>, <code>collector_name</code>, <code>team</code>.',
        starter: `SELECT collector_id, collector_name, team
FROM collectors
WHERE collector_id NOT IN (
  SELECT collector_id
  FROM collection_activities
);`,
        solution: `SELECT k.collector_id, k.collector_name, k.team
FROM collectors k
WHERE NOT EXISTS (
  SELECT 1
  FROM collection_activities a
  WHERE a.collector_id = k.collector_id
);`,
        altSolutions: [
          `SELECT collector_id, collector_name, team FROM collectors WHERE collector_id NOT IN (SELECT collector_id FROM collection_activities WHERE collector_id IS NOT NULL);`,
          `SELECT k.collector_id, k.collector_name, k.team FROM collectors k LEFT JOIN collection_activities a ON a.collector_id = k.collector_id WHERE a.activity_id IS NULL;`,
          `SELECT collector_id, collector_name, team FROM collectors WHERE collector_id NOT IN (SELECT collector_id FROM collection_activities WHERE activity_type <> 'Auto SMS');`,
          `SELECT collector_id, collector_name, team FROM collectors k WHERE NOT EXISTS (SELECT 1 FROM collection_activities a WHERE a.collector_id = k.collector_id);`,
          `SELECT collector_id, collector_name, team FROM collectors WHERE NOT EXISTS (SELECT 1 FROM collection_activities a WHERE a.collector_id = collectors.collector_id);`
        ],
        wrong: [
          `SELECT collector_id, collector_name, team FROM collectors WHERE collector_id NOT IN (SELECT collector_id FROM collection_activities);`,
          `SELECT collector_id, collector_name, team FROM collectors WHERE collector_id NOT IN (SELECT collector_id FROM collection_activities WHERE activity_type = 'Visit');`,
          `SELECT collector_id, collector_name, team FROM collectors WHERE collector_id IN (SELECT collector_id FROM collection_activities WHERE collector_id IS NOT NULL);`,
          `SELECT collector_id, collector_name, team FROM collectors WHERE collector_id NOT IN (SELECT collector_id FROM collection_activities WHERE collector_id IS NULL);`,
          `SELECT collector_id, collector_name, team FROM collectors WHERE NOT EXISTS (SELECT 1 FROM collection_activities a WHERE a.collector_id = collector_id);`
        ],
        traps: [
          { re: /^(?![\s\S]*\bNOT\s+(IN|EXISTS)\b)[\s\S]*\bIN\s*\(/i, msg: 'Without <code>NOT</code>, this lists the people who do have activity. Put it back.' },
          { re: /NOT\s+IN\s*\(\s*SELECT\b(?![\s\S]*\bIS\s+NOT\s+NULL\b)(?![\s\S]*<>)(?![\s\S]*activity_type\s*=)/i, msg: 'The list still has NULLs in it, from Auto SMS rows with no collector. Filter them out, or use <code>NOT EXISTS</code>.' },
          { re: /WHERE\s+(a\.)?activity_type\s*=/i, msg: 'This list has only one activity type, so people who logged other types look idle. Keep every type and take out the NULLs.' },
          { re: /a\.collector_id\s*=\s*collector_id\b|(^|[^.\w])collector_id\s*=\s*a\.collector_id\b/i, msg: 'Here <code>collector_id</code> means the activity table again, so each row matches itself. Write <code>FROM collectors k</code> and <code>k.collector_id</code>.' }
        ],
        hints: ['Look at <code>collector_id</code> in <code>collection_activities</code>. Auto SMS rows have none, so the list has NULLs in it.', 'One more line inside the subquery: <code>WHERE collector_id IS NOT NULL</code>', 'Or: <code>FROM collectors k WHERE NOT EXISTS (SELECT 1 FROM collection_activities a WHERE a.collector_id = k.collector_id)</code>'],
        win: 'Oh. Then I have to call my boss back.',
        pattern: { sql: `SELECT t.id\nFROM table_a t\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM table_b b\n  WHERE b.a_id = t.id\n);`, note: 'Rows with no match, safe from NULLs' }
      },
      {
        id: '6.6',
        type: 'fix',
        title: 'Jakarta, four times',
        from: 'Dimas, Portfolio Analyst',
        teach: `<p>In this database, <code>'Jakarta'</code>, <code>'JAKARTA'</code> and <code>'Jakarta '</code> with a space at the end are three different cities. <code>TRIM</code> cuts the spaces at both ends, <code>UPPER</code> makes capitals. Group by the cleaned text. <code>LENGTH</code> counts characters, so it shows a hidden space.</p>`,
        other: 'SQL Server often treats these spellings as equal. In <code>GROUP BY</code>, SQL Server and older Oracle need the full <code>UPPER(TRIM(city))</code>.',
        ex: [
          [`SELECT DISTINCT city,`, `Show each different spelling of the city,`],
          [`  LENGTH(city) AS characters,`, `how many characters it has,`],
          [`  UPPER(TRIM(city)) AS clean_city`, `and its cleaned version,`],
          [`FROM customers`, `from the customers table,`],
          [`WHERE UPPER(TRIM(city)) = 'SEMARANG';`, `for Semarang only.`]
        ],
        task: 'Jakarta is in my report four times. How many customers do we have per city, one row for each? <code>clean_city</code> in capitals, and <code>customers</code>.',
        starter: `SELECT city, COUNT(*) AS customers
FROM customers
GROUP BY city
ORDER BY city;`,
        ci: true,
        solution: `SELECT UPPER(TRIM(city)) AS clean_city, COUNT(*) AS customers
FROM customers
GROUP BY clean_city
ORDER BY clean_city;`,
        altSolutions: [
          `SELECT UPPER(TRIM(city)) AS clean_city, COUNT(*) AS customers FROM customers GROUP BY UPPER(TRIM(city));`,
          `SELECT UPPER(TRIM(city)) AS clean_city, COUNT(*) AS customers FROM customers GROUP BY 1;`,
          `SELECT TRIM(UPPER(city)) AS clean_city, COUNT(*) AS customers FROM customers GROUP BY TRIM(UPPER(city));`,
          `WITH cleaned AS (SELECT UPPER(TRIM(city)) AS clean_city FROM customers) SELECT clean_city, COUNT(*) AS customers FROM cleaned GROUP BY clean_city;`
        ],
        wrong: [
          `SELECT city, COUNT(*) AS customers FROM customers GROUP BY city;`,
          `SELECT UPPER(TRIM(city)) AS city, COUNT(*) AS customers FROM customers GROUP BY city;`,
          `SELECT UPPER(city) AS clean_city, COUNT(*) AS customers FROM customers GROUP BY UPPER(city);`,
          `SELECT TRIM(city) AS clean_city, COUNT(*) AS customers FROM customers GROUP BY TRIM(city);`,
          `SELECT UPPER(TRIM(city)) AS clean_city, COUNT(*) AS customers FROM customers GROUP BY city;`,
          `SELECT LOWER(TRIM(city)) AS clean_city, COUNT(*) AS customers FROM customers GROUP BY 1;`
        ],
        requires: [
          { re: /\bUPPER\b/i, msg: 'The groups are right. The request wants capitals, so use <code>UPPER</code>.' }
        ],
        traps: [
          { re: /^(?![\s\S]*\b(UPPER|LOWER|TRIM)\b)/i, msg: 'Every spelling is still its own group. Clean the text with <code>UPPER</code> and <code>TRIM</code> before you group by it.' },
          { re: /AS\s+city\b[\s\S]*GROUP\s+BY\s+city\b/i, msg: 'The clean column has the same name as the raw one, and <code>GROUP BY city</code> takes the raw one. Call it <code>clean_city</code>.' },
          { re: /^(?![\s\S]*AS\s+city\b)[\s\S]*(UPPER|TRIM)\s*\([\s\S]*GROUP\s+BY\s+(c\.)?city\b/i, msg: 'You clean the text in <code>SELECT</code>, but <code>GROUP BY</code> still uses the raw <code>city</code>. Group by the clean version.' },
          { re: /^(?![\s\S]*\bTRIM\b)[\s\S]*\bUPPER\b/i, msg: 'The capitals are fine now. Spaces at the end still make extra groups, so add <code>TRIM</code>.' },
          { re: /^(?![\s\S]*\b(UPPER|LOWER)\b)[\s\S]*\bTRIM\b/i, msg: 'The spaces are fine now. Different capitals still make extra groups, so add <code>UPPER</code>.' }
        ],
        hints: [`Run it and look at the spellings. Some differ only by a space you can't see.`, 'You need both functions, one inside the other.', '<code>SELECT UPPER(TRIM(city)) AS clean_city</code>, then <code>GROUP BY clean_city</code>'],
        win: 'Thanks. Who types a space after a city?',
        pattern: { sql: `SELECT UPPER(TRIM(col_a)) AS clean_col, COUNT(*) AS n\nFROM table_name\nGROUP BY clean_col;`, note: 'Group messy text after cleaning it. SQL Server and older Oracle need the full UPPER(TRIM(col_a)) in GROUP BY.' }
      },
      {
        id: '6.7',
        type: 'fix',
        title: 'The date that sorts wrong',
        from: 'Dian, Finance',
        teach: `<p>Dates here are text, compared one character at a time. Between <code>'2026-10-31'</code> and <code>'2026-9-1'</code> the month decides, and <code>1</code> comes before <code>9</code>. So October counts as earlier. Type all ten characters: <code>'2026-09-01'</code>. The example shows 1 for true, 0 for false.</p>`,
        other: 'PostgreSQL, SQL Server and Oracle have real <code>DATE</code> columns, which compare as dates. This happens with dates stored as text.',
        ex: [
          [`SELECT '2026-10-31' < '2026-9-1' AS badly_typed,`, `Ask if 31 October is before a date typed with no zero,`],
          [`  '2026-10-31' < '2026-09-01' AS well_typed;`, `then ask the same about the date typed in full.`]
        ],
        task: `I'm closing August, and my query still gives me September and October. I need the cash per month, only payments before 1 September 2026. <code>pay_month</code> and <code>total_amount</code>.`,
        starter: `SELECT strftime('%Y-%m', payment_date) AS pay_month,
  SUM(amount) AS total_amount
FROM payments
WHERE payment_date < '2026-9-1'
GROUP BY pay_month
ORDER BY pay_month;`,
        solution: `SELECT strftime('%Y-%m', payment_date) AS pay_month,
  SUM(amount) AS total_amount
FROM payments
WHERE payment_date < '2026-09-01'
GROUP BY pay_month
ORDER BY pay_month;`,
        altSolutions: [
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE payment_date <= '2026-08-31' GROUP BY pay_month;`,
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE payment_date BETWEEN '2026-01-01' AND '2026-08-31' GROUP BY pay_month;`,
          `SELECT substr(payment_date, 1, 7) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE substr(payment_date, 1, 7) < '2026-09' GROUP BY pay_month;`,
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE payment_date < '2026-09' GROUP BY pay_month;`
        ],
        wrong: [
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE payment_date < '2026-9-1' GROUP BY pay_month;`,
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE payment_date < '2026-9-01' GROUP BY pay_month;`,
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE payment_date < '2026-09-1' GROUP BY pay_month;`,
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS total_amount FROM payments WHERE payment_date > '2026-9-1' GROUP BY pay_month;`
        ],
        traps: [
          { re: /'2026-9/, msg: 'The month still has no zero. Type all ten characters: <code>2026-09-01</code>.' },
          { re: /'2026-09-1'/, msg: 'The month is right. Now the day needs its zero too: <code>2026-09-01</code>.' }
        ],
        hints: ['Look at how the date in <code>WHERE</code> is typed.', 'Compare it with a date from the column, like <code>2026-08-15</code>. That one has more characters.', `<code>WHERE payment_date &lt; '2026-09-01'</code>`],
        win: 'It stops at August. Now I can close it.',
        pattern: { sql: `WHERE date_col >= '2026-09-01'\n  AND date_col < '2026-10-01'`, note: 'Always type dates in full, as YYYY-MM-DD' }
      },
      {
        id: '6.8',
        type: 'fix',
        title: 'Every percentage is zero',
        from: 'Rudi, Credit Risk',
        teach: '<p>A whole number divided by a whole number stays whole: <code>3 / 4</code> is 0, and 0 times 100 is still 0. SQL works from left to right, so start with a decimal. <code>100.0 * 3 / 4</code> is 75.0.</p>',
        other: 'SQL Server and PostgreSQL cut the decimals too. Oracle, MySQL and BigQuery keep them. <code>100.0</code> works everywhere.',
        ex: [
          [`SELECT employment,`, `Show each employment type`],
          [`  ROUND(100.0 * SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) AS no_phone_pct`, `and the percent of customers with no phone, to 1 decimal,`],
          [`FROM customers`, `from the customers table,`],
          [`GROUP BY employment;`, `with one row per type.`]
        ],
        task: 'My report says 0% of our loans are late. I wish. Per product, all statuses: the percent of loans with <code>dpd</code> above 0, 1 decimal. <code>product</code> and <code>overdue_pct</code>.',
        starter: `SELECT product,
  ROUND(SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*) * 100, 1) AS overdue_pct
FROM loans
GROUP BY product;`,
        solution: `SELECT product,
  ROUND(100.0 * SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS overdue_pct
FROM loans
GROUP BY product;`,
        altSolutions: [
          `SELECT product, ROUND(SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) AS overdue_pct FROM loans GROUP BY product;`,
          `SELECT product, ROUND(SUM(CASE WHEN dpd > 0 THEN 1.0 ELSE 0 END) / COUNT(*) * 100, 1) AS overdue_pct FROM loans GROUP BY product;`,
          `SELECT product, ROUND(CAST(SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) AS REAL) / COUNT(*) * 100, 1) AS overdue_pct FROM loans GROUP BY product;`,
          `SELECT product, ROUND(AVG(CASE WHEN dpd > 0 THEN 100.0 ELSE 0 END), 1) AS overdue_pct FROM loans GROUP BY product;`
        ],
        wrong: [
          `SELECT product, ROUND(SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*) * 100, 1) AS overdue_pct FROM loans GROUP BY product;`,
          `SELECT product, ROUND(SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*) * 100.0, 1) AS overdue_pct FROM loans GROUP BY product;`,
          `SELECT product, ROUND(100 * SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS overdue_pct FROM loans GROUP BY product;`,
          `SELECT product, ROUND(1.0 * SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*), 1) AS overdue_pct FROM loans GROUP BY product;`,
          `SELECT product, ROUND(100.0 * SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*), 0) AS overdue_pct FROM loans GROUP BY product;`
        ],
        traps: [
          { re: /\/\s*COUNT\s*\(\s*\*\s*\)\s*\*\s*100\.0/i, msg: 'The decimal comes too late. The division runs first and gives 0. Move <code>100.0 *</code> to the front.' },
          { re: /ROUND\s*\(\s*1\.0\s*\*/i, msg: 'That gives a fraction like 0.2. For a percent, multiply by <code>100.0</code>.' }
        ],
        hints: ['<code>SUM</code> gives a whole number here, and so does <code>COUNT(*)</code>. Dividing them cuts the decimals.', 'A decimal has to come in before the division.', '<code>ROUND(100.0 * SUM(CASE WHEN dpd &gt; 0 THEN 1 ELSE 0 END) / COUNT(*), 1)</code>'],
        win: 'KTA is at 28.5%. I liked the zero better.',
        pattern: { sql: `ROUND(100.0 * SUM(CASE WHEN test THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct`, note: 'A percentage that keeps its decimals' }
      },
      {
        id: '6.9',
        type: 'fix',
        title: 'The average of averages',
        from: 'Tari, Reporting analyst',
        teach: '<p>An average of percentages counts a small branch as much as a big one. For the whole bank, add up the overdue balance, add up the full balance, and divide once. The example makes the same mistake: the true average is 69,072,062.</p>',
        ex: [
          [`WITH product_avg AS (`, `Build a helper list`],
          [`  SELECT product, AVG(outstanding) AS avg_balance`, `of each product's average balance`],
          [`  FROM loans`, `from the loans table,`],
          [`  GROUP BY product`, `one row per product,`],
          [`)`, `and then`],
          [`SELECT ROUND(AVG(avg_balance)) AS avg_of_averages`, `take the average of those four averages`],
          [`FROM product_avg;`, `from the helper list.`]
        ],
        task: 'How much of our balance is overdue? I averaged the 12 branches and Finance sent it back. One row, <code>overall_overdue_pct</code>: balance with <code>dpd</code> above 0 as a percent of all balance, without <code>Written Off</code> loans, 2 decimals.',
        starter: `WITH branch_share AS (
  SELECT branch_id,
    100.0 * SUM(CASE WHEN dpd > 0 THEN outstanding ELSE 0 END) / SUM(outstanding) AS overdue_pct
  FROM loans
  WHERE status <> 'Written Off'
  GROUP BY branch_id
)
SELECT ROUND(AVG(overdue_pct), 2) AS overall_overdue_pct
FROM branch_share;`,
        solution: `SELECT ROUND(100.0 * SUM(CASE WHEN dpd > 0 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS overall_overdue_pct
FROM loans
WHERE status <> 'Written Off';`,
        altSolutions: [
          `WITH branch_totals AS (SELECT branch_id, SUM(CASE WHEN dpd > 0 THEN outstanding ELSE 0 END) AS overdue_balance, SUM(outstanding) AS total_outstanding FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT ROUND(100.0 * SUM(overdue_balance) / SUM(total_outstanding), 2) AS overall_overdue_pct FROM branch_totals;`,
          `SELECT ROUND(100.0 * SUM(CASE WHEN dpd <> 0 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS overall_overdue_pct FROM loans WHERE status <> 'Written Off';`,
          `SELECT ROUND(SUM(CASE WHEN dpd > 0 THEN outstanding ELSE 0 END) * 100.0 / SUM(outstanding), 2) AS overall_overdue_pct FROM loans WHERE status IN ('Active', 'Restructured');`
        ],
        wrong: [
          `WITH branch_share AS (SELECT branch_id, 100.0 * SUM(CASE WHEN dpd > 0 THEN outstanding ELSE 0 END) / SUM(outstanding) AS overdue_pct FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT ROUND(AVG(overdue_pct), 2) AS overall_overdue_pct FROM branch_share;`,
          `SELECT ROUND(100.0 * SUM(CASE WHEN dpd > 0 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS overall_overdue_pct FROM loans;`,
          `SELECT ROUND(100.0 * SUM(CASE WHEN dpd > 0 THEN 1 ELSE 0 END) / COUNT(*), 2) AS overall_overdue_pct FROM loans WHERE status <> 'Written Off';`,
          `SELECT ROUND(AVG(CASE WHEN dpd > 0 THEN 100.0 ELSE 0 END), 2) AS overall_overdue_pct FROM loans WHERE status <> 'Written Off';`,
          `SELECT ROUND(100.0 * SUM(CASE WHEN dpd > 30 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS overall_overdue_pct FROM loans WHERE status <> 'Written Off';`,
          `SELECT ROUND(100.0 * SUM(CASE WHEN dpd > 0 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS overall_overdue_pct FROM loans WHERE status = 'Active';`
        ],
        traps: [
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: 'Written Off loans are still in the total. Leave them out with a <code>status</code> filter.' },
          { re: /\bAVG\s*\(/i, msg: `It's not the rounding. <code>AVG</code> is still in there. Divide one <code>SUM</code> by the other.` },
          { re: /COUNT\s*\(\s*\*\s*\)/i, msg: 'This counts loans. The question is about balance, so divide the overdue <code>outstanding</code> by all <code>outstanding</code>.' },
          { re: /dpd\s*(>\s*[1-9]|>=\s*[2-9])/i, msg: `It's not the rounding. Overdue starts at day 1, so test <code>dpd &gt; 0</code>.` },
          { re: /status\s*=\s*'Active'/i, msg: `It's not the rounding. Restructured loans still count, so leave out only <code>Written Off</code>.` }
        ],
        hints: ['<code>AVG(overdue_pct)</code> counts each branch once, whatever its size.', `You don't need the branch step. One division over all the loans is enough.`, 'From <code>loans</code>, same <code>WHERE</code>: <code>ROUND(100.0 * SUM(CASE WHEN dpd &gt; 0 THEN outstanding ELSE 0 END) / SUM(outstanding), 2)</code>'],
        win: 'So I was 0.06 off, and they noticed. Scary people.',
        pattern: { sql: `SELECT 100.0 * SUM(part) / SUM(whole) AS overall_pct\nFROM table_name;`, note: 'An overall ratio is total over total, never AVG of ratios' }
      },
      {
        id: '6.10',
        type: 'fix',
        title: 'The column left out of GROUP BY',
        from: 'Nadia, Credit Risk',
        teach: `<p>A column in <code>SELECT</code> that isn't in <code>GROUP BY</code> and isn't inside <code>SUM</code> or <code>COUNT</code> is a [[bare column]]. A group has many rows, so SQLite picks one value and says nothing. Put every plain column in <code>GROUP BY</code>.</p>`,
        other: `Oracle, SQL Server and BigQuery stop with an error here. PostgreSQL too, unless you group by the table's primary key.`,
        ex: [
          [`SELECT team, branch_id,`, `Show each team and branch`],
          [`  COUNT(*) AS people`, `with its number of people`],
          [`FROM collectors`, `from the collectors table,`],
          [`GROUP BY team, branch_id;`, `making one row for each team and branch pair.`]
        ],
        task: `My report says all 130 KTA loans are written off. If that's true, we can all go home. Number of loans and total balance per product and status, please: <code>product</code>, <code>status</code>, <code>loans</code>, <code>total_outstanding</code>.`,
        starter: `SELECT product, status,
  COUNT(*) AS loans,
  SUM(outstanding) AS total_outstanding
FROM loans
GROUP BY product;`,
        solution: `SELECT product, status,
  COUNT(*) AS loans,
  SUM(outstanding) AS total_outstanding
FROM loans
GROUP BY product, status;`,
        altSolutions: [
          `SELECT product, status, COUNT(*) AS loans, SUM(outstanding) AS total_outstanding FROM loans GROUP BY status, product;`,
          `SELECT product, status, COUNT(*) AS loans, SUM(outstanding) AS total_outstanding FROM loans GROUP BY 1, 2;`,
          `SELECT product, status, COUNT(loan_id) AS loans, SUM(outstanding) AS total_outstanding FROM loans GROUP BY product, status ORDER BY product, status;`
        ],
        wrong: [
          `SELECT product, status, COUNT(*) AS loans, SUM(outstanding) AS total_outstanding FROM loans GROUP BY product;`,
          `SELECT product, status, COUNT(*) AS loans, SUM(outstanding) AS total_outstanding FROM loans GROUP BY status;`,
          `SELECT product, MAX(status) AS status, COUNT(*) AS loans, SUM(outstanding) AS total_outstanding FROM loans GROUP BY product;`,
          `SELECT product, COUNT(*) AS loans, SUM(outstanding) AS total_outstanding FROM loans GROUP BY product;`
        ],
        traps: [
          { re: /^(?![\s\S]*\b(MAX|MIN)\s*\()[\s\S]*GROUP\s+BY\s+product\s*;?\s*$/i, msg: `<code>status</code> isn't in <code>GROUP BY</code> yet, so you still get one row per product, with a status SQLite picked.` },
          { re: /MAX\s*\(\s*status\s*\)|MIN\s*\(\s*status\s*\)/i, msg: '<code>MAX</code> or <code>MIN</code> still leaves one status per product. Put <code>status</code> in <code>GROUP BY</code> and every pair gets its own row.' },
          { re: /GROUP\s+BY\s+status\s*;?\s*$/i, msg: 'Now <code>product</code> is left out. Both plain columns go in <code>GROUP BY</code>.' }
        ],
        hints: ['Compare the plain columns in <code>SELECT</code> with the ones in <code>GROUP BY</code>.', '<code>status</code> is missing from <code>GROUP BY</code>.', '<code>GROUP BY product, status</code>'],
        win: 'Only six KTA loans, then. I can breathe again.',
        pattern: { sql: `SELECT col_a, col_b, COUNT(*) AS n\nFROM table_name\nGROUP BY col_a, col_b;`, note: 'Every plain SELECT column goes in GROUP BY' }
      },
      {
        id: '6.11',
        type: 'fix',
        title: 'A top 10 that is not the top 10',
        from: 'Fitri, Desk Call lead',
        teach: '<p>Without <code>ORDER BY</code>, a database returns rows in any order it likes. <code>LIMIT 10</code> then gives you the first ten it finds, not the biggest. Sort first. <code>LIMIT</code> cuts after that.</p>',
        other: 'SQL Server writes <code>SELECT TOP 10 ... ORDER BY ...</code>. Oracle writes <code>ORDER BY ... FETCH FIRST 10 ROWS ONLY</code>.',
        ex: [
          [`SELECT payment_id, loan_id, amount`, `Show each payment's ID, loan and amount`],
          [`FROM payments`, `from the payments table,`],
          [`WHERE payment_date >= '2026-10-01'`, `keeping October 2026 onward,`],
          [`ORDER BY amount DESC`, `sorted with the largest first,`],
          [`LIMIT 5;`, `then stop after the first 5.`]
        ],
        task: `I need the 10 biggest [[Kol 2]] loans for next week's calls. My top 10 has a loan of Rp 3 million in it. Biggest balance first: <code>loan_id</code>, <code>product</code>, <code>outstanding</code>, <code>dpd</code>.`,
        starter: `SELECT loan_id, product, outstanding, dpd
FROM loans
WHERE collectibility = 2
LIMIT 10;`,
        solution: `SELECT loan_id, product, outstanding, dpd
FROM loans
WHERE collectibility = 2
ORDER BY outstanding DESC
LIMIT 10;`,
        ordered: 'outstanding',
        altSolutions: [
          `SELECT loan_id, product, outstanding, dpd FROM loans WHERE collectibility = 2 ORDER BY 3 DESC LIMIT 10;`,
          `SELECT loan_id, product, outstanding, dpd FROM loans WHERE collectibility = 2 ORDER BY outstanding DESC, loan_id LIMIT 10;`,
          `WITH ranked AS (SELECT loan_id, product, outstanding, dpd, ROW_NUMBER() OVER (ORDER BY outstanding DESC) AS rn FROM loans WHERE collectibility = 2) SELECT loan_id, product, outstanding, dpd FROM ranked WHERE rn <= 10 ORDER BY outstanding DESC;`
        ],
        wrong: [
          `SELECT loan_id, product, outstanding, dpd FROM loans WHERE collectibility = 2 LIMIT 10;`,
          `SELECT loan_id, product, outstanding, dpd FROM loans WHERE collectibility = 2 ORDER BY outstanding LIMIT 10;`,
          `SELECT loan_id, product, outstanding, dpd FROM loans WHERE collectibility = 2 ORDER BY dpd DESC LIMIT 10;`,
          `SELECT loan_id, product, outstanding, dpd FROM loans WHERE collectibility = 2 ORDER BY outstanding DESC;`
        ],
        traps: [
          { re: /^(?![\s\S]*\bORDER\s+BY\b)/i, msg: `There's no <code>ORDER BY</code> yet, so <code>LIMIT</code> cuts an unsorted list.` },
          { re: /ORDER\s+BY\s+(outstanding|3)\s*(ASC\s*)?(\n|\s)*LIMIT/i, msg: `That's smallest first. Add <code>DESC</code>.` },
          { re: /^(?![\s\S]*\bLIMIT\b)/i, msg: 'The sort is right, but <code>LIMIT 10</code> is gone. Put it back on the last line.' },
          { re: /ORDER\s+BY\s+dpd/i, msg: 'This sorts by how late the loan is. Fitri wants the biggest balance, so sort by <code>outstanding</code>.' }
        ],
        hints: [`Run it and read the <code>outstanding</code> column. It isn't sorted.`, 'One line is missing between <code>WHERE</code> and <code>LIMIT</code>.', '<code>ORDER BY outstanding DESC</code>'],
        win: 'Much better. The KPR for Rp 300 million goes to my best caller.',
        pattern: { sql: `SELECT col_a, amount\nFROM table_name\nORDER BY amount DESC\nLIMIT 10;`, note: 'A real top 10 sorts first, then cuts' }
      },
      {
        id: '6.12',
        type: 'fix',
        title: 'The change that crosses loans',
        from: 'Nadia, Credit Risk',
        teach: `<p><code>LAG</code> reads the row before, even if that row is another loan. <code>PARTITION BY loan_id</code> gives every loan its own [[partition]]. Its first month then has nothing before it, so the change is NULL, and that's right.</p>`,
        ex: [
          [`SELECT s.loan_id, s.snapshot_month, s.dpd,`, `Show each loan, month and DPD,`],
          [`  LAG(s.dpd) OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS prior_dpd`, `plus its DPD one month earlier, starting fresh for each loan,`],
          [`FROM loan_snapshots s`, `from the snapshots,`],
          [`WHERE s.loan_id IN (75, 85)`, `for these two loans`],
          [`  AND s.snapshot_month >= '2026-08'`, `from August on,`],
          [`ORDER BY s.loan_id, s.snapshot_month;`, `sorted by loan and then by month.`]
        ],
        task: 'A balance should go down every month. I looked for the ones that went up and got 272. I want the real ones, each loan compared with its own previous month: <code>loan_id</code>, <code>snapshot_month</code>, <code>outstanding</code>, <code>change_from_prior</code>, biggest rise first.',
        starter: `WITH moves AS (
  SELECT s.loan_id, s.snapshot_month, s.outstanding,
    s.outstanding - LAG(s.outstanding) OVER (ORDER BY s.loan_id, s.snapshot_month) AS change_from_prior
  FROM loan_snapshots s
)
SELECT loan_id, snapshot_month, outstanding, change_from_prior
FROM moves
WHERE change_from_prior > 0
ORDER BY change_from_prior DESC;`,
        solution: `WITH moves AS (
  SELECT s.loan_id, s.snapshot_month, s.outstanding,
    s.outstanding - LAG(s.outstanding) OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS change_from_prior
  FROM loan_snapshots s
)
SELECT loan_id, snapshot_month, outstanding, change_from_prior
FROM moves
WHERE change_from_prior > 0
ORDER BY change_from_prior DESC;`,
        ordered: 'change_from_prior',
        altSolutions: [
          `SELECT s.loan_id, s.snapshot_month, s.outstanding, s.outstanding - prev.outstanding AS change_from_prior FROM loan_snapshots s JOIN loan_snapshots prev ON prev.loan_id = s.loan_id AND prev.snapshot_month = (SELECT MAX(x.snapshot_month) FROM loan_snapshots x WHERE x.loan_id = s.loan_id AND x.snapshot_month < s.snapshot_month) WHERE s.outstanding > prev.outstanding ORDER BY change_from_prior DESC;`,
          `SELECT * FROM (SELECT loan_id, snapshot_month, outstanding, outstanding - LAG(outstanding) OVER (PARTITION BY loan_id ORDER BY snapshot_month) AS change_from_prior FROM loan_snapshots) WHERE change_from_prior > 0 ORDER BY change_from_prior DESC;`
        ],
        wrong: [
          `WITH moves AS (SELECT s.loan_id, s.snapshot_month, s.outstanding, s.outstanding - LAG(s.outstanding) OVER (ORDER BY s.loan_id, s.snapshot_month) AS change_from_prior FROM loan_snapshots s) SELECT loan_id, snapshot_month, outstanding, change_from_prior FROM moves WHERE change_from_prior > 0 ORDER BY change_from_prior DESC;`,
          `WITH moves AS (SELECT s.loan_id, s.snapshot_month, s.outstanding, s.outstanding - LAG(s.outstanding) OVER (PARTITION BY s.snapshot_month ORDER BY s.loan_id) AS change_from_prior FROM loan_snapshots s) SELECT loan_id, snapshot_month, outstanding, change_from_prior FROM moves WHERE change_from_prior > 0 ORDER BY change_from_prior DESC;`,
          `WITH moves AS (SELECT s.loan_id, s.snapshot_month, s.outstanding, s.outstanding - LAG(s.outstanding) OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month DESC) AS change_from_prior FROM loan_snapshots s) SELECT loan_id, snapshot_month, outstanding, change_from_prior FROM moves WHERE change_from_prior > 0 ORDER BY change_from_prior DESC;`,
          `WITH moves AS (SELECT s.loan_id, s.snapshot_month, s.outstanding, s.outstanding - LAG(s.outstanding) OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS change_from_prior FROM loan_snapshots s) SELECT loan_id, snapshot_month, outstanding, change_from_prior FROM moves WHERE change_from_prior > 0 ORDER BY loan_id;`
        ],
        traps: [
          { re: /^(?![\s\S]*PARTITION\s+BY)[\s\S]*\bLAG\b/i, msg: '<code>LAG</code> still jumps from one loan to the next. Add <code>PARTITION BY s.loan_id</code> inside <code>OVER</code>, and sort by the month only.' },
          { re: /PARTITION\s+BY\s+(\w+\.)?snapshot_month/i, msg: 'This compares different loans in the same month. Partition by <code>loan_id</code>.' },
          { re: /OVER\s*\([^)]*snapshot_month\s+DESC/i, msg: 'With <code>DESC</code>, <code>LAG</code> reads the later month, so a falling balance looks like a rise. Take <code>DESC</code> out of <code>OVER</code>.' }
        ],
        hints: ['Look at the January rows. January is the first month, so there should be nothing to compare it with.', 'The fix is inside <code>OVER</code>. Each loan has to start fresh.', '<code>OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month)</code>'],
        win: `Only four, and all in October. I'll ask Finance.`,
        pattern: { sql: `LAG(col_a) OVER (PARTITION BY id_col ORDER BY date_col)`, note: 'Compare a row only with the row before it in its own group' }
      },
      {
        id: '6.13',
        type: 'quiz',
        title: 'Spot the bug: too much money',
        teach: '<p>When a total is too big, compare it with a [[control total]]. Then go through the joins and say what one row is after each of them.</p>',
        question: 'Budi wants the total outstanding per region. These regions add up to about Rp 310 billion, and all our loans together are Rp 34.7 billion. What is the bug?',
        code: `SELECT b.region, SUM(l.outstanding) AS total_outstanding
FROM loans l
JOIN branches b ON b.branch_id = l.branch_id
JOIN payments p ON p.loan_id = l.loan_id
GROUP BY b.region;`,
        showCodeResult: true,
        check: { sql: `SELECT (SELECT SUM(l.outstanding) FROM loans l JOIN branches b ON b.branch_id = l.branch_id JOIN payments p ON p.loan_id = l.loan_id) > (SELECT SUM(outstanding) FROM loans);`, equals: 1 },
        choices: [
          { t: 'The JOIN to payments repeats each loan once per payment.', correct: true, why: `Yes, that's fan-out. Nothing from <code>payments</code> is even used, so delete that join.` },
          { t: 'The JOIN to branches repeats each loan.', why: 'A loan has one branch, so this join keeps one row per loan.' },
          { t: 'GROUP BY needs to include branch_id as well.', why: 'That gives one row per branch, and Budi wants regions. Every loan would still be repeated.' },
          { t: 'SUM needs a decimal, like 100.0.', why: `That's for dividing whole numbers. Nothing is divided here.` }
        ],
        win: `Rp 310 billion out of 34.7. Without the payments join it's right.`
      },
      {
        id: '6.14',
        type: 'quiz',
        title: 'Spot the bug: missing branches',
        teach: `<p>Rows that are missing give a different clue. Count what you expect and what you got. If there's a <code>LEFT JOIN</code>, check which table the <code>WHERE</code> is testing.</p>`,
        question: 'Nia wants every branch with its number of Agency collectors, zeros included. We have 12 branches and only 3 came back. What is the fix?',
        code: `SELECT b.branch_name, COUNT(k.collector_id) AS agency_collectors
FROM branches b
LEFT JOIN collectors k ON k.branch_id = b.branch_id
WHERE k.team = 'Agency'
GROUP BY b.branch_name;`,
        showCodeResult: true,
        check: { sql: `SELECT COUNT(*) FROM (SELECT b.branch_name FROM branches b LEFT JOIN collectors k ON k.branch_id = b.branch_id WHERE k.team = 'Agency' GROUP BY b.branch_name);`, equals: 3 },
        choices: [
          { t: 'Move the team test from WHERE into the ON of the LEFT JOIN.', correct: true, why: 'Yes. In <code>ON</code> it decides which collectors match, and the other nine branches stay in the list with 0.' },
          { t: 'Change COUNT(k.collector_id) to COUNT(*).', why: 'The rows are already gone when <code>COUNT</code> runs. And <code>COUNT(*)</code> would show 1 for an empty branch.' },
          { t: 'Change LEFT JOIN to JOIN.', why: 'That drops the empty branches on purpose. The <code>LEFT JOIN</code> is right, the <code>WHERE</code> undoes it.' },
          { t: 'Add k.team to GROUP BY.', why: 'The <code>WHERE</code> still removes nine branches first, so you get the same 3 rows.' }
        ],
        win: 'Nine branches have no Agency people, and this list hides all nine.'
      },
      {
        id: '6.15',
        type: 'quiz',
        title: 'Spot the bug: the busiest collector',
        teach: `<p>A name next to a number looks like one fact, but the name may be a bare column. To test it, count that person alone. Add <code>WHERE k.collector_name = 'Wahyu Sinaga'</code> to this query and you get 101.</p>`,
        question: 'Putri reads this as "the busiest collector in each team, with their number of activities". Why is she wrong?',
        code: `SELECT k.team, k.collector_name, COUNT(*) AS activities
FROM collection_activities a
JOIN collectors k ON k.collector_id = a.collector_id
GROUP BY k.team
ORDER BY activities DESC;`,
        showCodeResult: true,
        check: { sql: `SELECT COUNT(*) FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE k.team = 'Field';`, equals: 906 },
        choices: [
          { t: 'The count is the whole team. The name is one person SQLite picked.', correct: true, why: 'Yes. It groups by team, so 906 is all of Field. The busiest Field collector logged 174. To find them, group by collector and rank.' },
          { t: 'ORDER BY should run before GROUP BY.', why: 'SQL always groups first and sorts after. The order is fine.' },
          { t: 'The JOIN to collectors repeats the activities.', why: 'An activity has at most one collector, so this join repeats nothing.' },
          { t: 'COUNT(*) should be COUNT(DISTINCT k.team).', why: 'That gives 1 for every team. The number is fine, the name is the problem.' }
        ],
        win: 'Wahyu Sinaga did 101 and would get the credit for 906.'
      },
      {
        id: '6.16',
        type: 'fix',
        checkpoint: true,
        title: 'Checkpoint: three bugs in one report',
        from: 'Citra, Head of Collection',
        teach: '<p>Check every query in the same order:</p><ul><li>Brackets around <code>OR</code></li><li>What one row is after each join</li><li>No <code>WHERE</code> test on the table after <code>LEFT JOIN</code>, except <code>IS NULL</code></li><li>No NULL in a <code>NOT IN</code> list</li><li>Text cleaned, dates with ten characters</li><li><code>100.0</code> first, total over total</li><li>Every plain column in <code>GROUP BY</code></li><li><code>ORDER BY</code> above <code>LIMIT</code></li><li>Total not above the control total</li></ul>',
        task: `My ten o'clock slide has three bugs. Per branch: overdue (<code>dpd</code> above 0) KTA and Kartu Kredit loans, any status, with activity since 1 October 2026. <code>branch_name</code>, <code>overdue_loans</code>, <code>overdue_balance</code>, <code>over_90_pct</code> (percent of them over 90 DPD, 1 decimal), biggest balance first.`,
        starter: `SELECT b.branch_name,
  COUNT(*) AS overdue_loans,
  SUM(l.outstanding) AS overdue_balance,
  ROUND(SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*) * 100, 1) AS over_90_pct
FROM loans l
JOIN branches b
  ON b.branch_id = l.branch_id
JOIN collection_activities a
  ON a.loan_id = l.loan_id
WHERE l.product = 'KTA' OR l.product = 'Kartu Kredit'
  AND l.dpd > 0
  AND a.activity_date >= '2026-10-01'
GROUP BY b.branch_name
ORDER BY overdue_balance DESC;`,
        solution: `SELECT b.branch_name,
  COUNT(*) AS overdue_loans,
  SUM(l.outstanding) AS overdue_balance,
  ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS over_90_pct
FROM loans l
JOIN branches b
  ON b.branch_id = l.branch_id
WHERE (l.product = 'KTA' OR l.product = 'Kartu Kredit')
  AND l.dpd > 0
  AND l.loan_id IN (
    SELECT a.loan_id
    FROM collection_activities a
    WHERE a.activity_date >= '2026-10-01'
  )
GROUP BY b.branch_name
ORDER BY overdue_balance DESC;`,
        ordered: 'overdue_balance',
        altSolutions: [
          `SELECT b.branch_name, COUNT(*) AS overdue_loans, SUM(l.outstanding) AS overdue_balance, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.product IN ('KTA', 'Kartu Kredit') AND l.dpd > 0 AND EXISTS (SELECT 1 FROM collection_activities a WHERE a.loan_id = l.loan_id AND a.activity_date >= '2026-10-01') GROUP BY b.branch_name ORDER BY overdue_balance DESC;`,
          `WITH contacted AS (SELECT DISTINCT loan_id FROM collection_activities WHERE activity_date >= '2026-10-01') SELECT b.branch_name, COUNT(*) AS overdue_loans, SUM(l.outstanding) AS overdue_balance, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id JOIN contacted c ON c.loan_id = l.loan_id WHERE (l.product = 'KTA' OR l.product = 'Kartu Kredit') AND l.dpd > 0 GROUP BY b.branch_name ORDER BY overdue_balance DESC;`,
          `SELECT b.branch_name, COUNT(*) AS overdue_loans, SUM(l.outstanding) AS overdue_balance, ROUND(SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id JOIN (SELECT loan_id FROM collection_activities WHERE activity_date >= '2026-10-01' GROUP BY loan_id) m ON m.loan_id = l.loan_id WHERE (l.product = 'KTA' OR l.product = 'Kartu Kredit') AND l.dpd > 0 GROUP BY b.branch_name ORDER BY 3 DESC;`
        ],
        wrong: [
          `SELECT b.branch_name, COUNT(*) AS overdue_loans, SUM(l.outstanding) AS overdue_balance, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id JOIN collection_activities a ON a.loan_id = l.loan_id WHERE (l.product = 'KTA' OR l.product = 'Kartu Kredit') AND l.dpd > 0 AND a.activity_date >= '2026-10-01' GROUP BY b.branch_name ORDER BY overdue_balance DESC;`,
          `SELECT b.branch_name, COUNT(*) AS overdue_loans, SUM(l.outstanding) AS overdue_balance, ROUND(SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*) * 100, 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE (l.product = 'KTA' OR l.product = 'Kartu Kredit') AND l.dpd > 0 AND l.loan_id IN (SELECT a.loan_id FROM collection_activities a WHERE a.activity_date >= '2026-10-01') GROUP BY b.branch_name ORDER BY overdue_balance DESC;`,
          `SELECT b.branch_name, COUNT(*) AS overdue_loans, SUM(l.outstanding) AS overdue_balance, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.product = 'KTA' OR l.product = 'Kartu Kredit' AND l.dpd > 0 AND l.loan_id IN (SELECT a.loan_id FROM collection_activities a WHERE a.activity_date >= '2026-10-01') GROUP BY b.branch_name ORDER BY overdue_balance DESC;`,
          `SELECT b.branch_name, COUNT(DISTINCT l.loan_id) AS overdue_loans, SUM(DISTINCT l.outstanding) AS overdue_balance, ROUND(100.0 * COUNT(DISTINCT CASE WHEN l.dpd > 90 THEN l.loan_id END) / COUNT(DISTINCT l.loan_id), 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id JOIN collection_activities a ON a.loan_id = l.loan_id WHERE (l.product = 'KTA' OR l.product = 'Kartu Kredit') AND l.dpd > 0 AND a.activity_date >= '2026-10-01' GROUP BY b.branch_name ORDER BY overdue_balance DESC;`,
          `SELECT b.branch_name, COUNT(*) AS overdue_loans, SUM(l.outstanding) AS overdue_balance, ROUND(100.0 * SUM(CASE WHEN l.dpd > 90 THEN 1 ELSE 0 END) / COUNT(*), 1) AS over_90_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE (l.product = 'KTA' OR l.product = 'Kartu Kredit') AND l.dpd > 0 AND l.loan_id IN (SELECT a.loan_id FROM collection_activities a WHERE a.activity_date >= '2026-10-01') GROUP BY b.branch_name ORDER BY overdue_balance;`
        ],
        requires: [
          { re: /^(?![\s\S]*\bSUM\s*\(\s*DISTINCT\b)/i, msg: 'This works only because no two of these loans share a balance today. <code>SUM(DISTINCT ...)</code> would merge them. Filter with <code>IN</code> or <code>EXISTS</code>.' },
          { re: /^(?![\s\S]*\bdpd\s*>=\s*90\b)/i, msg: 'The numbers match only because no loan is at exactly 90 today. Over 90 starts at 91, so write <code>l.dpd &gt; 90</code>.' }
        ],
        traps: [
          { re: /'KTA'\s+OR\s+(l\.)?product\s*=\s*'Kartu Kredit'\s+AND/i, msg: '<code>AND</code> runs before <code>OR</code>, so the overdue and date tests only count for Kartu Kredit. Put brackets around the two products.' },
          { re: /\bJOIN\s+collection_activities\b(?![\s\S]*\bDISTINCT\b)/i, msg: 'After this join a loan has one row per activity, so counts and balances are too high. Use the activities only to filter.' },
          { re: /\/\s*COUNT\s*\([^)]*\)\s*\*\s*100/i, msg: 'The percent divides two whole numbers first. Start with <code>100.0 *</code>.' }
        ],
        hints: ['Read the percent column, then the <code>WHERE</code>. Then say what one row is after the second join.', 'Start the percent with <code>100.0 *</code>, and put brackets around the two product tests.', `Swap the activities join and its date test for <code>AND l.loan_id IN (SELECT a.loan_id FROM collection_activities a WHERE a.activity_date &gt;= '2026-10-01')</code>`],
        win: `Makassar on top, and it's five to ten. Stay near the phone.`,
        pattern: { sql: `-- Review checklist\n-- 1. Brackets where AND meets OR\n-- 2. After each JOIN, one row means what?\n-- 3. Counting rows, or different things?\n-- 4. A WHERE test on a LEFT JOIN's joined table is a bug,\n--    unless it is IS NULL looking for rows with no match\n-- 5. NOT IN: can the list hold a NULL?\n-- 6. Typed text cleaned before grouping\n-- 7. Dates typed YYYY-MM-DD\n-- 8. 100.0 at the front of a percentage\n-- 9. An overall ratio is total over total\n-- 10. Every plain SELECT column in GROUP BY\n-- 11. LIMIT has an ORDER BY above it\n-- 12. Total below its control total`, note: 'A checklist for reviewing any query' }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
