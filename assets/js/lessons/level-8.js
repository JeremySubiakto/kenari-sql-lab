/* Level 8: change data safely, make queries fast, and think like an engineer. */
(function (root) {
  const KOL_RULE = `CASE
    WHEN dpd = 0 THEN 1
    WHEN dpd <= 90 THEN 2
    WHEN dpd <= 120 THEN 3
    WHEN dpd <= 180 THEN 4
    ELSE 5
  END`;

  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 8,
    title: 'Pro Toolkit',
    rank: 'Database Operator',
    tagline: 'Change data, make queries fast, keep your hands off production.',
    goal: `Change data with a way back, read a query plan, check somebody's query.`,
    terms: {
      'temp table': 'A table that disappears when you disconnect. Good for a working list.',
      'constraint': 'A rule on a table. The database refuses any row that breaks it.',
      'query plan': 'The route the database takes to answer a query, such as reading every row or using an index.',
      'sargable': 'A filter an index can use, because nothing is wrapped around the column. Short for "search argument able".',
      'cross-tab': 'A table with one kind of value down the side and another across the top, like a PivotTable.',
      'hierarchy': 'A tree of who sits under whom, such as staff under their managers.',
      'normalized': 'Each fact is stored in one place, and other tables point to it with a key.',
      'SQL injection': 'An attack where text typed into an app runs as part of the SQL.',
      'parameter': 'A value sent apart from the SQL text, so the database only ever treats it as data.',
      'production': 'The live system, with real customers and real money.',
      'staging': 'A copy of the system for testing, separate from production.',
      'read-only': `A login that can look at data but can't change it.`,
      'audit trail': 'A record of who changed what, when and why.',
      'change process': 'The steps before a live system is changed: request, review, approval, test, release.'
    },
    lessons: [
      /* ---------- Changing data ---------- */
      {
        id: '8.1',
        mode: 'state',
        title: 'Save a working list',
        from: 'Yusuf, Field team lead',
        teach: '<p>A [[temp table]] keeps a result until you disconnect, so you can query it again. Write <code>CREATE TEMP TABLE name AS</code> and then a normal SELECT. Every Run here starts from a clean copy, so create the table and read it in one go.</p>',
        other: 'SQL Server writes <code>SELECT ... INTO #field_list FROM ...</code> instead. Oracle wants <code>CREATE GLOBAL TEMPORARY TABLE</code>.',
        ex: [
          ['CREATE TEMP TABLE feed_problems AS', 'Make a temporary table called feed_problems, filled with'],
          ['SELECT run_date, feed_name, rows_sent, rows_loaded', 'these four columns'],
          ['FROM batch_runs', 'from the batch_runs table,'],
          ['WHERE rows_loaded <> rows_sent;', 'keeping only runs that lost rows,'],
          ['SELECT *', 'then show every column'],
          ['FROM feed_problems;', 'of the new table.']
        ],
        exState: true,
        task: `My visit list keeps changing while I plan the week. Freeze it: all Kol 4 loans that aren't Written Off, in a temp table <code>field_list</code> with <code>loan_id</code>, <code>customer_id</code> and <code>outstanding</code>. Then show me what's in it.`,
        solution: `CREATE TEMP TABLE field_list AS
SELECT loan_id, customer_id, outstanding
FROM loans
WHERE collectibility = 4
  AND status <> 'Written Off';

SELECT *
FROM field_list;`,
        stateQuery: `SELECT * FROM field_list`,
        requires: [
          { re: /\bTEMP(ORARY)?\s+TABLE\b/i, msg: 'This table stays behind. Write <code>CREATE TEMP TABLE</code>.' },
          { re: /\bFROM\s+field_list\b/i, msg: 'Saved. Now read it: a second query with <code>FROM field_list</code>.' },
          { re: /\bstatus\b/i, msg: 'No Kol 4 loan is Written Off today, but one could be tomorrow. Filter on <code>status</code> too.' }
        ],
        altSolutions: [
          `CREATE TEMPORARY TABLE field_list AS SELECT loan_id, customer_id, outstanding FROM loans WHERE collectibility = 4 AND status <> 'Written Off'; SELECT COUNT(*), SUM(outstanding) FROM field_list;`,
          `CREATE TEMP TABLE field_list AS SELECT customer_id, loan_id, outstanding FROM loans WHERE collectibility = 4 AND status IN ('Active', 'Restructured'); SELECT * FROM field_list ORDER BY outstanding DESC;`
        ],
        wrong: [
          `CREATE TEMP TABLE field_list AS SELECT loan_id, customer_id, outstanding FROM loans WHERE collectibility = 4; SELECT * FROM field_list;`,
          `CREATE TABLE field_list AS SELECT loan_id, customer_id, outstanding FROM loans WHERE collectibility = 4 AND status <> 'Written Off'; SELECT * FROM field_list;`,
          `SELECT loan_id, customer_id, outstanding FROM loans WHERE collectibility = 4 AND status <> 'Written Off';`,
          `CREATE TEMP TABLE field_list AS SELECT * FROM loans WHERE collectibility = 4 AND status <> 'Written Off'; SELECT * FROM field_list;`,
          `CREATE TEMP TABLE field_list AS SELECT loan_id, customer_id, outstanding FROM loans WHERE collectibility = 5 AND status <> 'Written Off'; SELECT * FROM field_list;`
        ],
        traps: [
          { re: /\bTABLE\s+\w+\s+SELECT\b/i, msg: 'Put <code>AS</code> between the table name and the SELECT.' },
          { re: /\bAS\s+SELECT\s+\*/i, msg: 'Yusuf wants three columns, so list them in place of <code>*</code>.' }
        ],
        hints: ['Two statements with a semicolon between them. The first saves the list, the second reads it.', `Filter with <code>collectibility = 4</code> and <code>status &lt;&gt; 'Written Off'</code>.`, '<code>CREATE TEMP TABLE field_list AS</code>, then your SELECT and a semicolon. Then <code>SELECT * FROM field_list;</code>'],
        win: `Now it stands still. Monday I'll visit the one for 210 million.`,
        pattern: { sql: `CREATE TEMP TABLE my_list AS\nSELECT col_a, col_b\nFROM table_name\nWHERE condition;\n\nSELECT *\nFROM my_list;`, note: 'Save a result and query it again' }
      },
      {
        id: '8.2',
        mode: 'state',
        title: 'Add a row with INSERT',
        from: 'Maya, UAT lead',
        teach: `<p><code>INSERT INTO</code> adds a row. Name the columns, then give the values in the same order after <code>VALUES</code>. Text and dates go in single quotes, numbers don't.</p>`,
        ex: [
          ['INSERT INTO branches (branch_id, branch_name, city, region)', 'Add a row to branches, filling these four columns'],
          [`VALUES (13, 'KCP Test UAT', 'Jakarta', 'Jabodetabek');`, 'with these four values in the same order,'],
          ['SELECT branch_id, branch_name', 'then show the ID and name'],
          ['FROM branches', 'from branches'],
          ['WHERE branch_id >= 12;', 'for the last real branch and the new one.']
        ],
        exState: true,
        task: '[[UAT]] starts tomorrow and I need one loan to test the desk call screen. Put it in <code>uat_loans</code>: <code>loan_id</code> 900001, <code>product</code> KTA, <code>outstanding</code> 10000000, <code>dpd</code> 45. The CREATE line is there already, write yours under it.',
        starter: `-- This line makes an empty test table. Keep it.\nCREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER);\n\n-- Write your INSERT below.\n`,
        solution: `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER);

INSERT INTO uat_loans (loan_id, product, outstanding, dpd)
VALUES (900001, 'KTA', 10000000, 45);`,
        stateQuery: `SELECT loan_id, product, outstanding, dpd, (SELECT COUNT(*) FROM uat_loans) AS rows_in_uat_loans, (SELECT COUNT(*) FROM loans) AS real_loans FROM uat_loans WHERE dpd < 1000`,
        noTarget: true,
        altSolutions: [
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER); INSERT INTO uat_loans VALUES (900001, 'KTA', 10000000, 45);`,
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER); INSERT INTO uat_loans (dpd, outstanding, product, loan_id) VALUES (45, 10000000, 'KTA', 900001); SELECT * FROM uat_loans;`
        ],
        wrong: [
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER);`,
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER); INSERT INTO uat_loans (loan_id, product, outstanding, dpd) VALUES (900001, 'KTA', 45, 10000000);`,
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER); INSERT INTO uat_loans (loan_id, product, outstanding, dpd) VALUES (900001, KTA, 10000000, 45);`,
          `INSERT INTO uat_loans (loan_id, product, outstanding, dpd) VALUES (900001, 'KTA', 10000000, 45);`,
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER); INSERT INTO uat_loans (loan_id, product, outstanding, dpd) VALUES (900001, 'KTA', 10000000, 45), (900001, 'KTA', 10000000, 45);`,
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER); INSERT INTO uat_loans VALUES (900001, 'KTA', 10000000, 45), (900002, 'KTA', 1, 5000);`,
          `CREATE TEMP TABLE uat_loans (loan_id INTEGER, product TEXT, outstanding INTEGER, dpd INTEGER); INSERT INTO uat_loans VALUES (900001, 'KTA', 10000000, 45); DELETE FROM loans;`
        ],
        traps: [
          { re: /\bVALUES\s*\(\s*900001\s*,\s*'KTA'\s*,\s*45\b/i, msg: 'Swapped: <code>outstanding</code> comes before <code>dpd</code>, so its value does too.' },
          { re: /\bINSERT\s+INTO\s+loans\b/i, msg: 'That adds a row to the real <code>loans</code> table. The test row belongs in <code>uat_loans</code>.' },
          { re: /^(?![\s\S]*\bCREATE\s+TEMP\s+TABLE\b)/i, msg: 'Keep the CREATE line. Each Run starts clean, so the table has to be made in the same go.' },
          { re: /\)\s*,\s*\(/, msg: 'Maya wants one test row, so give <code>VALUES</code> one set of brackets.' },
          { re: /^(?![\s\S]*\bINSERT\b)/i, msg: 'The table is still empty. Add an <code>INSERT INTO uat_loans</code> under the CREATE line.' }
        ],
        hints: ['Start with <code>INSERT INTO uat_loans (loan_id, product, outstanding, dpd)</code>.', `The next line is <code>VALUES (900001, 'KTA', 10000000, 45);</code>`],
        win: `It's in. If the screen shows anything but 45 days, that's a bug.`,
        pattern: { sql: `INSERT INTO table_name (col_a, col_b)\nVALUES (1, 'text');`, note: 'Add a row' }
      },
      {
        id: '8.3',
        mode: 'state',
        title: 'Change a row with UPDATE',
        from: 'Maya, UAT lead',
        teach: `<p><code>UPDATE</code> changes rows that are already there. <code>SET</code> gives the new value, <code>WHERE</code> says which rows.</p><p><b>Forget the WHERE and every row changes.</b> On <code>loans</code> that's 502 loans, and the database doesn't warn you.</p>`,
        ex: [
          ['UPDATE collectors', 'In the collectors table,'],
          [`SET team = 'Field'`, 'set the team to Field'],
          ['WHERE collector_id = 33;', 'on collector 33 only,'],
          ['SELECT collector_id, collector_name, team', 'then show the ID, name and team'],
          ['FROM collectors', 'from collectors'],
          ['WHERE collector_id = 33;', 'to confirm that one row changed.']
        ],
        exState: true,
        task: `Loan 84 is 99 days late and the system still says Kol 2. From 91 to 120 days it's [[Kol 3]]. Set its <code>collectibility</code> to 3 on the test copy, and don't touch anything else.`,
        solution: `UPDATE loans
SET collectibility = 3
WHERE loan_id = 84;`,
        stateQuery: `SELECT (SELECT collectibility FROM loans WHERE loan_id = 84) AS kol_84, SUM(collectibility) - 769 AS kol_points_added, 502 - COUNT(*) AS loans_removed, SUM(dpd) - 20995 AS dpd_change, SUM(outstanding) - 34674175000 AS balance_change, SUM(status = 'Active') - 455 AS active_change FROM loans`,
        noTarget: true,
        altSolutions: [
          `UPDATE loans SET collectibility = 3 WHERE loan_id = 84; SELECT * FROM loans WHERE loan_id = 84;`,
          `SELECT * FROM loans WHERE loan_id = 84; UPDATE loans SET collectibility = 3 WHERE loan_id = 84 AND collectibility = 2;`
        ],
        wrong: [
          `UPDATE loans SET collectibility = 3;`,
          `UPDATE loans SET collectibility = 3 WHERE dpd = 99;`,
          `UPDATE loans SET collectibility = 3 WHERE loan_id = 331;`,
          `UPDATE loans SET dpd = 90 WHERE loan_id = 84;`,
          `SELECT * FROM loans WHERE loan_id = 84;`,
          `UPDATE loans SET collectibility = 3 WHERE loan_id IN (84, 331);`,
          `UPDATE loans SET collectibility = 3, outstanding = 0 WHERE loan_id = 84;`,
          `UPDATE loans SET collectibility = 3, status = 'Written Off' WHERE loan_id = 84;`,
          `UPDATE loans SET collectibility = 3 WHERE loan_id = 84; UPDATE loans SET outstanding = 0;`,
          `UPDATE loans SET collectibility = 3 WHERE loan_id = 84; DELETE FROM loans WHERE loan_id = 1;`
        ],
        traps: [
          { re: /\bUPDATE\b(?![\s\S]*\bWHERE\b)/i, msg: 'No <code>WHERE</code>, so every loan changed. Pick only loan 84.' },
          { re: /\bWHERE\s+dpd\b/i, msg: 'Another loan has 99 DPD too. Use the ID: <code>loan_id = 84</code>.' },
          { re: /\bSET\s+dpd\b/i, msg: 'The DPD is correct. The grade is wrong, so change <code>collectibility</code>.' },
          { re: /\bloan_id\s*=\s*(?!84\b)\d+/i, msg: `That's a different loan. Maya asked for loan 84.` },
          { re: /\bloan_id\s+IN\b/i, msg: 'This changes more than one loan. Maya asked for loan 84 only.' },
          { re: /\bSET\s+\w+\s*=[^;]*,\s*\w+\s*=/i, msg: 'Only one column should change. Set <code>collectibility</code> and leave the others alone.' },
          { re: /^(?![\s\S]*\bUPDATE\b)/i, msg: 'A SELECT only reads, so the grade is still 2. Write an <code>UPDATE</code>.' }
        ],
        hints: ['<code>loan_id</code> is unique, so it picks exactly one row.', '<code>UPDATE loans SET collectibility = 3 WHERE loan_id = 84;</code>'],
        win: 'Thanks, that one passes now. My check still lists five others.',
        pattern: { sql: `UPDATE table_name\nSET col_a = 'new value'\nWHERE id_col = 123;`, note: 'Change a row. Never forget the WHERE' }
      },
      {
        id: '8.4',
        mode: 'state',
        title: 'DELETE, with a SELECT first',
        from: 'Maya, UAT lead',
        teach: '<p><code>DELETE FROM</code> removes whole rows. Without a WHERE it removes all of them. So <b>SELECT first</b> with your WHERE and read the rows. Then write the DELETE with the same WHERE.</p>',
        ex: [
          ['SELECT payment_id, amount', 'First look at the ID and amount'],
          ['FROM payments', 'in payments'],
          ['WHERE amount <= 0;', 'for rows at or below zero,'],
          ['DELETE FROM payments', 'then remove from payments'],
          ['WHERE amount <= 0;', 'those same rows.']
        ],
        exState: true,
        task: `Three rows in <code>collection_activities</code> point to loans that don't exist, the [[orphan]] rows. Show them to me with a SELECT, then delete them with the same WHERE, as a second statement. Everything else stays.`,
        solution: `SELECT activity_id, loan_id
FROM collection_activities
WHERE loan_id NOT IN (SELECT loan_id FROM loans);

DELETE FROM collection_activities
WHERE loan_id NOT IN (SELECT loan_id FROM loans);`,
        stateQuery: `SELECT (2166 - COUNT(*)) || ' removed, ' || SUM(CASE WHEN loan_id NOT IN (SELECT loan_id FROM loans) THEN 1 ELSE 0 END) || ' orphans left' AS outcome FROM collection_activities`,
        requires: [
          { re: /\bSELECT\b[^;]*\bFROM\s+collection_activities\b[^;]*;[\s\S]*\bDELETE\b/i, msg: 'Gone. Now put a SELECT from <code>collection_activities</code> with the same WHERE above the DELETE, so Maya sees the rows.' }
        ],
        altSolutions: [
          `SELECT * FROM collection_activities a WHERE NOT EXISTS (SELECT 1 FROM loans l WHERE l.loan_id = a.loan_id); DELETE FROM collection_activities WHERE NOT EXISTS (SELECT 1 FROM loans l WHERE l.loan_id = collection_activities.loan_id);`,
          `SELECT a.activity_id FROM collection_activities a LEFT JOIN loans l ON l.loan_id = a.loan_id WHERE l.loan_id IS NULL; DELETE FROM collection_activities WHERE loan_id IN (90001, 90002, 90003);`,
          `SELECT * FROM collection_activities WHERE activity_id IN (2164, 2165, 2166); DELETE FROM collection_activities WHERE activity_id IN (2164, 2165, 2166);`,
          `SELECT * FROM collection_activities WHERE loan_id >= 90000; DELETE FROM collection_activities WHERE loan_id >= 90000;`
        ],
        wrong: [
          `SELECT * FROM collection_activities WHERE loan_id NOT IN (SELECT loan_id FROM loans); DELETE FROM collection_activities;`,
          `DELETE FROM collection_activities WHERE loan_id NOT IN (SELECT loan_id FROM loans);`,
          `SELECT * FROM collection_activities WHERE loan_id NOT IN (SELECT loan_id FROM loans);`,
          `SELECT * FROM collection_activities WHERE loan_id IN (SELECT loan_id FROM loans); DELETE FROM collection_activities WHERE loan_id IN (SELECT loan_id FROM loans);`,
          `SELECT COUNT(*) FROM loans; DELETE FROM collection_activities WHERE loan_id NOT IN (SELECT loan_id FROM loans);`,
          `WITH o AS (SELECT loan_id FROM loans) DELETE FROM collection_activities WHERE loan_id NOT IN (SELECT loan_id FROM o);`,
          `SELECT * FROM collection_activities WHERE loan_id NOT IN (SELECT loan_id FROM loans); DELETE FROM collection_activities WHERE 1 = 0;`
        ],
        traps: [
          { re: /\bDELETE\b(?![\s\S]*\bWHERE\b)/i, msg: 'No <code>WHERE</code>, so this DELETE removes every row. Take the WHERE from your SELECT.' },
          { re: /\bDELETE\b[^;]*\bJOIN\b/i, msg: 'SQLite has no JOIN in a DELETE. Use <code>loan_id NOT IN (SELECT loan_id FROM loans)</code>.' },
          { re: /^(?![\s\S]*\bDELETE\b)/i, msg: 'Those are the rows. Now add the <code>DELETE</code> underneath, with the same WHERE.' },
          { re: /\bloan_id\s+IN\s*\(\s*SELECT\b/i, msg: 'Wrong direction. <code>IN</code> finds activities whose loan exists. You want the others.' }
        ],
        hints: [`The <code>loan_id</code> of an orphan isn't in the <code>loans</code> table.`, '<code>WHERE loan_id NOT IN (SELECT loan_id FROM loans)</code> finds them. You should see 3 rows.', 'The SELECT with that WHERE, a semicolon, then <code>DELETE FROM collection_activities</code> with the same WHERE.'],
        win: `3 shown, 3 deleted. That's how I want to see it every time.`,
        pattern: { sql: `SELECT *\nFROM table_name\nWHERE condition;  -- read these rows first\n\nDELETE FROM table_name\nWHERE condition;  -- same WHERE`, note: 'SELECT first, then DELETE' }
      },
      {
        id: '8.5',
        mode: 'state',
        title: 'Remove duplicates, keep one',
        from: 'Fitri, Desk Call lead',
        teach: '<p>Name the copy you keep and delete the rest. <code>MIN(id)</code> with <code>GROUP BY</code> gives one ID per group, <code>NOT IN</code> catches all the others. Group by every column that makes two rows the same. Miss one and you delete real rows.</p>',
        other: `MySQL can't read the table it deletes from. Wrap the subquery: <code>NOT IN (SELECT id FROM (SELECT MIN(...) AS id ...) k)</code>.`,
        ex: [
          ['CREATE TEMP TABLE sms_log (sms_id INTEGER, loan_id INTEGER, sent_date TEXT);', 'Make a small test table,'],
          [`INSERT INTO sms_log VALUES (1, 102, '2026-10-01');`, 'add one SMS,'],
          [`INSERT INTO sms_log VALUES (2, 102, '2026-10-01');`, 'add a true copy of it,'],
          [`INSERT INTO sms_log VALUES (3, 102, '2026-10-02');`, 'add a real SMS sent the next day,'],
          ['DELETE FROM sms_log', 'then remove rows from sms_log'],
          ['WHERE sms_id NOT IN (', 'when the ID is not among'],
          ['  SELECT MIN(sms_id)', 'the lowest IDs'],
          ['  FROM sms_log', 'in sms_log,'],
          ['  GROUP BY loan_id, sent_date', 'one per loan and date,'],
          [');', 'which are the keepers,'],
          ['SELECT *', 'and show every column'],
          ['FROM sms_log;', 'of the rows left.']
        ],
        exState: true,
        task: 'Some work got logged twice, so my counts are too high. 11 groups have the same <code>loan_id</code>, <code>collector_id</code>, <code>activity_date</code>, <code>activity_type</code> and <code>result</code>. Keep the lowest <code>activity_id</code> in each and delete the rest. 2,155 rows should be left.',
        solution: `DELETE FROM collection_activities
WHERE activity_id NOT IN (
  SELECT MIN(activity_id)
  FROM collection_activities
  GROUP BY loan_id, collector_id, activity_date, activity_type, result
);`,
        stateQuery: `SELECT (2166 - COUNT(*)) || ' removed, ' || SUM(activity_id IN (3, 403, 989, 1433, 1505, 1596, 2159, 2160, 2161, 2162, 2163)) || ' extra copies left' AS outcome FROM collection_activities`,
        altSolutions: [
          `SELECT loan_id, collector_id, activity_date, activity_type, result, COUNT(*) FROM collection_activities GROUP BY 1, 2, 3, 4, 5 HAVING COUNT(*) > 1; DELETE FROM collection_activities WHERE activity_id NOT IN (SELECT MIN(activity_id) FROM collection_activities GROUP BY loan_id, collector_id, activity_date, activity_type, result);`,
          `DELETE FROM collection_activities WHERE activity_id IN (SELECT activity_id FROM (SELECT activity_id, ROW_NUMBER() OVER (PARTITION BY loan_id, collector_id, activity_date, activity_type, result ORDER BY activity_id) AS rn FROM collection_activities) WHERE rn > 1);`,
          `WITH keepers AS (SELECT MIN(activity_id) AS activity_id FROM collection_activities GROUP BY loan_id, collector_id, activity_date, activity_type, result) DELETE FROM collection_activities WHERE activity_id NOT IN (SELECT activity_id FROM keepers);`
        ],
        wrong: [
          `DELETE FROM collection_activities WHERE activity_id NOT IN (SELECT MAX(activity_id) FROM collection_activities GROUP BY loan_id, collector_id, activity_date, activity_type, result);`,
          `DELETE FROM collection_activities WHERE activity_id NOT IN (SELECT MIN(activity_id) FROM collection_activities GROUP BY loan_id, activity_date);`,
          `DELETE FROM collection_activities WHERE activity_id IN (SELECT MIN(activity_id) FROM collection_activities GROUP BY loan_id, collector_id, activity_date, activity_type, result HAVING COUNT(*) > 1);`,
          `DELETE FROM collection_activities WHERE activity_id NOT IN (SELECT MIN(activity_id) FROM collection_activities);`,
          `SELECT loan_id, collector_id, activity_date, activity_type, result, COUNT(*) FROM collection_activities GROUP BY 1, 2, 3, 4, 5 HAVING COUNT(*) > 1;`
        ],
        traps: [
          { re: /\bMAX\s*\(\s*activity_id/i, msg: 'This keeps the highest ID in each group. Fitri wants the lowest, so use <code>MIN</code>.' },
          { re: /\bGROUP\s+BY\b(?!(?=[^)]*\bloan_id\b)(?=[^)]*\bcollector_id\b)(?=[^)]*\bactivity_date\b)(?=[^)]*\bactivity_type\b)(?=[^)]*\bresult\b))/i, msg: 'Group by all five columns. With fewer, real activities count as duplicates and get deleted.' },
          { re: /\bactivity_id\s+IN\s*\(\s*SELECT\s+MIN/i, msg: 'This deletes the rows you want to keep. Use <code>NOT IN</code>.' },
          { re: /^(?![\s\S]*\b(GROUP|PARTITION)\s+BY\b)/i, msg: 'Without <code>GROUP BY</code> you keep one row of the whole table and delete the rest.' },
          { re: /^(?![\s\S]*\bDELETE\b)/i, msg: 'Those are the rows. Now write the <code>DELETE</code>.' }
        ],
        hints: ['Start with a SELECT that finds the keepers, one <code>activity_id</code> per group.', '<code>SELECT MIN(activity_id) ... GROUP BY</code> the five columns. A row without a duplicate is its own keeper.', '<code>DELETE FROM collection_activities WHERE activity_id NOT IN (</code> that subquery <code>);</code>'],
        win: 'So my last report was 11 too high. Citra never noticed.',
        pattern: { sql: `DELETE FROM table_name\nWHERE id_col NOT IN (\n  SELECT MIN(id_col)\n  FROM table_name\n  GROUP BY col_a, col_b\n);`, note: 'Delete duplicates, keeping the lowest ID in each group' }
      },
      {
        id: '8.6',
        mode: 'state',
        title: 'Undo with ROLLBACK',
        from: 'Reza, senior analyst',
        teach: '<p><code>BEGIN</code> opens a [[transaction]]. You see your changes, but nothing is final yet. <code>ROLLBACK</code> puts everything back to how it was at BEGIN.</p>[[demo:transaction]]',
        other: 'SQL Server writes <code>BEGIN TRANSACTION</code>. Oracle has no BEGIN here, your first change opens the transaction.',
        ex: [
          ['BEGIN;', 'Open a transaction,'],
          ['DELETE FROM payments;', 'delete every payment by mistake,'],
          ['ROLLBACK;', 'undo all of it,'],
          ['SELECT COUNT(*) AS payments', 'and count the payments,'],
          ['FROM payments;', 'which are all still there.']
        ],
        exState: true,
        task: `This nearly wrote off every KTA loan: <code>UPDATE loans SET status = 'Written Off' WHERE product = 'KTA';</code> Show me the way back. BEGIN, that line, count the Written Off loans, ROLLBACK, count again. First 147, then 23.`,
        solution: `BEGIN;

UPDATE loans
SET status = 'Written Off'
WHERE product = 'KTA';

SELECT COUNT(*) AS written_off
FROM loans
WHERE status = 'Written Off';

ROLLBACK;

SELECT COUNT(*) AS written_off
FROM loans
WHERE status = 'Written Off';`,
        stateQuery: `SELECT status, COUNT(*) AS loans, SUM(outstanding) AS outstanding FROM loans GROUP BY status`,
        requires: [
          { re: /\bBEGIN\b[\s\S]*\bUPDATE\b[\s\S]*\bROLLBACK\b/i, msg: 'Reza wants to see the way back: <code>BEGIN</code>, the <code>UPDATE</code>, then <code>ROLLBACK</code>.' },
          { re: /\bUPDATE\s+loans\s+SET\s+status\s*=\s*'Written Off'\s+WHERE\s+product\s*=\s*'KTA'/i, msg: `The undo works. Use Reza's line for it, word for word.` },
          { re: /\bUPDATE\b[\s\S]*;\s*SELECT\b[\s\S]*\bROLLBACK\b[\s\S]*;\s*SELECT\b/i, msg: 'It works. Now show it: count after the UPDATE, and again after <code>ROLLBACK</code>.' }
        ],
        altSolutions: [
          `BEGIN TRANSACTION; UPDATE loans SET status = 'Written Off' WHERE product = 'KTA'; SELECT status, COUNT(*) FROM loans GROUP BY status; ROLLBACK; SELECT status, COUNT(*) FROM loans GROUP BY status;`
        ],
        wrong: [
          `BEGIN; UPDATE loans SET status = 'Written Off' WHERE product = 'KTA'; COMMIT;`,
          `UPDATE loans SET status = 'Written Off' WHERE product = 'KTA';`,
          `UPDATE loans SET status = 'Written Off' WHERE product = 'KTA'; BEGIN; ROLLBACK;`,
          `BEGIN; ROLLBACK;`,
          `BEGIN; UPDATE loans SET status = 'Written Off' WHERE product = 'KTA';`,
          `BEGIN; UPDATE loans SET status = 'Written Off' WHERE product = 'KTA'; SELECT COUNT(*) FROM loans WHERE status = 'Written Off';`,
          `BEGIN; UPDATE loans SET status = 'Written Off' WHERE product = 'KTA'; ROLLBACK;`,
          `BEGIN; UPDATE loans SET status = 'Active'; SELECT COUNT(*) FROM loans; ROLLBACK; SELECT COUNT(*) FROM loans;`,
          `BEGIN; UPDATE loans SET status = 'Written Off' WHERE product = 'KTA'; SELECT COUNT(*) FROM loans WHERE status = 'Written Off'; ROLLBACK; SELECT COUNT(*) FROM loans WHERE status = 'Written Off'; UPDATE loans SET outstanding = 0;`
        ],
        traps: [
          { re: /\bCOMMIT\b/i, msg: '<code>COMMIT</code> makes the change permanent. To undo it, use <code>ROLLBACK</code>.' },
          { re: /^(?![\s\S]*\b(ROLLBACK|COMMIT)\b)/i, msg: `That's the damage, and it's still there. Add <code>ROLLBACK;</code> and the same count underneath.` },
          { re: /\bUPDATE\b[\s\S]*\bBEGIN\b/i, msg: '<code>BEGIN</code> only protects what comes after it, so it goes first.' }
        ],
        hints: ['Five statements, each with a semicolon: BEGIN, UPDATE, count, ROLLBACK, count.', `The count is <code>SELECT COUNT(*) AS written_off FROM loans WHERE status = 'Written Off';</code>`, `<code>BEGIN;</code> Reza's UPDATE, the count, <code>ROLLBACK;</code> and the same count again.`],
        win: `147, then 23. Next time I'll type BEGIN first.`,
        pattern: { sql: `BEGIN;\n-- make the change\n-- check the result\nROLLBACK;  -- undo it all`, note: 'Undo a change inside a transaction' }
      },
      {
        id: '8.7',
        mode: 'state',
        title: 'Keep changes with COMMIT',
        from: 'Yusuf, Field team lead',
        teach: `<p><code>COMMIT</code> keeps every change since BEGIN, all together. You need it when one job takes two statements. If the second one fails, ROLLBACK undoes the first too.</p><p>In an INSERT, columns you don't name stay NULL. SQLite numbers <code>assignment_id</code> by itself.</p>`,
        other: `SQL Server numbers <code>assignment_id</code> only if it was created as an IDENTITY column. If it wasn't, give the number yourself.`,
        ex: [
          ['BEGIN;', 'Open a transaction,'],
          ['UPDATE payments', 'then in payments'],
          ['SET amount = 250000', 'correct the amount from -250,000 to 250,000'],
          ['WHERE payment_id = 4436;', 'on one payment,'],
          ['UPDATE loans', 'and in loans'],
          ['SET outstanding = outstanding - 500000', 'and take that 500,000 difference off the balance'],
          ['WHERE loan_id = 76;', 'on that payment\'s loan,'],
          ['COMMIT;', 'make both changes permanent,'],
          ['SELECT loan_id, outstanding', 'and show the new balance'],
          ['FROM loans', 'from loans'],
          ['WHERE loan_id = 76;', 'for that loan.']
        ],
        exState: true,
        task: 'Loan 219 goes from collector 15 to collector 20, in one transaction. Set <code>unassigned_date</code> to 2026-10-31 on assignment 131. Then add a <code>loan_assignments</code> row: <code>loan_id</code> 219, <code>collector_id</code> 20, <code>assigned_date</code> 2026-10-31. COMMIT.',
        solution: `BEGIN;

UPDATE loan_assignments
SET unassigned_date = '2026-10-31'
WHERE assignment_id = 131;

INSERT INTO loan_assignments (loan_id, collector_id, assigned_date)
VALUES (219, 20, '2026-10-31');

COMMIT;`,
        stateQuery: `SELECT loan_id, collector_id, assigned_date, unassigned_date FROM loan_assignments WHERE loan_id = 219 OR unassigned_date = '2026-10-31' UNION ALL SELECT COUNT(*), SUM(unassigned_date IS NULL), 'table totals', 'table totals' FROM loan_assignments`,
        noTarget: true,
        requires: [
          { re: /\bBEGIN\b[\s\S]*\bCOMMIT\b/i, msg: 'The two changes belong together. Put them between <code>BEGIN</code> and <code>COMMIT</code>.' },
          { re: /^(?:(?!\b(?:UPDATE|INSERT)\b)[\s\S])*\bBEGIN\b/i, msg: 'One change ran outside the transaction. Put <code>BEGIN</code> before both.' },
          { re: /^(?![\s\S]*\bCOMMIT\b[\s\S]*\b(?:UPDATE|INSERT|BEGIN)\b)/i, msg: 'These are two transactions. Use one <code>BEGIN</code> and one <code>COMMIT</code> around both changes.' }
        ],
        altSolutions: [
          `BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE loan_id = 219 AND unassigned_date IS NULL; INSERT INTO loan_assignments (assignment_id, loan_id, collector_id, assigned_date, unassigned_date) VALUES (336, 219, 20, '2026-10-31', NULL); COMMIT;`,
          `BEGIN TRANSACTION; INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31'); UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE assignment_id = 131; COMMIT; SELECT * FROM loan_assignments WHERE loan_id = 219;`
        ],
        wrong: [
          `UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE assignment_id = 131; INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31');`,
          `BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE assignment_id = 131; INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31'); ROLLBACK;`,
          `BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE assignment_id = 131; COMMIT;`,
          `BEGIN; UPDATE loan_assignments SET collector_id = 20 WHERE assignment_id = 131; COMMIT;`,
          `BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-31'; INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31'); COMMIT;`,
          `BEGIN; UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE assignment_id = 131; COMMIT; BEGIN; INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31'); COMMIT;`,
          `UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE assignment_id = 131; BEGIN; INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31'); COMMIT;`,
          `BEGIN; DELETE FROM loan_assignments WHERE loan_id <> 219; UPDATE loan_assignments SET unassigned_date = '2026-10-31' WHERE assignment_id = 131; INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31'); COMMIT;`
        ],
        traps: [
          { re: /\bSET\s+collector_id\b/i, msg: 'This erases who had the loan before. Close the old row and add a new one.' },
          { re: /\bUPDATE\s+loan_assignments\s+SET\s+\w+\s*=\s*'[^']*'\s*;/i, msg: 'No <code>WHERE</code>, so this closes every assignment in the table. Pick assignment 131.' },
          { re: /\bROLLBACK\b/i, msg: '<code>ROLLBACK</code> throws the work away. End with <code>COMMIT</code> to keep it.' },
          { re: /^(?![\s\S]*\bINSERT\b)/i, msg: 'The new collector needs a row too. Add an <code>INSERT</code>.' }
        ],
        hints: ['In the INSERT, name only the three columns Yusuf gave you.', `<code>INSERT INTO loan_assignments (loan_id, collector_id, assigned_date) VALUES (219, 20, '2026-10-31');</code>`],
        win: 'Done. And the old row still shows who had it before.',
        pattern: { sql: `BEGIN;\nUPDATE table_a SET col_a = 1 WHERE id_col = 10;\nINSERT INTO table_b (col_b) VALUES ('x');\nCOMMIT;`, note: 'Two changes kept together, or undone together' }
      },
      {
        id: '8.8',
        mode: 'state',
        title: 'Save a report as a view',
        from: 'Citra, Head of Collection',
        teach: '<p>A [[view]] is a saved query with a name. You read it like a table, and the query runs again every time, so the numbers are current. A temp table is a frozen copy.</p>',
        other: 'SQL Server wants <code>CREATE VIEW</code> alone in its batch. Put <code>GO</code> on its own line before the next SELECT.',
        ex: [
          ['CREATE VIEW v_feed_problems AS', 'Save a view called v_feed_problems, which is'],
          ['SELECT run_date, feed_name, rows_sent, rows_loaded', 'these four columns'],
          ['FROM batch_runs', 'from batch_runs'],
          ['WHERE rows_loaded <> rows_sent;', 'for runs that lost rows,'],
          ['SELECT *', 'then read every column'],
          ['FROM v_feed_problems;', 'from the view, the same way as a table.']
        ],
        exState: true,
        task: `I want to open NPL every morning without calling you. A view <code>v_npl_by_product</code>, one row per <code>product</code>, with <code>loans</code> (the count) and <code>outstanding</code> (the total). Only [[NPL]] loans, Kol 3 to 5, that aren't Written Off. Then read it once.`,
        solution: `CREATE VIEW v_npl_by_product AS
SELECT product, COUNT(*) AS loans, SUM(outstanding) AS outstanding
FROM loans
WHERE collectibility >= 3
  AND status <> 'Written Off'
GROUP BY product;

SELECT *
FROM v_npl_by_product;`,
        stateQuery: `SELECT * FROM v_npl_by_product`,
        requires: [
          { re: /\bCREATE\s+(TEMP\s+|TEMPORARY\s+)?VIEW\b/i, msg: 'A table is a frozen copy, and Citra wants fresh numbers every morning. Use <code>CREATE VIEW</code>.' },
          { re: /\bFROM\s+v_npl_by_product\b/i, msg: 'The view is saved. Now read it: <code>SELECT * FROM v_npl_by_product;</code>' }
        ],
        altSolutions: [
          `CREATE VIEW v_npl_by_product AS SELECT product, COUNT(loan_id) AS loans, SUM(outstanding) AS outstanding FROM loans WHERE collectibility IN (3, 4, 5) AND status <> 'Written Off' GROUP BY product; SELECT product, loans, outstanding FROM v_npl_by_product ORDER BY outstanding DESC;`,
          `CREATE VIEW v_npl_by_product (product, loans, outstanding) AS SELECT product, COUNT(*), SUM(outstanding) FROM loans WHERE collectibility BETWEEN 3 AND 5 AND status IN ('Active', 'Restructured') GROUP BY product; SELECT * FROM v_npl_by_product;`
        ],
        wrong: [
          `CREATE VIEW v_npl_by_product AS SELECT product, COUNT(*) AS loans, SUM(outstanding) AS outstanding FROM loans WHERE collectibility >= 3 GROUP BY product; SELECT * FROM v_npl_by_product;`,
          `CREATE TABLE v_npl_by_product AS SELECT product, COUNT(*) AS loans, SUM(outstanding) AS outstanding FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' GROUP BY product; SELECT * FROM v_npl_by_product;`,
          `CREATE VIEW v_npl_by_product AS SELECT product, COUNT(*) AS loans, SUM(outstanding) AS outstanding FROM loans WHERE collectibility >= 2 AND status <> 'Written Off' GROUP BY product; SELECT * FROM v_npl_by_product;`,
          `CREATE VIEW v_npl_by_product AS SELECT product, COUNT(*) AS loans, SUM(outstanding) AS outstanding FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' GROUP BY product;`
        ],
        traps: [
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: `Written Off loans are Kol 5, so they're in here. Filter on <code>status</code> too.` },
          { re: /\bcollectibility\s*(>=\s*[012]\b|>\s*[01]\b)/i, msg: 'NPL is Kol 3, 4 and 5. Check the grade in your filter.' }
        ],
        hints: ['Write the report as a normal SELECT first. It has 4 rows.', 'Then put <code>CREATE VIEW v_npl_by_product AS</code> on the line above it.', 'End with a semicolon and <code>SELECT * FROM v_npl_by_product;</code>'],
        win: `It works, and I don't have to wait for anybody. Good.`,
        pattern: { sql: `CREATE VIEW v_report_name AS\nSELECT col_a, COUNT(*) AS rows_count\nFROM table_name\nGROUP BY col_a;\n\nSELECT *\nFROM v_report_name;`, note: 'Save a report as a view' }
      },
      {
        id: '8.9',
        mode: 'state',
        title: 'Before and after a release',
        from: 'Maya, UAT lead',
        teach: `<p>To see what a [[release]] broke, run the same checks before and after it. Save each run in a temp table and join the two. That's a [[regression test]]. Maya's checks:</p><ul><li><code>bad_payments</code>: <code>payments</code> with <code>amount</code> 0 or less</li><li><code>customers_no_phone</code>: <code>customers</code> without a <code>phone</code></li><li><code>negative_balances</code>: <code>loans</code> with <code>outstanding</code> below 0</li></ul>`,
        ex: [
          [`CREATE TEMP TABLE before_count AS`, `Make a temporary table called before_count, filled with`],
          [`SELECT COUNT(*) AS no_email FROM customers WHERE email IS NULL;`, `the number of customers with no email,`],
          [`UPDATE customers SET email = NULL WHERE customer_id = 2;`, `then change one customer's row,`]
,
          [`SELECT b.no_email AS before_count, COUNT(*) AS after_count`, `and show the saved count beside a fresh one,`],
          [`FROM customers c`, `from the customers table`],
          [`CROSS JOIN before_count b`, `paired with the saved row,`],
          [`WHERE c.email IS NULL;`, `counting customers with no email.`]
        ],
        exState: true,
        task: 'The release is in the editor. Run my three checks before it, into <code>before_pack</code>, and after it, into <code>after_pack</code>, each with <code>check_name</code>, <code>rows_tested</code> and <code>failed_rows</code>. Then join them on <code>check_name</code>: <code>check_name</code>, <code>before_failed</code>, <code>after_failed</code>.',
        starter: `-- 1. Save the three checks in before_pack


-- 2. The release. Leave these two lines as they are.
DELETE FROM payments WHERE amount <= 0;
UPDATE customers SET phone = NULL WHERE city = 'Denpasar';

-- 3. Save the same checks in after_pack


-- 4. Join the two on check_name
`,
        solution: `CREATE TEMP TABLE before_pack AS
SELECT 'bad_payments' AS check_name,
  COUNT(*) AS rows_tested,
  SUM(CASE WHEN amount <= 0 THEN 1 ELSE 0 END) AS failed_rows
FROM payments
UNION ALL
SELECT 'customers_no_phone',
  COUNT(*),
  SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END)
FROM customers
UNION ALL
SELECT 'negative_balances',
  COUNT(*),
  SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END)
FROM loans;

DELETE FROM payments WHERE amount <= 0;
UPDATE customers SET phone = NULL WHERE city = 'Denpasar';

CREATE TEMP TABLE after_pack AS
SELECT 'bad_payments' AS check_name,
  COUNT(*) AS rows_tested,
  SUM(CASE WHEN amount <= 0 THEN 1 ELSE 0 END) AS failed_rows
FROM payments
UNION ALL
SELECT 'customers_no_phone',
  COUNT(*),
  SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END)
FROM customers
UNION ALL
SELECT 'negative_balances',
  COUNT(*),
  SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END)
FROM loans;

SELECT b.check_name,
  b.failed_rows AS before_failed,
  a.failed_rows AS after_failed
FROM before_pack b
JOIN after_pack a
  ON a.check_name = b.check_name;`,
        stateQuery: `SELECT b.check_name, b.failed_rows AS before_failed, a.failed_rows AS after_failed FROM before_pack b JOIN after_pack a ON a.check_name = b.check_name`,
        requires: [
          { re: /\brows_tested\b/i, msg: 'Show how many rows each check looked at too: <code>COUNT(*) AS rows_tested</code> in both packs.' },
          { re: /before_pack[\s\S]*\bDELETE\b[\s\S]*\bUPDATE\b[\s\S]*after_pack/i, msg: 'Save <code>before_pack</code> above the release lines, and <code>after_pack</code> below them.' },
          { re: /\bJOIN\b[\s\S]*\bcheck_name\b/i, msg: 'Both packs are saved. Now join <code>before_pack</code> to <code>after_pack</code> on <code>check_name</code>.' }
        ],
        wrong: [
          `DELETE FROM payments WHERE amount <= 0; UPDATE customers SET phone = NULL WHERE city = 'Denpasar'; CREATE TEMP TABLE before_pack AS SELECT 'bad_payments' AS check_name, COUNT(*) AS rows_tested, SUM(CASE WHEN amount <= 0 THEN 1 ELSE 0 END) AS failed_rows FROM payments UNION ALL SELECT 'customers_no_phone', COUNT(*), SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END) FROM customers UNION ALL SELECT 'negative_balances', COUNT(*), SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END) FROM loans; CREATE TEMP TABLE after_pack AS SELECT * FROM before_pack; SELECT b.check_name, b.failed_rows AS before_failed, a.failed_rows AS after_failed FROM before_pack b JOIN after_pack a ON a.check_name = b.check_name;`,
          `CREATE TEMP TABLE before_pack AS SELECT 'bad_payments' AS check_name, COUNT(*) AS rows_tested, SUM(CASE WHEN amount <= 0 THEN 1 ELSE 0 END) AS failed_rows FROM payments UNION ALL SELECT 'customers_no_phone', COUNT(*), SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END) FROM customers UNION ALL SELECT 'negative_balances', COUNT(*), SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END) FROM loans; DELETE FROM payments WHERE amount <= 0; UPDATE customers SET phone = NULL WHERE city = 'Denpasar'; CREATE TEMP TABLE after_pack AS SELECT * FROM before_pack; SELECT b.check_name, b.failed_rows AS before_failed, a.failed_rows AS after_failed FROM before_pack b JOIN after_pack a ON a.check_name = b.check_name;`
        ],
        traps: [
          { re: /CREATE\s+(TEMP\s+|TEMPORARY\s+)?TABLE\s+after_pack\s+AS\s+SELECT\s+\*\s+FROM\s+before_pack/i, msg: 'That copies the old numbers. Run the three checks again for <code>after_pack</code>.' },
          { re: /^(?![\s\S]*\bTEMP(ORARY)?\s+TABLE\b)/i, msg: 'Save each pack with <code>CREATE TEMP TABLE name AS</code>, followed by the three checks.' }
        ],
        hints: ['A pack is three small queries with <code>UNION ALL</code> between them. Put <code>CREATE TEMP TABLE before_pack AS</code> in front.', 'Copy the same three checks below the release lines and call that table <code>after_pack</code>.', '<code>SELECT b.check_name, b.failed_rows AS before_failed, a.failed_rows AS after_failed FROM before_pack b JOIN after_pack a ON a.check_name = b.check_name;</code>'],
        win: 'Bad payments fixed, 23 phone numbers gone. This is not going live.',
        pattern: { sql: `CREATE TEMP TABLE before_pack AS\nSELECT 'check_one' AS check_name, COUNT(*) AS failed_rows FROM table_name WHERE ...;\n\n-- the release runs here\n\nCREATE TEMP TABLE after_pack AS\nSELECT 'check_one' AS check_name, COUNT(*) AS failed_rows FROM table_name WHERE ...;\n\nSELECT b.check_name, b.failed_rows AS before_failed, a.failed_rows AS after_failed\nFROM before_pack b\nJOIN after_pack a\n  ON a.check_name = b.check_name;`, note: 'Compare a test pack before and after a release' }
      },

      /* ---------- Rules in the table ---------- */
      {
        id: '8.10',
        mode: 'state',
        title: 'Build your own table',
        from: 'Maya, UAT lead',
        teach: '<p><code>CREATE TABLE</code> lists each column with its type, commas in between. Here the types are <code>INTEGER</code> and <code>TEXT</code>. <code>PRIMARY KEY</code> is a [[constraint]]: a second row with the same ID is refused, with an error.</p>',
        other: 'Oracle has no <code>TEXT</code>, write <code>VARCHAR2(100)</code>. <code>INSERT OR IGNORE</code> is SQLite, PostgreSQL has <code>ON CONFLICT DO NOTHING</code>.',
        ex: [
          ['CREATE TEMP TABLE new_branches (', 'Make a temporary table with'],
          ['  branch_id INTEGER PRIMARY KEY,', 'an ID that cannot repeat'],
          ['  branch_name TEXT', 'and a name,'],
          [');', 'and no other columns,'],
          ['INSERT OR IGNORE INTO new_branches (branch_id, branch_name)', 'then try to add rows, skipping any the rules refuse,'],
          [`VALUES (1, 'KC Bogor'), (1, 'KC Depok'), (2, 'KC Tangerang');`, 'where the second repeats an ID,'],
          ['SELECT *', 'and show every column'],
          ['FROM new_branches;', 'of the rows that got in.']
        ],
        exState: true,
        task: `I need a table for [[PTP]]s, <code>ptp_log</code>. <code>ptp_date</code> is TEXT, the other three are INTEGER, and the same <code>ptp_id</code> can't come twice. Fill the blanks. CREATE gives no result, so I'll test it with three rows. Two should get in.`,
        starter: `CREATE TABLE ptp_log (\n  ptp_id INTEGER ____,\n  loan_id INTEGER,\n  ptp_date ____,\n  ptp_amount ____\n);`,
        fill: ['PRIMARY KEY', 'TEXT', 'INTEGER'],
        solution: `CREATE TABLE ptp_log (
  ptp_id INTEGER PRIMARY KEY,
  loan_id INTEGER,
  ptp_date TEXT,
  ptp_amount INTEGER
);`,
        stateQuery: `DELETE FROM ptp_log; INSERT OR IGNORE INTO ptp_log (ptp_id, loan_id, ptp_date, ptp_amount) VALUES (1, 102, '2026-11-05', 500000), (1, 214, '2026-11-06', 700000), (2, 269, '2026-11-07', 900000); SELECT COUNT(*) AS test_rows_that_got_in, SUM(ptp_id) AS sum_of_ids FROM ptp_log`,
        requires: [
          { re: /^(?=[\s\S]*\bptp_id\s+INT(?:EGER)?\b)(?=[\s\S]*\bloan_id\s+INT(?:EGER)?\b)(?=[\s\S]*\bptp_date\s+TEXT\b)(?=[\s\S]*\bptp_amount\s+INT(?:EGER)?\b)/i, msg: 'A type is wrong. <code>ptp_date</code> is TEXT, the other three are INTEGER.' },
          { re: /\bptp_id\s+INT(?:EGER)?\s+(?:NOT\s+NULL\s+)?PRIMARY\s+KEY\b|\bPRIMARY\s+KEY\s*\(\s*ptp_id\b/i, msg: 'Maya needs a primary key. Write <code>PRIMARY KEY</code> on <code>ptp_id</code>.' }
        ],
        altSolutions: [
          `CREATE TEMP TABLE ptp_log (ptp_id INTEGER PRIMARY KEY, loan_id INTEGER, ptp_date TEXT, ptp_amount INTEGER);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER, loan_id INTEGER, ptp_date TEXT, ptp_amount INTEGER, PRIMARY KEY (ptp_id));`,
          `CREATE TABLE ptp_log (ptp_id INTEGER PRIMARY KEY, loan_id INTEGER, ptp_date TEXT, ptp_amount INTEGER); INSERT OR IGNORE INTO ptp_log (ptp_id, loan_id, ptp_date, ptp_amount) VALUES (1, 1, '2026-11-05', 100), (1, 2, '2026-11-05', 100), (2, 3, '2026-11-05', 100); SELECT * FROM ptp_log;`
        ],
        wrong: [
          `CREATE TABLE ptp_log (ptp_id INTEGER, loan_id INTEGER, ptp_date TEXT, ptp_amount INTEGER);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER UNIQUE, loan_id INTEGER, ptp_date TEXT, ptp_amount INTEGER);`,
          `CREATE TABLE ptp_log (ptp_id TEXT PRIMARY KEY, loan_id TEXT, ptp_date INTEGER, ptp_amount TEXT);`,
          `SELECT * FROM collection_activities LIMIT 3;`
        ],
        traps: [
          { re: /^(?![\s\S]*\bPRIMARY\s+KEY\b)/i, msg: 'The table let the same <code>ptp_id</code> in twice. Add <code>PRIMARY KEY</code> to that column.' }
        ],
        hints: ['The first blank stops a repeated ID: <code>PRIMARY KEY</code>.', '<code>PRIMARY KEY</code>, <code>TEXT</code> and <code>INTEGER</code>.'],
        win: 'Two in, one refused. I like a table that says no.',
        pattern: { sql: `CREATE TABLE table_name (\n  id_col INTEGER PRIMARY KEY,\n  col_a TEXT,\n  col_b INTEGER\n);`, note: 'Create a table that refuses repeated IDs' }
      },
      {
        id: '8.11',
        mode: 'state',
        title: 'Rules on a table: required values',
        from: 'Maya, UAT lead',
        teach: '<p><code>NOT NULL</code> after the type means the column must be filled. The table refuses a row that leaves it empty.</p>',
        other: `Oracle treats empty text, <code>''</code>, as NULL, so <code>NOT NULL</code> refuses it there. Other databases let it in.`,
        ex: [
          ['CREATE TEMP TABLE new_branches (', 'Make a temporary table with'],
          ['  branch_id INTEGER PRIMARY KEY,', 'an ID that cannot repeat'],
          ['  branch_name TEXT NOT NULL', 'and a name that must be filled,'],
          [');', 'and no other columns,'],
          ['INSERT OR IGNORE INTO new_branches (branch_id, branch_name)', 'then try to add rows, skipping any the rules refuse,'],
          [`VALUES (1, 'KC Bogor'), (2, NULL), (3, 'KC Tangerang');`, 'where the second has no name,'],
          ['SELECT *', 'and show every column'],
          ['FROM new_branches;', 'of the rows that got in.']
        ],
        exState: true,
        task: `Five promises came in without a date or an amount. Never again. Create <code>ptp_log</code> with <code>ptp_id</code> INTEGER as primary key, and <code>loan_id</code> INTEGER, <code>ptp_date</code> TEXT and <code>ptp_amount</code> INTEGER, all three required. I'll try six rows, two should get in.`,
        solution: `CREATE TABLE ptp_log (
  ptp_id INTEGER PRIMARY KEY,
  loan_id INTEGER NOT NULL,
  ptp_date TEXT NOT NULL,
  ptp_amount INTEGER NOT NULL
);`,
        stateQuery: `DELETE FROM ptp_log; INSERT OR IGNORE INTO ptp_log (ptp_id, loan_id, ptp_date, ptp_amount) VALUES (1, 102, '2026-11-05', 500000), (1, 214, '2026-11-06', 700000), (2, NULL, '2026-11-05', 500000), (3, 269, NULL, 500000), (4, 269, '2026-11-05', NULL), (5, 269, '2026-11-07', 900000); SELECT COUNT(*) AS test_rows_that_got_in, SUM(ptp_id) AS sum_of_ids FROM ptp_log`,
        requires: [
          { re: /^(?=[\s\S]*\bptp_id\s+INT(?:EGER)?\b)(?=[\s\S]*\bloan_id\s+INT(?:EGER)?\b)(?=[\s\S]*\bptp_date\s+TEXT\b)(?=[\s\S]*\bptp_amount\s+INT(?:EGER)?\b)/i, msg: 'A type is wrong. <code>ptp_date</code> is TEXT, the other three are INTEGER.' },
          { re: /\bptp_id\s+INT(?:EGER)?\s+(?:NOT\s+NULL\s+)?PRIMARY\s+KEY\b|\bPRIMARY\s+KEY\s*\(\s*ptp_id\b/i, msg: 'Maya asked for a primary key, not UNIQUE. Write <code>PRIMARY KEY</code> on <code>ptp_id</code>.' }
        ],
        altSolutions: [
          `CREATE TEMP TABLE ptp_log (ptp_id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL, ptp_date TEXT NOT NULL, ptp_amount INTEGER NOT NULL);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER NOT NULL, loan_id INTEGER NOT NULL, ptp_date TEXT NOT NULL, ptp_amount INTEGER NOT NULL, PRIMARY KEY (ptp_id));`,
          `CREATE TABLE ptp_log (ptp_id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL, ptp_date TEXT NOT NULL, ptp_amount INTEGER NOT NULL); INSERT OR IGNORE INTO ptp_log (ptp_id, loan_id, ptp_date, ptp_amount) VALUES (1, 1, '2026-11-05', 100), (1, 2, '2026-11-05', 100), (2, NULL, '2026-11-05', 100); SELECT * FROM ptp_log;`
        ],
        wrong: [
          `CREATE TABLE ptp_log (ptp_id INTEGER, loan_id INTEGER NOT NULL, ptp_date TEXT NOT NULL, ptp_amount INTEGER NOT NULL);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER PRIMARY KEY, loan_id INTEGER, ptp_date TEXT NOT NULL, ptp_amount INTEGER NOT NULL);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL, ptp_date TEXT, ptp_amount INTEGER NOT NULL);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL, ptp_date TEXT NOT NULL, ptp_amount INTEGER);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER, loan_id INTEGER, ptp_date TEXT, ptp_amount INTEGER);`,
          `CREATE TABLE ptp_log (ptp_id INTEGER UNIQUE, loan_id INTEGER NOT NULL, ptp_date TEXT NOT NULL, ptp_amount INTEGER NOT NULL);`,
          `CREATE TABLE ptp_log (ptp_id TEXT PRIMARY KEY, loan_id TEXT NOT NULL, ptp_date INTEGER NOT NULL, ptp_amount TEXT NOT NULL);`
        ],
        traps: [
          { re: /^(?![\s\S]*\bPRIMARY\s+KEY\b)/i, msg: 'The table let the same <code>ptp_id</code> in twice. Make that column the <code>PRIMARY KEY</code>.' },
          { re: /^(?![\s\S]*(\bNOT\s+NULL\b[\s\S]*){3})/i, msg: 'An empty value got in. <code>loan_id</code>, <code>ptp_date</code> and <code>ptp_amount</code> each need their own <code>NOT NULL</code>.' }
        ],
        hints: ['The shape is <code>CREATE TABLE ptp_log ( ... );</code> with commas between the columns.', 'Each line is name, type, rule. The first is <code>ptp_id INTEGER PRIMARY KEY</code>.', 'Then <code>loan_id INTEGER NOT NULL</code>, and the same for the other two. No comma after the last one.'],
        win: 'Finally. Now they have to ask the customer for a date.',
        pattern: { sql: `CREATE TABLE table_name (\n  id_col INTEGER PRIMARY KEY,\n  col_a TEXT NOT NULL,\n  col_b INTEGER\n);`, note: 'Create a table that refuses missing values and repeated IDs' }
      },
      {
        id: '8.12',
        mode: 'state',
        title: 'Rules on a table: UNIQUE',
        from: 'Fitri, Desk Call lead',
        teach: `<p><code>UNIQUE</code> refuses a value the column already has. A table has one primary key, but any number of UNIQUE columns. Empty ones are fine: NULL means unknown, and two unknowns don't count as the same.</p>`,
        other: 'SQL Server and MySQL refuse UNIQUE on <code>TEXT</code>, use <code>VARCHAR(20)</code>. SQL Server also accepts only one NULL.',
        ex: [
          ['CREATE TEMP TABLE collector_emails (', 'Make a temporary table with'],
          ['  collector_id INTEGER PRIMARY KEY,', 'an ID that cannot repeat'],
          ['  email TEXT UNIQUE', 'and an email no two collectors can share,'],
          [');', 'and no other columns,'],
          ['INSERT OR IGNORE INTO collector_emails (collector_id, email)', 'then try to add rows, skipping any the rules refuse,'],
          [`VALUES (1, 'a@example.com'), (2, 'a@example.com'), (3, NULL), (4, NULL);`, 'where the second repeats an email and both NULLs are fine,'],
          ['SELECT *', 'and show every column'],
          ['FROM collector_emails;', 'of the rows that got in.']
        ],
        exState: true,
        task: `I call a number and get the wrong customer, because two of them have the same phone in the system. Create <code>contact_list</code>: <code>customer_id</code> INTEGER as primary key, <code>phone</code> TEXT, no number twice, empty is allowed. I'll try six rows, four should get in.`,
        solution: `CREATE TABLE contact_list (
  customer_id INTEGER PRIMARY KEY,
  phone TEXT UNIQUE
);`,
        stateQuery: `DELETE FROM contact_list; INSERT OR IGNORE INTO contact_list (customer_id, phone) VALUES (85, '0800-555-0389'), (172, '0800-555-0389'), (85, '0800-555-9999'), (1, NULL), (2, NULL), (3, '0800-555-1111'); SELECT COUNT(*) AS test_rows_that_got_in, SUM(customer_id) AS sum_of_ids FROM contact_list`,
        requires: [
          { re: /\bcustomer_id\s+INT(?:EGER)?\s+(?:NOT\s+NULL\s+)?PRIMARY\s+KEY\b|\bPRIMARY\s+KEY\s*\(\s*customer_id\b/i, msg: 'Fitri asked for a primary key, not UNIQUE: <code>customer_id INTEGER PRIMARY KEY</code>.' }
        ],
        altSolutions: [
          `CREATE TEMP TABLE contact_list (customer_id INTEGER PRIMARY KEY, phone TEXT UNIQUE);`,
          `CREATE TABLE contact_list (customer_id INTEGER PRIMARY KEY, phone TEXT, UNIQUE (phone));`,
          `CREATE TABLE contact_list (customer_id INTEGER PRIMARY KEY, phone TEXT UNIQUE); INSERT OR IGNORE INTO contact_list (customer_id, phone) VALUES (1, 'a'), (2, 'a'), (3, NULL); SELECT * FROM contact_list;`
        ],
        wrong: [
          `CREATE TABLE contact_list (customer_id INTEGER PRIMARY KEY, phone TEXT);`,
          `CREATE TABLE contact_list (customer_id INTEGER PRIMARY KEY, phone TEXT NOT NULL UNIQUE);`,
          `CREATE TABLE contact_list (customer_id INTEGER, phone TEXT PRIMARY KEY);`,
          `CREATE TABLE contact_list (customer_id INTEGER, phone TEXT UNIQUE);`,
          `CREATE TABLE contact_list (customer_id INTEGER UNIQUE, phone TEXT UNIQUE);`
        ],
        traps: [
          { re: /\bphone\s+TEXT\s+(UNIQUE\s+)?NOT\s+NULL|\bphone\s+TEXT\s+NOT\s+NULL/i, msg: 'Some customers have no phone, so leave out <code>NOT NULL</code>. <code>UNIQUE</code> is enough.' },
          { re: /\bphone\s+TEXT\s+PRIMARY\s+KEY\b/i, msg: 'The primary key belongs on <code>customer_id</code>. Put <code>UNIQUE</code> on <code>phone</code>.' },
          { re: /^(?![\s\S]*\bUNIQUE\b)/i, msg: 'The same phone still gets in twice. Add <code>UNIQUE</code> to the <code>phone</code> column.' },
          { re: /^(?![\s\S]*\bPRIMARY\s+KEY\b)/i, msg: 'The same <code>customer_id</code> got in twice. Make it the <code>PRIMARY KEY</code>.' }
        ],
        hints: ['Start with <code>customer_id INTEGER PRIMARY KEY,</code>', 'The second column is <code>phone TEXT UNIQUE</code>.'],
        win: 'Good. Now what do I do with couples who share one phone?',
        pattern: { sql: `CREATE TABLE table_name (\n  id_col INTEGER PRIMARY KEY,\n  col_a TEXT UNIQUE\n);`, note: 'Refuse repeated values in a column' }
      },
      {
        id: '8.13',
        mode: 'state',
        title: 'Rules on a table: CHECK',
        from: 'Reza, senior analyst',
        teach: `<p><code>CHECK</code> takes a condition, the same kind you write in WHERE, and refuses the row when it's false. NULL gets through, because the answer is unknown and not false. Add <code>NOT NULL</code> when the value must be there.</p>`,
        other: 'MySQL before 8.0.16 accepts <code>CHECK</code> and then ignores it.',
        ex: [
          ['CREATE TEMP TABLE kol_log (', 'Make a temporary table with'],
          ['  loan_id INTEGER PRIMARY KEY,', 'an ID that cannot repeat'],
          ['  collectibility INTEGER NOT NULL CHECK (collectibility BETWEEN 1 AND 5)', 'and a required Kol grade from 1 to 5,'],
          [');', 'and no other columns,'],
          ['INSERT OR IGNORE INTO kol_log (loan_id, collectibility)', 'then try to add rows, skipping any the rules refuse,'],
          ['VALUES (1, 2), (2, 7), (3, 5);', 'where the second has a grade that does not exist,'],
          ['SELECT *', 'and show every column'],
          ['FROM kol_log;', 'of the rows that got in.']
        ],
        exState: true,
        task: 'Three payments of zero or less are in the system. The new table must refuse those. Create <code>payment_log</code>: <code>payment_id</code> INTEGER as primary key, <code>loan_id</code> INTEGER, <code>amount</code> INTEGER, required and above zero. Six test rows, two should get in.',
        solution: `CREATE TABLE payment_log (
  payment_id INTEGER PRIMARY KEY,
  loan_id INTEGER,
  amount INTEGER NOT NULL CHECK (amount > 0)
);`,
        stateQuery: `DELETE FROM payment_log; INSERT OR IGNORE INTO payment_log (payment_id, loan_id, amount) VALUES (1, 11, 2595000), (1, 41, 500000), (2, 11, 0), (3, 76, -250000), (4, 41, NULL), (5, 76, 1); SELECT COUNT(*) AS test_rows_that_got_in, SUM(payment_id) AS sum_of_ids FROM payment_log`,
        requires: [
          { re: /\bpayment_id\s+INT(?:EGER)?\s+(?:NOT\s+NULL\s+)?PRIMARY\s+KEY\b|\bPRIMARY\s+KEY\s*\(\s*payment_id\b/i, msg: 'Reza asked for a primary key, not UNIQUE: <code>payment_id INTEGER PRIMARY KEY</code>.' }
        ],
        altSolutions: [
          `CREATE TEMP TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER, amount INTEGER NOT NULL CHECK (amount > 0));`,
          `CREATE TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER, amount INTEGER NOT NULL, CHECK (amount > 0));`,
          `CREATE TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER NOT NULL, amount INTEGER NOT NULL CHECK (amount >= 1));`,
          `CREATE TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER, amount INTEGER NOT NULL CHECK (amount > 0)); INSERT OR IGNORE INTO payment_log (payment_id, loan_id, amount) VALUES (1, 1, 100), (2, 1, -5); SELECT * FROM payment_log;`
        ],
        wrong: [
          `CREATE TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER, amount INTEGER CHECK (amount > 0));`,
          `CREATE TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER, amount INTEGER NOT NULL CHECK (amount >= 0));`,
          `CREATE TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER, amount INTEGER NOT NULL);`,
          `CREATE TABLE payment_log (payment_id INTEGER PRIMARY KEY, loan_id INTEGER, amount INTEGER NOT NULL CHECK (amount <> 0));`,
          `CREATE TABLE payment_log (payment_id INTEGER, loan_id INTEGER, amount INTEGER NOT NULL CHECK (amount > 0));`,
          `CREATE TABLE payment_log (payment_id INTEGER UNIQUE, loan_id INTEGER, amount INTEGER NOT NULL CHECK (amount > 0));`
        ],
        traps: [
          { re: /\bamount\s*>=\s*0\b/i, msg: `Zero isn't above zero. Use <code>amount &gt; 0</code>.` },
          { re: /\bamount\s*(<>|!=)\s*0\b/i, msg: 'This lets the negative payment in. Use <code>amount &gt; 0</code>.' },
          { re: /^(?![\s\S]*\bNOT\s+NULL\b)/i, msg: 'NULL gets past a CHECK. Add <code>NOT NULL</code>.' },
          { re: /^(?![\s\S]*\bCHECK\b)/i, msg: 'Nothing refuses zero or negative amounts yet. Add <code>CHECK (amount &gt; 0)</code>.' },
          { re: /^(?![\s\S]*\bPRIMARY\s+KEY\b)/i, msg: 'The same <code>payment_id</code> got in twice. Make it the <code>PRIMARY KEY</code>.' }
        ],
        hints: ['The rule goes in brackets after the type: <code>CHECK (amount &gt; 0)</code>.', 'The last column is <code>amount INTEGER NOT NULL CHECK (amount &gt; 0)</code>.'],
        win: 'The minus 250,000 was refused. Nobody pays us less than nothing anymore.',
        pattern: { sql: `CREATE TABLE table_name (\n  id_col INTEGER PRIMARY KEY,\n  amount INTEGER NOT NULL CHECK (amount > 0)\n);`, note: 'Write your own rule with CHECK' }
      },

      /* ---------- Speed ---------- */
      {
        id: '8.14',
        mode: 'state',
        title: 'Read the query plan',
        from: 'Reza, senior analyst',
        teach: '<p>Put <code>EXPLAIN QUERY PLAN</code> in front of a SELECT and you get the [[query plan]]. Look at the <code>detail</code> column. <b>SCAN</b> means it reads every row. <b>SEARCH</b> means it goes straight to the ones it needs.</p>',
        other: `PostgreSQL and MySQL write <code>EXPLAIN</code>, Oracle <code>EXPLAIN PLAN FOR</code>. In SQL Server it's a button, Display Estimated Execution Plan.`,
        ex: [
          ['EXPLAIN QUERY PLAN', 'Ask for the route the database would take'],
          ['SELECT activity_id, result', 'to get the ID and result'],
          ['FROM collection_activities', 'from activities'],
          ['WHERE loan_id = 102;', 'for one loan.']
        ],
        task: 'Looking up the payments of one loan is slow, and people complain to me. Show me the plan for this one: <code>SELECT payment_id, amount FROM payments WHERE loan_id = 102;</code>',
        solution: `EXPLAIN QUERY PLAN
SELECT payment_id, amount
FROM payments
WHERE loan_id = 102;`,
        stateCheck: { sql: `EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102`, mustMatch: 'SCAN' },
        noTarget: true,
        requires: [
          { re: /\bEXPLAIN\s+QUERY\s+PLAN\s+SELECT\b[\s\S]*\bpayments\b[\s\S]*\bloan_id\b/i, msg: 'Put <code>EXPLAIN QUERY PLAN</code> directly in front of the SELECT on <code>payments</code>.' }
        ],
        altSolutions: [
          `EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102;`,
          `explain query plan select payment_id, amount from payments where loan_id = 102`
        ],
        wrong: [
          `SELECT payment_id, amount FROM payments WHERE loan_id = 102;`,
          `EXPLAIN QUERY PLAN SELECT * FROM loans WHERE loan_id = 102;`
        ],
        hints: ['Those words are <code>EXPLAIN QUERY PLAN</code>.', '<code>EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102;</code>'],
        win: `SCAN. It reads all 4,436 payments to find one loan's.`,
        pattern: { sql: `EXPLAIN QUERY PLAN\nSELECT col_a\nFROM table_name\nWHERE col_b = 1;`, note: 'See the route: SCAN reads every row, SEARCH jumps' }
      },
      {
        id: '8.15',
        mode: 'state',
        title: 'From SCAN to SEARCH',
        from: 'Reza, senior analyst',
        teach: '<p>An [[index]] is a sorted list of one column that points to the rows. <code>CREATE INDEX name ON table (column)</code> builds it, and the database uses it by itself. It makes writing a little slower, so only index columns you filter or join on.</p>[[demo:index]]',
        other: 'BigQuery has no index like this. There you filter on the column the table is partitioned by.',
        ex: [
          ['CREATE INDEX idx_activities_loan', 'Build an index named idx_activities_loan'],
          ['ON collection_activities (loan_id);', 'on the loan_id column of activities,'],
          ['EXPLAIN QUERY PLAN', 'then ask for the route'],
          ['SELECT activity_id, result', 'to get the ID and result'],
          ['FROM collection_activities', 'from activities'],
          ['WHERE loan_id = 102;', 'for one loan, which now says SEARCH.']
        ],
        exState: true,
        task: `Then let's fix it. Create the index <code>idx_payments_loan</code> on <code>payments (loan_id)</code>. Under it, the plan for the same query again: <code>SELECT payment_id, amount FROM payments WHERE loan_id = 102;</code> I want to see SEARCH.`,
        solution: `CREATE INDEX idx_payments_loan
ON payments (loan_id);

EXPLAIN QUERY PLAN
SELECT payment_id, amount
FROM payments
WHERE loan_id = 102;`,
        stateCheck: { sql: `EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102`, mustMatch: 'SEARCH.*USING.*INDEX' },
        noTarget: true,
        requires: [
          { re: /\bCREATE\s+INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?idx_payments_loan\b/i, msg: 'The plan says SEARCH, but Reza gave the index a name. Call it <code>idx_payments_loan</code>.' },
          { re: /\bCREATE\s+INDEX\b[\s\S]*\bEXPLAIN\s+QUERY\s+PLAN\s+SELECT\b[\s\S]*\bpayments\b/i, msg: 'Built. Now show that it works: <code>EXPLAIN QUERY PLAN</code> on the payments query underneath.' }
        ],
        altSolutions: [
          `CREATE INDEX idx_payments_loan ON payments (loan_id, payment_date); EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102;`
        ],
        wrong: [
          `CREATE INDEX idx_payments_loan ON payments (payment_date); EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102;`,
          `EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102;`,
          `CREATE INDEX idx_payments_loan ON payments (loan_id);`,
          `CREATE INDEX idx_payments_loan ON collection_activities (loan_id); EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102;`,
          `CREATE INDEX foo ON payments (loan_id); EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102;`,
          `CREATE INDEX idx_payments_loan ON payments (loan_id); EXPLAIN QUERY PLAN SELECT 1;`,
          `EXPLAIN QUERY PLAN SELECT payment_id, amount FROM payments WHERE loan_id = 102; CREATE INDEX idx_payments_loan ON payments (loan_id);`
        ],
        traps: [
          { re: /\bON\s+payments\s*\(\s*(?!loan_id\b)/i, msg: `The filter is on <code>loan_id</code>, so that's the column to index.` },
          { re: /\bON\s+(?!payments\b)\w+\s*\(/i, msg: 'The index goes on the table you search, which is <code>payments</code>.' }
        ],
        hints: ['<code>CREATE INDEX idx_payments_loan ON payments (loan_id);</code>', 'After that semicolon, the same <code>EXPLAIN QUERY PLAN SELECT ...</code> as in the last mission.'],
        win: 'SEARCH. The query is the same, only the waiting is gone.',
        pattern: { sql: `CREATE INDEX idx_table_col\nON table_name (col_a);`, note: 'Make lookups on a column fast' }
      },
      {
        id: '8.16',
        type: 'fix',
        title: 'Write filters an index can use',
        from: 'Reza, senior analyst',
        teach: `<p>An index on <code>payment_date</code> is sorted by the full date. With a function around the column, like <code>substr(payment_date, 1, 7)</code>, the database can't use it and scans. Compare the column itself with a start and an end. That's a [[sargable]] filter.</p>`,
        other: `On PostgreSQL or SQL Server the column can hold the time too. <code>BETWEEN</code> then misses most of the last day, <code>&lt;</code> doesn't.`,
        ex: [
          ['CREATE INDEX idx_activities_date', 'Build an index named idx_activities_date'],
          ['ON collection_activities (activity_date);', 'on the activity date,'],
          ['EXPLAIN QUERY PLAN', 'then ask for the route'],
          ['SELECT COUNT(*) AS activities', 'to count activities'],
          ['FROM collection_activities', 'in the activities table'],
          [`WHERE activity_date >= '2026-09-01'`, 'from the first of September'],
          [`  AND activity_date < '2026-10-01';`, 'up to the first of October, which says SEARCH.']
        ],
        exState: true,
        task: 'This runs every morning and reads all of <code>payments</code>, index or not. Same two columns, still July 2026, but filter <code>payment_date</code> itself with a date range. With EXPLAIN QUERY PLAN in front you should see SEARCH. Then take that out again.',
        starter: `-- The index the database team added. Keep this line.\nCREATE INDEX idx_payments_date ON payments (payment_date);\n\nSELECT COUNT(*) AS payments, SUM(amount) AS cash\nFROM payments\nWHERE substr(payment_date, 1, 7) = '2026-07';`,
        solution: `SELECT COUNT(*) AS payments, SUM(amount) AS cash
FROM payments
WHERE payment_date >= '2026-07-01'
  AND payment_date < '2026-08-01';`,
        requires: [
          { re: /^(?![\s\S]*\bWHERE\b[\s\S]*\b(?!AND\b|OR\b|NOT\b|IN\b|WHERE\b|BETWEEN\b)\w+\s*\([^()]*\bpayment_date\b)/i, msg: 'Right numbers, but <code>payment_date</code> is still inside a function. Compare the column itself.' },
          { re: /[<>]|\bBETWEEN\b/i, msg: `Right numbers, but SQLite doesn't use the index for this LIKE. Write a range with <code>&gt;=</code> and <code>&lt;</code>.` }
        ],
        altSolutions: [
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date BETWEEN '2026-07-01' AND '2026-07-31';`,
          `SELECT SUM(amount) AS cash, COUNT(*) AS payments FROM payments WHERE payment_date > '2026-06-30' AND payment_date <= '2026-07-31';`,
          `CREATE INDEX idx_payments_date ON payments (payment_date); SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date >= '2026-07-01' AND payment_date < '2026-08-01';`,
          `SELECT COUNT(payment_date) AS payments, SUM(amount) AS cash FROM payments WHERE (payment_date >= '2026-07-01') AND (payment_date < '2026-08-01');`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date >= date('2026-07-01') AND payment_date < date('2026-08-01');`
        ],
        wrong: [
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE strftime('%Y-%m', payment_date) = '2026-07';`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date >= '2026-07-01' AND payment_date < '2026-07-31';`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date >= '2026-07-01' AND payment_date <= '2026-08-01';`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date LIKE '2026-07%';`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date >= '2026-07-01';`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE date(payment_date) >= '2026-07-01' AND date(payment_date) < '2026-08-01';`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE date(payment_date) BETWEEN '2026-07-01' AND '2026-07-31';`,
          `SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE trim(payment_date) >= '2026-07-01' AND trim(payment_date) < '2026-08-01';`,
          `CREATE INDEX idx_payments_date ON payments (payment_date); EXPLAIN QUERY PLAN SELECT COUNT(*) AS payments, SUM(amount) AS cash FROM payments WHERE payment_date >= '2026-07-01' AND payment_date < '2026-08-01';`
        ],
        traps: [
          { re: /<\s*'2026-07-31'/i, msg: `This drops the 31st of July. Use <code>&lt; '2026-08-01'</code>.` },
          { re: /<=\s*'2026-08-01'/i, msg: 'This lets in the 1st of August. Use <code>&lt;</code>, not <code>&lt;=</code>.' },
          { re: /^(?![\s\S]*<)(?![\s\S]*\bBETWEEN\b)[\s\S]*>=/i, msg: 'The range needs an end too, or it runs on to October.' },
          { re: /\bEXPLAIN\b/i, msg: `That's the plan, look for SEARCH. Then take <code>EXPLAIN QUERY PLAN</code> out and run it for the two numbers.` }
        ],
        hints: ['Dates written as YYYY-MM-DD sort in date order, so <code>&gt;=</code> and <code>&lt;</code> work on them.', `<code>WHERE payment_date &gt;= '2026-07-01' AND payment_date &lt; '2026-08-01'</code>`],
        win: `Same 432 payments, and it's done before I sit down.`,
        pattern: { sql: `WHERE date_col >= '2026-07-01'\n  AND date_col < '2026-08-01'`, note: 'A month filter an index can use' }
      },

      /* ---------- Report shapes ---------- */
      {
        id: '8.17',
        title: 'Months as columns',
        from: 'Citra, Head of Collection',
        teach: '<p>Grouping by month gives a long list. For a [[cross-tab]], write one <code>SUM(CASE WHEN ... THEN ... ELSE 0 END)</code> per month, and group by whatever goes down the side. Each CASE picks up its own month.</p>',
        ex: [
          ['SELECT activity_type,', 'For each activity type, show'],
          [`  SUM(CASE WHEN strftime('%Y-%m', activity_date) = '2026-09' THEN 1 ELSE 0 END) AS sep_count,`, 'the count of its September activities'],
          [`  SUM(CASE WHEN strftime('%Y-%m', activity_date) = '2026-10' THEN 1 ELSE 0 END) AS oct_count`, 'and the count of its October activities'],
          ['FROM collection_activities', 'from the activities table,'],
          ['GROUP BY activity_type;', 'with one row per type.']
        ],
        task: 'Cash by channel, months across the top, for the monthly pack. One row per <code>channel</code>, with <code>cash_aug</code>, <code>cash_sep</code> and <code>cash_oct</code>: the total <code>amount</code> in August, September and October 2026. Leave the negative and zero amounts in.',
        solution: `SELECT channel,
  SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-08' THEN amount ELSE 0 END) AS cash_aug,
  SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-09' THEN amount ELSE 0 END) AS cash_sep,
  SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-10' THEN amount ELSE 0 END) AS cash_oct
FROM payments
GROUP BY channel;`,
        altSolutions: [
          `SELECT channel, SUM(amount) FILTER (WHERE payment_date >= '2026-08-01' AND payment_date < '2026-09-01') AS cash_aug, SUM(amount) FILTER (WHERE payment_date >= '2026-09-01' AND payment_date < '2026-10-01') AS cash_sep, SUM(amount) FILTER (WHERE payment_date >= '2026-10-01' AND payment_date < '2026-11-01') AS cash_oct FROM payments GROUP BY channel;`,
          `SELECT channel, SUM(CASE WHEN substr(payment_date, 1, 7) = '2026-08' THEN amount END) AS cash_aug, SUM(CASE WHEN substr(payment_date, 1, 7) = '2026-09' THEN amount END) AS cash_sep, SUM(CASE WHEN substr(payment_date, 1, 7) = '2026-10' THEN amount END) AS cash_oct FROM payments GROUP BY channel ORDER BY channel;`
        ],
        wrong: [
          `SELECT channel, strftime('%Y-%m', payment_date) AS month, SUM(amount) AS cash FROM payments WHERE payment_date >= '2026-08-01' GROUP BY channel, month;`,
          `SELECT channel, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-08' THEN 1 ELSE 0 END) AS cash_aug, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-09' THEN 1 ELSE 0 END) AS cash_sep, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-10' THEN 1 ELSE 0 END) AS cash_oct FROM payments GROUP BY channel;`,
          `SELECT channel, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-08' THEN amount ELSE 0 END) AS cash_aug, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-09' THEN amount ELSE 0 END) AS cash_sep, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-10' THEN amount ELSE 0 END) AS cash_oct FROM payments WHERE amount > 0 GROUP BY channel;`,
          `SELECT channel, SUM(CASE WHEN strftime('%m', payment_date) = '2026-08' THEN amount ELSE 0 END) AS cash_aug, SUM(CASE WHEN strftime('%m', payment_date) = '2026-09' THEN amount ELSE 0 END) AS cash_sep, SUM(CASE WHEN strftime('%m', payment_date) = '2026-10' THEN amount ELSE 0 END) AS cash_oct FROM payments GROUP BY channel;`,
          `SELECT SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-08' THEN amount ELSE 0 END) AS cash_aug, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-09' THEN amount ELSE 0 END) AS cash_sep, SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-10' THEN amount ELSE 0 END) AS cash_oct, COUNT(*) AS rows_count FROM payments;`
        ],
        traps: [
          { re: /\bGROUP\s+BY\s+\w+\s*,/i, msg: 'This gives one row per channel and month. Group by <code>channel</code> only.' },
          { re: /strftime\s*\(\s*'%m'/i, msg: '<code>%m</code> gives only the month, like 08, and that never equals 2026-08. Use <code>%Y-%m</code>.' },
          { re: /\bTHEN\s+1\b/i, msg: '<code>THEN 1</code> counts payments. Citra wants the total, so write <code>THEN amount</code>.' },
          { re: /\bWHERE\b[^;]*\bamount\b/i, msg: `Citra wants the negative and zero amounts in, so don't filter on <code>amount</code>.` }
        ],
        hints: ['Each SUM holds a CASE that gives the amount in its own month and 0 in any other.', `<code>SUM(CASE WHEN strftime('%Y-%m', payment_date) = '2026-08' THEN amount ELSE 0 END) AS cash_aug</code>, and the same for the other two.`],
        win: 'Auto-debit brings in the most, all three months. It never calls in sick.',
        pattern: { sql: `SELECT col_a,\n  SUM(CASE WHEN month_col = '2026-09' THEN amount ELSE 0 END) AS sep,\n  SUM(CASE WHEN month_col = '2026-10' THEN amount ELSE 0 END) AS oct\nFROM table_name\nGROUP BY col_a;`, note: 'Cross-tab: months as columns' }
      },
      {
        id: '8.18',
        title: 'Everyone under a manager',
        from: 'Citra, Head of Collection',
        teach: `<p><code>WITH RECURSIVE</code> can also walk down a [[hierarchy]]. Start with one person's direct reports at depth 1. Then join <code>collectors</code> to the list so far to find their reports, at depth + 1. It stops when nobody is left.</p>`,
        other: 'SQL Server and Oracle write <code>WITH</code> without RECURSIVE. Oracle also wants the column names in brackets after the CTE name.',
        ex: [
          ['WITH RECURSIVE team_tree AS (', 'Build a list called team_tree that'],
          ['  SELECT collector_id, collector_name, 1 AS depth', 'starts with the ID and name at depth 1'],
          ['  FROM collectors', 'taken from collectors'],
          ['  WHERE supervisor_id = 1', 'for everyone reporting to collector 1,'],
          ['  UNION ALL', 'then keeps adding'],
          ['  SELECT k.collector_id, k.collector_name, t.depth + 1', 'each person, one level deeper,'],
          ['  FROM collectors k', 'from collectors'],
          ['  JOIN team_tree t ON k.supervisor_id = t.collector_id', 'whose boss is already in the list,'],
          [')', 'until a step finds nobody,'],
          ['SELECT collector_id, collector_name, depth', 'and show each ID, name and depth'],
          ['FROM team_tree', 'from that list,'],
          ['ORDER BY depth, collector_id', 'top of the tree first,'],
          ['LIMIT 8;', 'first 8 rows only.']
        ],
        task: 'Budi Anggraini, collector 3, is on leave next month. I need everybody under him, at every level, so I know who to ask. <code>collector_id</code>, <code>collector_name</code> and <code>depth</code>: 1 for his direct reports, 2 for theirs. Not Budi himself.',
        starter: `WITH RECURSIVE team_tree AS (\n  SELECT collector_id, collector_name, 1 AS depth\n  FROM collectors\n  WHERE supervisor_id = ____\n  UNION ALL\n  SELECT k.collector_id, k.collector_name, t.depth + ____\n  FROM collectors k\n  JOIN team_tree t ON k.supervisor_id = ____\n)\nSELECT collector_id, collector_name, depth\nFROM team_tree;`,
        fill: ['3', '1', 't.collector_id'],
        solution: `WITH RECURSIVE team_tree AS (
  SELECT collector_id, collector_name, 1 AS depth
  FROM collectors
  WHERE supervisor_id = 3
  UNION ALL
  SELECT k.collector_id, k.collector_name, t.depth + 1
  FROM collectors k
  JOIN team_tree t
    ON k.supervisor_id = t.collector_id
)
SELECT collector_id, collector_name, depth
FROM team_tree;`,
        requires: [
          { re: /\bWITH\s+RECURSIVE\b/i, msg: `This finds two levels. With a third one you'd miss people. Use <code>WITH RECURSIVE</code>.` }
        ],
        altSolutions: [
          `WITH RECURSIVE team_tree AS (SELECT collector_id, collector_name, 0 AS depth FROM collectors WHERE collector_id = 3 UNION ALL SELECT k.collector_id, k.collector_name, t.depth + 1 FROM collectors k JOIN team_tree t ON k.supervisor_id = t.collector_id) SELECT collector_id, collector_name, depth FROM team_tree WHERE depth > 0 ORDER BY depth, collector_id;`,
          `WITH RECURSIVE team_tree AS (SELECT collector_id, collector_name, 1 AS depth FROM collectors WHERE supervisor_id = 3 UNION SELECT k.collector_id, k.collector_name, t.depth + 1 FROM team_tree t JOIN collectors k ON t.collector_id = k.supervisor_id) SELECT * FROM team_tree;`
        ],
        wrong: [
          `SELECT collector_id, collector_name, 1 AS depth FROM collectors WHERE supervisor_id = 3;`,
          `WITH RECURSIVE team_tree AS (SELECT collector_id, collector_name, 0 AS depth FROM collectors WHERE collector_id = 3 UNION ALL SELECT k.collector_id, k.collector_name, t.depth + 1 FROM collectors k JOIN team_tree t ON k.supervisor_id = t.collector_id) SELECT collector_id, collector_name, depth FROM team_tree;`,
          `WITH RECURSIVE team_tree AS (SELECT collector_id, collector_name, 0 AS depth FROM collectors WHERE supervisor_id = 3 UNION ALL SELECT k.collector_id, k.collector_name, t.depth + 1 FROM collectors k JOIN team_tree t ON k.supervisor_id = t.collector_id) SELECT collector_id, collector_name, depth FROM team_tree;`,
          `SELECT k.collector_id, k.collector_name, 1 AS depth FROM collectors k WHERE k.supervisor_id = 3 UNION ALL SELECT k2.collector_id, k2.collector_name, 2 FROM collectors k JOIN collectors k2 ON k2.supervisor_id = k.collector_id WHERE k.supervisor_id = 3;`
        ],
        traps: [
          { re: /^(?![\s\S]*\bRECURSIVE\b)/i, msg: 'That finds a fixed number of levels. <code>WITH RECURSIVE</code> goes on until nobody is left.' },
          { re: /\b0\s+AS\s+depth\b[\s\S]*\bsupervisor_id\s*=\s*3\b/i, msg: 'Direct reports have depth 1, so start with <code>1 AS depth</code>.' },
          { re: /\bON\s+k\.collector_id\s*=\s*\w+\.supervisor_id\b/i, msg: 'This walks up to the boss. To go down, match <code>k.supervisor_id</code> to <code>t.collector_id</code>.' },
          { re: /\bcollector_id\s*=\s*3\b(?![\s\S]*\bdepth\s*>)/i, msg: 'Budi is in the result now. Start from <code>supervisor_id = 3</code>.' }
        ],
        hints: [`The first blank is Budi's ID. The list starts with everybody whose <code>supervisor_id</code> is 3.`, 'Each step is one level deeper, so the second blank adds 1.', `The last blank is <code>t.collector_id</code>, a boss who's already in the list. You should get 12 rows.`],
        win: `12 people. No wonder he's tired.`,
        pattern: { sql: `WITH RECURSIVE tree AS (\n  SELECT id_col, 1 AS depth\n  FROM people\n  WHERE boss_id = 3\n  UNION ALL\n  SELECT p.id_col, t.depth + 1\n  FROM people p\n  JOIN tree t ON p.boss_id = t.id_col\n)\nSELECT *\nFROM tree;`, note: 'Everyone under a manager, at any depth' }
      },

      /* ---------- Thinking like an engineer ---------- */
      {
        id: '8.19',
        type: 'quiz',
        title: 'One fact, one place',
        teach: `<p>A customer's phone is stored once, in <code>customers</code>. A loan holds only the <code>customer_id</code>, a [[foreign key]]. That's called [[normalized]]. It costs you a JOIN, but there's only one phone number to keep right.</p>`,
        question: 'Gita Saputra has three loans. A colleague wants to drop <code>customers</code> and copy her phone onto every loan row, so nobody needs a JOIN. What goes wrong when she gets a new number?',
        code: `SELECT l.loan_id, l.product, c.full_name, c.phone\nFROM loans l\nJOIN customers c ON c.customer_id = l.customer_id\nWHERE l.customer_id = 4;`,
        showCodeResult: true,
        check: { sql: `SELECT COUNT(*) FROM loans WHERE customer_id = 4`, equals: 3 },
        choices: [
          { t: 'Three rows must change. Miss one, and she has two phone numbers.', correct: true, why: 'Yes. With one row in <code>customers</code>, one change is enough.' },
          { t: 'The database refuses to store the same phone on three rows.', why: 'It would store them without complaint. Nothing keeps the copies the same later.' },
          { t: 'Nothing. One UPDATE changes all three rows.', why: 'That works today. But every system that writes to this table would have to do it too, every time.' },
          { t: 'Her loans are deleted when the phone changes.', why: `Changing a phone doesn't delete loans. The problem is two phone numbers for one person.` }
        ],
        win: 'One row to change, and all three loans have the new number.'
      },
      {
        id: '8.20',
        title: 'Why snapshots exist',
        from: 'Citra, Head of Collection',
        teach: '<p><code>loans</code> only knows today. When a DPD changes, the old value is gone. <code>loan_snapshots</code> is a [[snapshot]] table: one row per loan per month, saved at month end. Never add up its balances across months.</p>',
        ex: [
          [`SELECT snapshot_month, dpd, collectibility, outstanding`, `Show each month's DPD, grade and balance`],
          [`FROM loan_snapshots`, `from the snapshots,`],
          [`WHERE loan_id = 84`, `for loan 84,`],
          [`ORDER BY snapshot_month DESC`, `newest month first,`],
          [`LIMIT 5;`, `and stop after 5 rows.`]
        ],
        task: 'How many loans were in [[Kol 2]] at the end of June 2026? One number, <code>kol_2_loans</code>.',
        solution: `SELECT COUNT(*) AS kol_2_loans
FROM loan_snapshots
WHERE snapshot_month = '2026-06'
  AND collectibility = 2;`,
        altSolutions: [
          `SELECT SUM(CASE WHEN collectibility = 2 THEN 1 ELSE 0 END) AS kol_2_loans FROM loan_snapshots WHERE snapshot_month = '2026-06';`,
          `SELECT COUNT(loan_id) AS kol_2_loans FROM loan_snapshots WHERE collectibility = 2 AND snapshot_month = '2026-06';`
        ],
        wrong: [
          `SELECT COUNT(*) AS kol_2_loans FROM loans WHERE collectibility = 2;`,
          `SELECT COUNT(*) AS kol_2_loans FROM loans WHERE collectibility = 2 AND disbursed_date BETWEEN '2026-06-01' AND '2026-06-30';`,
          `SELECT COUNT(*) AS kol_2_loans FROM loan_snapshots WHERE collectibility = 2;`,
          `SELECT COUNT(*) AS kol_2_loans FROM loan_snapshots WHERE snapshot_month = '2026-06';`
        ],
        traps: [
          { re: /\bFROM\s+loans\b/i, msg: `<code>loans</code> only has today's grade. June is in <code>loan_snapshots</code>.` },
          { re: /^(?![\s\S]*2026-06)/i, msg: `Without a month this counts every loan once for each month. Filter on <code>snapshot_month = '2026-06'</code>.` },
          { re: /collection_activities/i, msg: 'Activities hold no Kol. Read <code>loan_snapshots</code>.' }
        ],
        hints: ['Filter on two columns, the month and the grade.', `<code>SELECT COUNT(*) AS kol_2_loans FROM loan_snapshots WHERE snapshot_month = '2026-06' AND collectibility = 2</code>`],
        win: `53 in June. I had 50 in my head, that's October.`,
        pattern: { sql: `SELECT COUNT(*) AS row_count\nFROM snapshot_table\nWHERE snapshot_month = '2026-06'\n  AND col_a = 2;`, note: 'Look back in time with a snapshot table' }
      },
      {
        id: '8.21',
        type: 'quiz',
        title: 'Why typed text stays out of SQL',
        teach: `<p>A search box that pastes your text into its SQL sends <code>WHERE full_name = 'Gita'</code>. Type a quote, and what comes after it runs as SQL. That's [[SQL injection]].</p><p>A [[parameter]] is sent apart from the SQL, which only says <code>full_name = ?</code>.</p>`,
        question: `A search screen pastes the typed name into its SQL. Somebody typed <code>x' OR '1' = '1</code>, and this is what the database got. What's the right fix?`,
        code: `SELECT COUNT(*) AS rows_returned\nFROM customers\nWHERE full_name = 'x' OR '1' = '1';`,
        showCodeResult: true,
        check: { sql: `SELECT COUNT(*) FROM customers WHERE full_name = 'x' OR '1' = '1'`, equals: 423 },
        choices: [
          { t: 'Send the typed text as a parameter.', correct: true, why: 'Yes. The database then looks for a person with that odd name and finds nobody.' },
          { t: 'Block the word OR in the search box.', why: 'There are many other ways to write it, and real names contain those letters too.' },
          { t: 'Hide the result when too many rows come back.', why: 'The query has already run by then. The next one might delete something.' },
          { t: 'Remind staff to type carefully.', why: 'Whoever typed this was very careful. The system has to hold against anything people type.' }
        ],
        win: `'1' = '1' is always true, so it counted all 423 customers.`
      },
      {
        id: '8.22',
        title: 'First look at a shared table',
        from: 'Reza, senior analyst',
        teach: `<p>On a shared database, your heavy query slows down everybody. On a table you don't know:</p><ul><li>Try it on [[staging]] first.</li><li>Name the columns, no <code>SELECT *</code>.</li><li>Filter on a date or an ID.</li><li>Add a <code>LIMIT</code>.</li></ul>`,
        other: `On BigQuery a <code>LIMIT</code> usually doesn't make the query cheaper. Fewer columns and a filter on the partition column do.`,
        ex: [
          [`SELECT activity_id, activity_date, result`, `Show three named columns`],
          [`FROM collection_activities`, `from the activities table,`],
          [`WHERE activity_date >= '2026-10-20'`, `from 20 October on,`],
          [`ORDER BY activity_date, activity_id`, `earliest first,`],
          [`LIMIT 5;`, `and stop after 5 rows.`]
        ],
        task: `Say <code>payments</code> is a [[production]] table with years of data, and you've never opened it. Take a first look: <code>loan_id</code>, <code>payment_date</code> and <code>amount</code> from 2026-10-01 on, by <code>payment_date</code>, then <code>payment_id</code>. Stop at 20 rows.`,
        solution: `SELECT loan_id, payment_date, amount
FROM payments
WHERE payment_date >= '2026-10-01'
ORDER BY payment_date, payment_id
LIMIT 20;`,
        altSolutions: [
          `SELECT loan_id, payment_date, amount FROM payments WHERE payment_date > '2026-09-30' ORDER BY payment_date, payment_id LIMIT 20;`
        ],
        requires: [
          { re: /\bLIMIT\s+20\b/i, msg: 'The rows are right. End the first look with <code>LIMIT 20</code>.' },
          { re: /\bWHERE\b[\s\S]*payment_date/i, msg: `The rows are right. Filter on the date too, so the database skips the years you don't need.` }
        ],
        wrong: [
          `SELECT loan_id, payment_date, amount FROM payments WHERE payment_date >= '2026-10-01' ORDER BY payment_date, payment_id;`,
          `SELECT * FROM payments WHERE payment_date >= '2026-10-01' ORDER BY payment_date, payment_id LIMIT 20;`,
          `SELECT loan_id, payment_date, amount FROM payments ORDER BY payment_date, payment_id LIMIT 20;`,
          `SELECT loan_id, payment_date, amount FROM payments WHERE payment_date >= '2026-10-01' ORDER BY amount DESC LIMIT 20;`
        ],
        traps: [
          { re: /\bSELECT\s+\*/i, msg: 'This pulls every column. Name the three you need.' },
          { re: /^(?![\s\S]*\bLIMIT\b)/i, msg: `You don't know yet how many rows a month has. Add a <code>LIMIT</code>.` },
          { re: /\bORDER\s+BY\s+amount\b/i, msg: 'Reza wants it by date, not by amount.' }
        ],
        hints: ['Name the three columns, then filter on the date.', `<code>ORDER BY payment_date, payment_id</code>. A sort column doesn't have to be in your list.`, 'End with <code>LIMIT 20</code>.'],
        win: `Fine. Last month somebody took the whole table and the branches couldn't log in.`,
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name\nWHERE date_col >= '2026-10-01'\nLIMIT 20;`, note: 'A first look at a big shared table' }
      },
      {
        id: '8.23',
        type: 'quiz',
        title: 'Never fix production by hand',
        teach: '<p>Production is real customers and real money, and your login there should be [[read-only]]. When data is wrong, you prove it and report it. The team that owns the system fixes it through the [[change process]]. A fix by hand leaves no [[audit trail]].</p>',
        question: 'Your check finds six loans with the wrong Kol in production. Your script fixed them on a test copy, and you happen to have write access. A manager says: fix it today. What do you do?',
        choices: [
          { t: 'Raise an urgent defect with the query, the six loan IDs, the Kol they have and the Kol they should have.', correct: true, why: 'Yes. They approve it, test it and log it. They also find the cause, or the next batch may write the same wrong grades.' },
          { t: 'Run the script in production inside a transaction, so ROLLBACK can save you.', why: 'A transaction protects you from a bad statement. Still nobody approved it, and nobody can see why the data changed.' },
          { t: 'Run the update now and tell everyone afterwards.', why: 'Auditors look for exactly this. And the fault that caused it is still there.' },
          { t: 'Export the six loans to Excel and correct them there.', why: 'The system stays wrong, and now customer data sits on your laptop.' }
        ],
        win: `When the auditor asks who changed those loans, there's a ticket with a name.`
      },
      {
        id: '8.24',
        title: 'Share a sample safely',
        from: 'Maya, UAT lead',
        teach: `<p><code>||</code> joins text, like <code>&amp;</code> in Excel. <code>substr(phone, -4)</code> counts from the end and gives the last 4 characters. In a [[defect]] report, keep the IDs and hide names and numbers. The bank's data rules say what may be sent.</p>`,
        other: 'PostgreSQL returns the whole number for <code>substr(phone, -4)</code>. Use <code>RIGHT(phone, 4)</code> there and on SQL Server, which joins text with <code>+</code>.',
        ex: [
          [`SELECT branch_name,`, `Show each branch's name`],
          [`  substr(branch_name, 1, 3) || '...' || substr(branch_name, -3) AS short_name`, `and a short name, joining its first 3 characters, three dots and its last 3,`],
          [`FROM branches`, `from the branches table,`],
          [`LIMIT 3;`, `and stop after 3 rows.`]
        ],
        task: 'IT wants to see who shares a phone number, but not the names or numbers. Every customer whose <code>phone</code> is on more than one row: <code>customer_id</code>, <code>masked_name</code> (first letter of <code>full_name</code>, then <code>***</code>), <code>masked_phone</code> (first 4 characters, <code>-****-</code>, last 4).',
        solution: `SELECT customer_id,
  substr(full_name, 1, 1) || '***' AS masked_name,
  substr(phone, 1, 4) || '-****-' || substr(phone, -4) AS masked_phone
FROM customers
WHERE phone IN (
  SELECT phone
  FROM customers
  GROUP BY phone
  HAVING COUNT(*) > 1
);`,
        altSolutions: [
          `WITH shared AS (SELECT phone FROM customers GROUP BY phone HAVING COUNT(*) > 1) SELECT c.customer_id, substr(c.full_name, 1, 1) || '***' AS masked_name, substr(c.phone, 1, 4) || '-****-' || substr(c.phone, length(c.phone) - 3) AS masked_phone FROM customers c JOIN shared s ON s.phone = c.phone;`
        ],
        requires: [{ re: /\|\|/, msg: `The result is right. Now build the masks with <code>||</code>, that's what this one is for.` }],
        wrong: [
          `SELECT customer_id, full_name AS masked_name, phone AS masked_phone FROM customers WHERE phone IN (SELECT phone FROM customers GROUP BY phone HAVING COUNT(*) > 1);`,
          `SELECT customer_id, substr(full_name, 1, 1) || '***' AS masked_name, substr(phone, 1, 4) || '-****-' || substr(phone, -4) AS masked_phone FROM customers;`,
          `SELECT customer_id, substr(full_name, 1, 1) || '***' AS masked_name, substr(phone, 1, 4) || '-****-' || substr(phone, 4) AS masked_phone FROM customers WHERE phone IN (SELECT phone FROM customers GROUP BY phone HAVING COUNT(*) > 1);`
        ],
        traps: [
          { re: /substr\s*\(\s*\w*\.?phone\s*,\s*4\s*\)/i, msg: 'Counting from the front, this keeps most of the number. <code>substr(phone, -4)</code> counts from the end.' },
          { re: /^(?![\s\S]*\bHAVING\b)(?![\s\S]*\bOVER\b)/i, msg: 'Only customers who share a phone. Find those with <code>GROUP BY phone HAVING COUNT(*) &gt; 1</code> in a subquery.' }
        ],
        hints: ['<code>WHERE phone IN (...)</code>, with a subquery that groups by <code>phone</code> and keeps those with more than one row.', `<code>masked_name</code> is <code>substr(full_name, 1, 1) || '***'</code>.`, `<code>masked_phone</code> is <code>substr(phone, 1, 4) || '-****-' || substr(phone, -4)</code>.`],
        win: 'Good. Now IT knows 85 and 172 share a number, but no names.',
        pattern: { sql: `SELECT id,\n  substr(col_a, 1, 4) || '-****-' || substr(col_a, -4) AS masked_a\nFROM table_name;`, note: 'Mask a value before you share a sample' }
      },

      /* ---------- Putting it together ---------- */
      {
        id: '8.25',
        type: 'fix',
        title: `Review a colleague's query`,
        from: 'Tasya, fellow trainee',
        teach: '<p>Check the numbers first, the looks second. <code>FROM a, b</code> with the link in WHERE is an old JOIN: forget the link and every row meets every row. Write <code>JOIN ... ON</code>. <code>ORDER BY 4</code> means the fourth column. Write its name.</p>',
        ex: [
          ['SELECT b.region,', 'For each region, show its name,'],
          ['  COUNT(*) AS loans,', 'its number of loans'],
          [`  ROUND(100.0 * SUM(CASE WHEN l.product = 'KTA' THEN 1 ELSE 0 END) / COUNT(*), 2) AS kta_pct`, 'and the percent that are KTA,'],
          ['FROM loans l', 'from loans'],
          ['JOIN branches b ON b.branch_id = l.branch_id', 'matched to their branch,'],
          [`WHERE l.status <> 'Written Off'`, 'leaving out write-offs,'],
          ['GROUP BY b.region', 'with one row per region,'],
          ['ORDER BY kta_pct DESC;', 'highest share first.']
        ],
        task: 'This goes to Citra today. Can you look first? NPL share per product, Payroll customers, no Written Off loans. Fix the numbers, then use JOIN with ON, table aliases, and the columns <code>product</code>, <code>loans</code>, <code>outstanding</code>, <code>npl_ratio_pct</code> (2 decimals), highest first.',
        starter: `select product, count(*), sum(loans.outstanding),
round(100.0 * sum(case when collectibility > 3 then loans.outstanding else 0 end) / sum(loans.outstanding), 2)
from loans, customers
where loans.customer_id = customers.customer_id
and employment = 'Payroll'
group by product
order by 4 desc;`,
        solution: `SELECT l.product,
  COUNT(*) AS loans,
  SUM(l.outstanding) AS outstanding,
  ROUND(100.0 * SUM(CASE WHEN l.collectibility >= 3 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS npl_ratio_pct
FROM loans l
JOIN customers c
  ON c.customer_id = l.customer_id
WHERE c.employment = 'Payroll'
  AND l.status <> 'Written Off'
GROUP BY l.product
ORDER BY npl_ratio_pct DESC;`,
        ordered: 'npl_ratio_pct',
        requires: [
          { re: /\bJOIN\b[\s\S]*\bON\b/i, msg: 'Right numbers. Now replace <code>FROM loans, customers</code> with <code>JOIN ... ON</code>.' },
          { re: /\bFROM\s+\w+\s+(?:AS\s+)?\w+\s+(?:INNER\s+|LEFT\s+)?JOIN\s+\w+\s+(?:AS\s+)?\w+\s+ON\b/i, msg: 'Right numbers. Give each table a short alias: <code>FROM loans l JOIN customers c ON ...</code>' },
          { re: /\bAS\s+loans\b/i, msg: 'Right numbers. Name the count: <code>AS loans</code>.' },
          { re: /\bAS\s+outstanding\b/i, msg: 'Right numbers. Name the total: <code>AS outstanding</code>.' },
          { re: /\bAS\s+npl_ratio_pct\b/i, msg: 'Right numbers. Name the last column: <code>AS npl_ratio_pct</code>.' },
          { re: /^(?![\s\S]*\bORDER\s+BY\s+\d)/i, msg: 'Right numbers. Sort by the name: <code>ORDER BY npl_ratio_pct DESC</code>.' }
        ],
        altSolutions: [
          `WITH product_totals AS (SELECT l.product, COUNT(*) AS loans, SUM(l.outstanding) AS outstanding, SUM(CASE WHEN l.collectibility >= 3 THEN l.outstanding ELSE 0 END) AS npl_balance FROM loans l JOIN customers c ON c.customer_id = l.customer_id WHERE c.employment = 'Payroll' AND l.status <> 'Written Off' GROUP BY l.product) SELECT t.product, t.loans, t.outstanding, ROUND(100.0 * t.npl_balance / t.outstanding, 2) AS npl_ratio_pct FROM product_totals t ORDER BY npl_ratio_pct DESC;`,
          `SELECT l.product, COUNT(*) AS loans, SUM(l.outstanding) AS outstanding, ROUND(SUM(CASE WHEN l.collectibility IN (3, 4, 5) THEN l.outstanding ELSE 0 END) * 100.0 / SUM(l.outstanding), 2) AS npl_ratio_pct FROM customers c INNER JOIN loans l ON l.customer_id = c.customer_id WHERE c.employment = 'Payroll' AND l.status IN ('Active', 'Restructured') GROUP BY l.product ORDER BY npl_ratio_pct DESC;`
        ],
        wrong: [
          `SELECT l.product, COUNT(*) AS loans, SUM(l.outstanding) AS outstanding, ROUND(100.0 * SUM(CASE WHEN l.collectibility > 3 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS npl_ratio_pct FROM loans l JOIN customers c ON c.customer_id = l.customer_id WHERE c.employment = 'Payroll' AND l.status <> 'Written Off' GROUP BY l.product ORDER BY npl_ratio_pct DESC;`,
          `SELECT l.product, COUNT(*) AS loans, SUM(l.outstanding) AS outstanding, ROUND(100.0 * SUM(CASE WHEN l.collectibility >= 3 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS npl_ratio_pct FROM loans l JOIN customers c ON c.customer_id = l.customer_id WHERE c.employment = 'Payroll' GROUP BY l.product ORDER BY npl_ratio_pct DESC;`,
          `SELECT l.product, COUNT(*) AS loans, SUM(l.outstanding) AS outstanding, ROUND(100.0 * SUM(CASE WHEN l.collectibility >= 3 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS npl_ratio_pct FROM loans l JOIN customers c ON c.customer_id = l.customer_id WHERE c.employment = 'Payroll' AND l.status <> 'Written Off' GROUP BY l.product ORDER BY npl_ratio_pct ASC;`,
          `SELECT product, COUNT(*) AS loans, SUM(loans.outstanding) AS outstanding, ROUND(100.0 * SUM(CASE WHEN collectibility >= 3 THEN loans.outstanding ELSE 0 END) / SUM(loans.outstanding), 2) AS npl_ratio_pct FROM loans, customers WHERE loans.customer_id = customers.customer_id AND employment = 'Payroll' AND status <> 'Written Off' GROUP BY product ORDER BY npl_ratio_pct DESC;`,
          `SELECT l.product, COUNT(*), SUM(l.outstanding), ROUND(100.0 * SUM(CASE WHEN l.collectibility >= 3 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) FROM loans l JOIN customers c ON c.customer_id = l.customer_id WHERE c.employment = 'Payroll' AND l.status <> 'Written Off' GROUP BY l.product ORDER BY 4 DESC;`,
          `SELECT product, COUNT(*) AS loans, SUM(outstanding) AS outstanding, ROUND(100.0 * SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS npl_ratio_pct FROM loans JOIN customers ON loans.customer_id = customers.customer_id WHERE employment = 'Payroll' AND status <> 'Written Off' GROUP BY product ORDER BY npl_ratio_pct DESC;`,
          `SELECT l.product, COUNT(*) AS loans, SUM(l.outstanding) AS outstanding, ROUND(100.0 * SUM(CASE WHEN l.collectibility >= 3 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS npl_ratio_pct FROM loans l JOIN customers c ON c.customer_id = l.customer_id WHERE c.employment = 'Payroll' AND l.status <> 'Written Off' GROUP BY l.product ORDER BY 4 DESC;`
        ],
        traps: [
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: 'Written Off loans are still in here. Add a filter on <code>status</code>.' },
          { re: /collectibility\s*>\s*3/i, msg: 'NPL includes Kol 3, and <code>&gt; 3</code> starts at Kol 4. Write <code>&gt;= 3</code>.' }
        ],
        hints: ['Two numbers are wrong. The draft includes write-offs, and its NPL test misses one grade.', `Add <code>l.status &lt;&gt; 'Written Off'</code> to the filter, and test <code>l.collectibility &gt;= 3</code>.`, '<code>FROM loans l JOIN customers c ON c.customer_id = l.customer_id</code>, a name for each computed column, and <code>ORDER BY npl_ratio_pct DESC</code>.'],
        win: 'So credit cards are the worst, not home loans. Citra would have seen that.',
        pattern: { sql: `-- Review order:\n-- 1. Right rows? Right filters?\n-- 2. Right numbers? 100.0, NULLs, fan-out\n-- 3. JOIN ... ON, aliases, AS names\n-- 4. One clause per line`, note: 'What to check in a query, in this order' }
      },
      {
        id: '8.26',
        type: 'quiz',
        title: 'Other databases: the first N rows',
        teach: `<p>SQL is mostly the same everywhere. Each [[dialect]] differs in the details, and the row limit is the first one you'll hit.</p><table class="plain"><tr><th>Database</th><th>First 10 rows</th></tr><tr><td>SQLite, PostgreSQL, MySQL, BigQuery</td><td><code>LIMIT 10</code></td></tr><tr><td>Oracle</td><td><code>FETCH FIRST 10 ROWS ONLY</code></td></tr><tr><td>SQL Server</td><td><code>SELECT TOP 10 ...</code></td></tr></table>`,
        question: 'Your reporting database is Oracle, and this query fails there. Which version gives the 10 largest loans?',
        code: `SELECT loan_id, outstanding\nFROM loans\nORDER BY outstanding DESC\nLIMIT 10;`,
        choices: [
          { t: 'SELECT loan_id, outstanding FROM loans ORDER BY outstanding DESC FETCH FIRST 10 ROWS ONLY;', correct: true, why: 'Yes. It works from Oracle 12c on. Older versions need ROWNUM around a sorted subquery.' },
          { t: 'SELECT TOP 10 loan_id, outstanding FROM loans ORDER BY outstanding DESC;', why: `That's SQL Server. Oracle doesn't know TOP.` },
          { t: 'SELECT loan_id, outstanding FROM loans WHERE ROWNUM <= 10 ORDER BY outstanding DESC;', why: 'It runs, but it takes any 10 rows first and sorts those. You get the wrong loans and no error.' },
          { t: 'The same query. LIMIT works everywhere.', why: `Oracle and SQL Server don't know LIMIT, so this stops with an error.` }
        ],
        win: `The same ten loans, in Oracle's words.`
      },
      {
        id: '8.27',
        type: 'quiz',
        title: 'Other databases: dates and text',
        teach: `<p>Dates and text break next. The Cheat sheet has more of these.</p><table class="plain"><tr><th>Database</th><th>Year and month</th><th>Join text</th></tr><tr><td>SQLite</td><td><code>strftime('%Y-%m', date_col)</code></td><td><code>text_a || text_b</code></td></tr><tr><td>Oracle, PostgreSQL</td><td><code>TO_CHAR(date_col, 'YYYY-MM')</code></td><td><code>text_a || text_b</code></td></tr><tr><td>SQL Server</td><td><code>FORMAT(date_col, 'yyyy-MM')</code></td><td><code>CONCAT(text_a, text_b)</code></td></tr><tr><td>BigQuery</td><td><code>FORMAT_DATE('%Y-%m', date_col)</code></td><td><code>CONCAT(text_a, text_b)</code></td></tr></table>`,
        question: 'A report moves to SQL Server, where <code>payment_date</code> is a DATE column. Which version of this label works there?',
        code: `SELECT loan_id || ' / ' || strftime('%Y-%m', payment_date) AS label\nFROM payments\nLIMIT 3;`,
        showCodeResult: true,
        choices: [
          { t: `SELECT TOP 3 CONCAT(loan_id, ' / ', FORMAT(payment_date, 'yyyy-MM')) AS label FROM payments;`, correct: true, why: 'Yes. Mind the capitals: in FORMAT, MM is the month and mm is minutes.' },
          { t: `SELECT TOP 3 loan_id || ' / ' || TO_CHAR(payment_date, 'YYYY-MM') AS label FROM payments;`, why: `SQL Server has no TO_CHAR. That's Oracle and PostgreSQL.` },
          { t: `SELECT CONCAT(CAST(loan_id AS STRING), ' / ', FORMAT_DATE('%Y-%m', payment_date)) AS label FROM payments LIMIT 3;`, why: `That's BigQuery. SQL Server has no FORMAT_DATE, and it uses TOP, not LIMIT.` },
          { t: `The same query. strftime is standard SQL.`, why: 'strftime belongs to SQLite.' }
        ],
        win: 'CONCAT and FORMAT, and the label comes out the same.'
      },
      {
        id: '8.28',
        mode: 'state',
        checkpoint: true,
        title: 'Checkpoint: a safe data fix',
        from: 'Citra, Head of Collection',
        teach: '<p>The order is always the same:</p><ul><li><b>Inspect:</b> SELECT the rows.</li><li><b>Begin</b> a transaction.</li><li><b>Change</b> only those rows.</li><li><b>Verify:</b> SELECT again.</li><li><b>Commit</b>, or ROLLBACK if it looks wrong.</li></ul><p>Kol 1 is 0 DPD, Kol 2 is 1 to 90, Kol 3 is 91 to 120, Kol 4 is 121 to 180, Kol 5 is above 180.</p>',
        task: 'Six loans have the wrong Kol for their DPD. Fix them on the test copy, all in one Run: a SELECT that shows them, BEGIN, an UPDATE of only those loans to the right grade, a SELECT that shows none are left, COMMIT.',
        solution: `SELECT loan_id, dpd, collectibility
FROM loans
WHERE collectibility <> ${KOL_RULE};

BEGIN;

UPDATE loans
SET collectibility = CASE WHEN dpd <= 120 THEN 3 ELSE 5 END
WHERE loan_id IN (84, 331, 336, 349, 386, 445);

SELECT COUNT(*) AS still_wrong
FROM loans
WHERE collectibility <> ${KOL_RULE};

COMMIT;`,
        stateQuery: `SELECT collectibility, COUNT(*) AS loans, SUM(dpd) AS total_dpd, SUM(outstanding) AS outstanding, SUM(status = 'Active') AS active_loans FROM loans GROUP BY collectibility`,
        requires: [
          { re: /\bSELECT\b[^;]*\bFROM\s+loans\b[^;]*;[\s\S]*\bBEGIN\b/i, msg: 'Fixed, but nobody saw the six first. Add a SELECT from <code>loans</code> above <code>BEGIN</code>.' },
          { re: /\bBEGIN\b[\s\S]*\bUPDATE\b/i, msg: 'The UPDATE ran without a way back. Put <code>BEGIN</code> before it.' },
          { re: /\bUPDATE\b[^;]*\bWHERE\b/i, msg: 'This rewrote all 502 rows. Add a <code>WHERE</code>, so you touch only the six.' },
          { re: /\bUPDATE\b[\s\S]*;\s*SELECT\b[^;]*\bFROM\s+loans\b[^;]*;[\s\S]*\bCOMMIT\b/i, msg: 'Now check it: a SELECT from <code>loans</code> after the UPDATE, and <code>COMMIT</code> at the end.' }
        ],
        altSolutions: [
          `SELECT loan_id, dpd, collectibility FROM loans WHERE loan_id IN (84, 331, 336, 349, 386, 445); BEGIN; UPDATE loans SET collectibility = 3 WHERE loan_id IN (84, 331, 336, 349); UPDATE loans SET collectibility = 5 WHERE loan_id IN (386, 445); SELECT loan_id, dpd, collectibility FROM loans WHERE loan_id IN (84, 331, 336, 349, 386, 445); COMMIT;`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN TRANSACTION; UPDATE loans SET collectibility = ${KOL_RULE} WHERE collectibility <> ${KOL_RULE}; SELECT COUNT(*) FROM loans WHERE collectibility <> ${KOL_RULE}; COMMIT;`
        ],
        wrong: [
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN; UPDATE loans SET collectibility = ${KOL_RULE}; SELECT COUNT(*) FROM loans WHERE collectibility <> ${KOL_RULE}; COMMIT;`,
          `UPDATE loans SET collectibility = ${KOL_RULE} WHERE collectibility <> ${KOL_RULE};`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN; UPDATE loans SET collectibility = 3 WHERE loan_id IN (84, 331, 336, 349); SELECT COUNT(*) FROM loans WHERE collectibility <> ${KOL_RULE}; COMMIT;`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN; UPDATE loans SET collectibility = 3 WHERE loan_id IN (84, 331, 336, 349, 386, 445); SELECT COUNT(*) FROM loans WHERE collectibility <> ${KOL_RULE}; COMMIT;`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN; UPDATE loans SET collectibility = ${KOL_RULE} WHERE collectibility <> ${KOL_RULE}; SELECT COUNT(*) FROM loans WHERE collectibility <> ${KOL_RULE};`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN; UPDATE loans SET collectibility = ${KOL_RULE} WHERE collectibility <> ${KOL_RULE}; SELECT COUNT(*) FROM loans WHERE collectibility <> ${KOL_RULE}; ROLLBACK;`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN; UPDATE loans SET collectibility = ${KOL_RULE} WHERE loan_id IN (SELECT loan_id FROM loans WHERE collectibility <> ${KOL_RULE}); COMMIT;`,
          `SELECT 1; BEGIN; UPDATE loans SET collectibility = ${KOL_RULE} WHERE collectibility <> ${KOL_RULE}; SELECT 1; COMMIT;`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE}; BEGIN; UPDATE loans SET collectibility = ${KOL_RULE}, status = 'Restructured' WHERE collectibility <> ${KOL_RULE}; SELECT COUNT(*) FROM loans WHERE collectibility <> ${KOL_RULE}; COMMIT;`,
          `SELECT * FROM loans WHERE collectibility <> ${KOL_RULE};`
        ],
        traps: [
          { re: /\bROLLBACK\b/i, msg: '<code>ROLLBACK</code> undoes the fix. End with <code>COMMIT</code>.' },
          { re: /^(?![\s\S]*\bUPDATE\b)/i, msg: 'Those are the six. Now add BEGIN, the UPDATE, the second SELECT and COMMIT.' },
          { re: /\bSET\s+collectibility\s*=\s*\d[\s\S]*;(?![\s\S]*\bUPDATE\b)/i, msg: `Not all six get the same grade. Two are above 180 DPD, that's Kol 5. The other four are Kol 3.` }
        ],
        hints: ['To find them: <code>WHERE collectibility &lt;&gt; CASE WHEN dpd = 0 THEN 1 ... END</code>, with the Kol limits from the lesson.', 'Four loans have 91 to 120 DPD and go to Kol 3. Two are above 180 and go to Kol 5.', '<code>SET collectibility = CASE WHEN dpd &lt;= 120 THEN 3 ELSE 5 END WHERE loan_id IN (...)</code> with the six IDs.'],
        win: 'Six fixed, none left. Send me that SQL, it goes in the ticket.',
        pattern: { sql: `-- 1. Inspect\nSELECT id_col, col_a FROM table_name WHERE condition;\n-- 2. Begin\nBEGIN;\n-- 3. Change\nUPDATE table_name SET col_a = 1 WHERE condition;\n-- 4. Verify\nSELECT COUNT(*) FROM table_name WHERE condition;\n-- 5. Commit (or ROLLBACK)\nCOMMIT;`, note: 'The safe data fix, start to finish' }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
