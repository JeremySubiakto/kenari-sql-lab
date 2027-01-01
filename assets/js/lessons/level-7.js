/* Level 7: use SQL to prove whether a collection system is right. */
(function (root) {
  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 7,
    title: 'System Checks',
    rank: 'System Checker',
    tagline: 'Zero rows means pass. Every row returned gets checked against the spec.',
    goal: 'Prove with SQL whether the collection system follows its own rules.',
    terms: {
      'defect': 'Something in a system that does not do what the spec says. Also called a bug.',
      'population': 'All the rows a check is meant to cover.',
      'reversal': 'An entry that cancels an earlier payment, often a negative amount.',
      'feed': 'Data that one system sends to another on a fixed schedule.',
      'allocation': 'The rules for which collector gets which loan.',
      'test pack': 'A set of checks run together, with one result line per check.',
      'spec': 'Short for specification. The document that says what a system must do.',
      'child table': 'The table that points to another one, such as payments pointing to loans.',
      'parent table': 'The table that is pointed to, such as loans for payments.',
      'release': 'A new version of a system going live.',
      'regression test': 'Old checks run again after a change, to see if something that worked is now broken.'
    },
    lessons: [
      {
        id: '7.1',
        title: 'Test a business rule',
        from: 'Maya, UAT lead',
        teach: '<p>In [[UAT]] you test whether a system does what its [[spec]] says. Write a query that returns only the rows that break the rule. Zero rows is a pass. Any row you get may be a [[defect]]. The example returns nothing, so that rule holds.</p>',
        ex: [
          ['SELECT loan_id, status, collectibility', "Show each loan's ID, status and stored grade"],
          ['FROM loans', 'from the loans table'],
          ["WHERE status = 'Written Off'", 'for written-off loans'],
          ['  AND collectibility <> 5;', 'whose grade is anything other than Kol 5.']
        ],
        exAllowEmpty: true,
        task: 'First rule in the spec: a loan more than 180 days late must be [[Kol 5]]. Does the system do that? <code>loan_id</code>, <code>dpd</code> and <code>collectibility</code> from <code>loans</code>, only the ones that break the rule.',
        solution: `SELECT loan_id, dpd, collectibility
FROM loans
WHERE dpd > 180
  AND collectibility <> 5;`,
        altSolutions: [
          `SELECT loan_id, dpd, collectibility
FROM loans
WHERE dpd >= 181
  AND collectibility < 5;`
        ],
        requires: [{ re: /dpd\s*(>\s*180|>=\s*181)\b|BETWEEN\s+181\b/i, msg: 'The rows match only because no loan is at exactly 180 today. More than 180 starts at 181, so write <code>dpd &gt; 180</code>.' }],
        wrong: [
          `SELECT loan_id, dpd, collectibility FROM loans WHERE dpd > 180;`,
          `SELECT loan_id, dpd, collectibility FROM loans WHERE dpd > 180 AND collectibility = 5;`,
          `SELECT loan_id, dpd, collectibility FROM loans WHERE collectibility <> 5;`,
          `SELECT loan_id, dpd, collectibility FROM loans WHERE dpd >= 180 AND collectibility <> 5;`
        ],
        traps: [
          { re: /collectibility\s*=\s*5/i, msg: 'That keeps the loans that follow the rule. Use <code>&lt;&gt;</code> to get the ones that break it.' },
          { re: /^(?![\s\S]*collectibility\s*(<>|!=|<))/i, msg: 'These are the loans the rule covers. Now test for the wrong grade too.' },
          { re: /^(?![\s\S]*\bdpd\s*>)/i, msg: 'The rule is only for loans more than 180 days late. Test <code>dpd</code> as well.' }
        ],
        hints: [`Two things are true for a loan that breaks the rule: it's that late, and its grade is wrong.`, 'Both tests go in <code>WHERE</code>, with <code>AND</code> between them.', '<code>WHERE dpd &gt; 180 AND collectibility &lt;&gt; 5</code>'],
        pattern: { sql: `SELECT id, col_a, stored_value\nFROM table_name\nWHERE col_a > 100\n  AND stored_value <> 'expected';`, note: 'Test a rule: return only the rows that break it' },
        win: 'Loans 386 and 445, still at Kol 4. IT gets a ticket.'
      },
      {
        id: '7.2',
        title: 'Work out the expected grade',
        from: 'Maya, UAT lead',
        teach: `<p>The right grade depends on the days late, so there's no fixed value to test. Work it out with <code>CASE</code> in a [[CTE]], call it <code>expected_kol</code>, and keep the rows where the stored grade is different.</p>`,
        ex: [
          ['WITH graded AS (', 'Make a first step called graded'],
          ['  SELECT loan_id, dpd, collectibility,', 'showing each loan, its DPD and stored grade,'],
          ['    CASE WHEN dpd <= 90 THEN 2 ELSE 3 END AS expected_kol', 'and the grade it should have, 2 up to 90 days and 3 after that,'],
          ['  FROM loans', 'from the loans table'],
          ['  WHERE dpd BETWEEN 1 AND 120', 'for loans 1 to 120 days late.'],
          [')', 'Then'],
          ['SELECT loan_id, dpd, collectibility, expected_kol', 'show those columns'],
          ['FROM graded', 'from that step,'],
          ['WHERE collectibility <> expected_kol;', 'keeping loans whose stored grade differs from the expected one.']
        ],
        task: 'Now the whole grading table from the spec.<table class="plain"><tr><th>DPD</th><th>Kol</th></tr><tr><td>0</td><td>1</td></tr><tr><td>1 to 90</td><td>2</td></tr><tr><td>91 to 120</td><td>3</td></tr><tr><td>121 to 180</td><td>4</td></tr><tr><td>above 180</td><td>5</td></tr></table><code>loan_id</code>, <code>dpd</code>, <code>collectibility</code> and <code>expected_kol</code>, only where the stored grade is wrong.',
        starter: `WITH graded AS (
  SELECT
    loan_id,
    dpd,
    collectibility,
    CASE
      WHEN dpd = 0 THEN ____
      WHEN dpd <= 90 THEN ____
      WHEN dpd <= ____ THEN 3
      WHEN dpd <= ____ THEN 4
      ELSE ____
    END AS expected_kol
  FROM loans
)
SELECT loan_id, dpd, collectibility, expected_kol
FROM graded
WHERE ____;`,
        fill: ['1', '2', '120', '180', '5', 'collectibility <> expected_kol'],
        solution: `WITH graded AS (
  SELECT
    loan_id,
    dpd,
    collectibility,
    CASE
      WHEN dpd = 0 THEN 1
      WHEN dpd <= 90 THEN 2
      WHEN dpd <= 120 THEN 3
      WHEN dpd <= 180 THEN 4
      ELSE 5
    END AS expected_kol
  FROM loans
)
SELECT loan_id, dpd, collectibility, expected_kol
FROM graded
WHERE collectibility <> expected_kol;`,
        altSolutions: [
          `SELECT loan_id, dpd, collectibility,
  CASE WHEN dpd = 0 THEN 1 WHEN dpd <= 90 THEN 2 WHEN dpd <= 120 THEN 3 WHEN dpd <= 180 THEN 4 ELSE 5 END AS expected_kol
FROM loans
WHERE collectibility <> CASE WHEN dpd = 0 THEN 1 WHEN dpd <= 90 THEN 2 WHEN dpd <= 120 THEN 3 WHEN dpd <= 180 THEN 4 ELSE 5 END;`,
          `SELECT loan_id, dpd, collectibility,
  CASE WHEN dpd > 180 THEN 5 WHEN dpd > 120 THEN 4 WHEN dpd > 90 THEN 3 WHEN dpd > 0 THEN 2 ELSE 1 END AS expected_kol
FROM loans
WHERE collectibility <> expected_kol;`,
          `WITH graded AS (
  SELECT loan_id, dpd, collectibility,
    CASE WHEN dpd = 0 THEN 1 WHEN dpd BETWEEN 1 AND 90 THEN 2 WHEN dpd BETWEEN 91 AND 120 THEN 3 WHEN dpd BETWEEN 121 AND 180 THEN 4 ELSE 5 END AS expected_kol
  FROM loans
)
SELECT loan_id, dpd, collectibility, expected_kol
FROM graded
WHERE collectibility <> expected_kol;`
        ],
        requires: [
          { re: /dpd\s*(<=\s*90|<\s*91|>\s*90|>=\s*91)\b|BETWEEN\s+\d+\s+AND\s+90\b|BETWEEN\s+91\b/i, msg: 'The rows match only because no loan is at exactly 90 today. DPD 90 is still Kol 2, and 91 is Kol 3.' },
          { re: /dpd\s*(<=\s*120|<\s*121|>\s*120|>=\s*121)\b|BETWEEN\s+\d+\s+AND\s+120\b|BETWEEN\s+121\b/i, msg: 'The rows match only because no loan is at exactly 120 today. DPD 120 is still Kol 3, and 121 is Kol 4.' },
          { re: /dpd\s*(<=\s*180|<\s*181|>\s*180|>=\s*181)\b|BETWEEN\s+\d+\s+AND\s+180\b|BETWEEN\s+181\b/i, msg: 'The rows match only because no loan is at exactly 180 today. DPD 180 is still Kol 4, and 181 is Kol 5.' }
        ],
        wrong: [
          `SELECT loan_id, dpd, collectibility, CASE WHEN dpd = 0 THEN 1 WHEN dpd <= 90 THEN 2 WHEN dpd <= 120 THEN 3 WHEN dpd <= 180 THEN 4 ELSE 5 END AS expected_kol FROM loans;`,
          `SELECT loan_id, dpd, collectibility, CASE WHEN dpd = 0 THEN 1 WHEN dpd <= 90 THEN 2 WHEN dpd <= 120 THEN 3 WHEN dpd <= 180 THEN 4 ELSE 5 END AS expected_kol FROM loans WHERE collectibility = expected_kol;`,
          `SELECT loan_id, dpd, collectibility, CASE WHEN dpd = 0 THEN 1 WHEN dpd <= 100 THEN 2 WHEN dpd <= 120 THEN 3 WHEN dpd <= 180 THEN 4 ELSE 5 END AS expected_kol FROM loans WHERE collectibility <> expected_kol;`,
          `SELECT loan_id, dpd, collectibility, CASE WHEN dpd = 0 THEN 1 WHEN dpd < 90 THEN 2 WHEN dpd <= 120 THEN 3 WHEN dpd <= 180 THEN 4 ELSE 5 END AS expected_kol FROM loans WHERE collectibility <> expected_kol;`,
          `SELECT loan_id, dpd, collectibility, CASE WHEN dpd = 0 THEN 1 WHEN dpd <= 91 THEN 2 WHEN dpd <= 120 THEN 3 WHEN dpd <= 180 THEN 4 ELSE 5 END AS expected_kol FROM loans WHERE collectibility <> expected_kol;`
        ],
        traps: [
          { re: /^(?![\s\S]*\bWHERE\b)/i, msg: 'You have the expected grade. Now keep only the rows where the stored grade is different.' },
          { re: /collectibility\s*=\s*expected_kol/i, msg: 'That keeps the loans with the right grade. Use <code>&lt;&gt;</code> to get the wrong ones.' },
          { re: /dpd\s*<=\s*(?!0\b|90\b|120\b|180\b)\d+/i, msg: 'Check your limits. With <code>&lt;=</code>, the upper ends are 90, 120 and 180.' }
        ],
        hints: ['The first five blanks come from the table, lowest DPD first.', 'The first <code>WHEN</code> that is true wins, so each line only needs its upper end.', 'In order: <code>1</code>, <code>2</code>, <code>120</code>, <code>180</code>, <code>5</code>, and at the end <code>collectibility &lt;&gt; expected_kol</code>'],
        pattern: { sql: `WITH checked AS (\n  SELECT id, stored_value,\n    CASE ... END AS expected_value\n  FROM table_name\n)\nSELECT *\nFROM checked\nWHERE stored_value <> expected_value;`, note: 'Test a rule against a value you calculate' },
        win: `Four of those belong in the [[NPL]] numbers and aren't there. Not good.`,
      },
      {
        id: '7.3',
        type: 'quiz',
        title: 'Can you trust zero rows?',
        teach: '<p>A typo in a filter also gives zero rows, and then nothing was tested. Count the rows the check covers first. Auditors call them the [[population]].</p>',
        question: 'This check should prove that every written-off loan is at Kol 5. It returns nothing. What do you do before you write PASS?',
        code: `SELECT loan_id, collectibility\nFROM loans\nWHERE status = 'WRITTEN OFF'\n  AND collectibility <> 5;`,
        showCodeResult: true,
        check: { sql: `SELECT COUNT(*) FROM loans WHERE status = 'WRITTEN OFF'`, equals: 0 },
        choices: [
          { t: 'Count how many loans the status filter finds', correct: true, why: `Yes. It finds 0, because the data says <code>Written Off</code>. Spelled like that, the check covers 23 loans and still returns nothing. That's a real pass.` },
          { t: 'Write PASS, zero rows is a pass', why: 'Only if the check looked at the right rows. This filter matches no loan at all, so nothing was tested.' },
          { t: 'Report a defect, a check should always return something', why: 'On a healthy system most checks return nothing. The problem here is the filter text.' },
          { t: 'Add ORDER BY loan_id and run it again', why: 'There are no rows to sort. It stays empty.' }
        ],
        win: 'With the right spelling: 23 loans tested, 0 failed.'
      },
      {
        id: '7.4',
        title: 'Profile a table you have never seen',
        from: 'Maya, UAT lead',
        teach: '<p>Look at a new table before you test it. <code>COUNT(*)</code> is all rows, <code>COUNT(col)</code> only the filled ones, <code>COUNT(DISTINCT col)</code> the different values. <code>MIN</code> and <code>MAX</code> show the range.</p>',
        ex: [
          [`SELECT COUNT(*) AS total_rows,`, `Show how many rows there are,`],
          [`  COUNT(ptp_date) AS ptp_dates,`, `how many have a promised date,`],
          [`  COUNT(DISTINCT result) AS distinct_results,`, `how many different results appear,`],
          [`  MIN(activity_date) AS first_activity,`, `the earliest activity`],
          [`  MAX(activity_date) AS last_activity`, `and the latest,`],
          [`FROM collection_activities;`, `from the activities table.`]
        ],
        task: 'The next [[release]] changes the customer file. What does it look like today? One row from <code>customers</code>: <code>total_rows</code>, <code>phones</code> (filled), <code>distinct_phones</code>, <code>emails</code> (filled), <code>distinct_cities</code>, and <code>first_joined</code> and <code>last_joined</code> from <code>joined_date</code>.',
        solution: `SELECT COUNT(*) AS total_rows,
  COUNT(phone) AS phones,
  COUNT(DISTINCT phone) AS distinct_phones,
  COUNT(email) AS emails,
  COUNT(DISTINCT city) AS distinct_cities,
  MIN(joined_date) AS first_joined,
  MAX(joined_date) AS last_joined
FROM customers;`,
        altSolutions: [
          `SELECT COUNT(customer_id) AS total_rows, SUM(CASE WHEN phone IS NOT NULL THEN 1 ELSE 0 END) AS phones, COUNT(DISTINCT phone) AS distinct_phones, SUM(CASE WHEN email IS NOT NULL THEN 1 ELSE 0 END) AS emails, COUNT(DISTINCT city) AS distinct_cities, MIN(joined_date) AS first_joined, MAX(joined_date) AS last_joined FROM customers;`
        ],
        wrong: [
          `SELECT COUNT(*) AS total_rows, COUNT(*) AS phones, COUNT(DISTINCT phone) AS distinct_phones, COUNT(email) AS emails, COUNT(DISTINCT city) AS distinct_cities, MIN(joined_date) AS first_joined, MAX(joined_date) AS last_joined FROM customers;`,
          `SELECT COUNT(*) AS total_rows, COUNT(phone) AS phones, COUNT(phone) AS distinct_phones, COUNT(email) AS emails, COUNT(DISTINCT city) AS distinct_cities, MIN(joined_date) AS first_joined, MAX(joined_date) AS last_joined FROM customers;`,
          `SELECT COUNT(*) AS total_rows, COUNT(phone) AS phones, COUNT(DISTINCT phone) AS distinct_phones, COUNT(email) AS emails, COUNT(city) AS distinct_cities, MIN(joined_date) AS first_joined, MAX(joined_date) AS last_joined FROM customers;`
        ],
        traps: [
          { re: /COUNT\s*\(\s*\*\s*\)\s*AS\s+(phones|emails)/i, msg: '<code>COUNT(*)</code> counts every row. For the filled ones, name the column: <code>COUNT(phone)</code>.' },
          { re: /COUNT\s*\(\s*(phone|city)\s*\)\s*AS\s+distinct/i, msg: '<code>DISTINCT</code> goes inside the brackets: <code>COUNT(DISTINCT phone)</code>.' }
        ],
        hints: [`It's one row, so there's no <code>GROUP BY</code>. Every column is an [[aggregate]].`, 'Filled: <code>COUNT(phone)</code>. Different: <code>COUNT(DISTINCT phone)</code>.', 'The dates are <code>MIN(joined_date)</code> and <code>MAX(joined_date)</code>.'],
        win: `35 cities? We're in 11. Oh, the spelling. Leave it for now.`,
        pattern: { sql: `SELECT COUNT(*) AS total_rows,\n  COUNT(col_a) AS col_a_filled,\n  COUNT(DISTINCT col_a) AS col_a_distinct,\n  MIN(col_b) AS lowest,\n  MAX(col_b) AS highest\nFROM table_name;`, note: 'Profile a table you have never seen' }
      },
      {
        id: '7.5',
        title: 'Find duplicates',
        from: 'Pak Surya, collection system owner',
        teach: '<p>A copy gets its own <code>activity_id</code>, so leave that column out. Group by the columns that describe the event, and keep the groups with <code>HAVING COUNT(*) &gt; 1</code>.</p>',
        ex: [
          ['SELECT loan_id, collector_id, COUNT(*) AS times_assigned', 'Show each loan and collector with a count of their assignments'],
          ['FROM loan_assignments', 'from the assignments table,'],
          ['GROUP BY loan_id, collector_id', 'one row per loan and collector pair,'],
          ['HAVING COUNT(*) > 1;', 'keeping only pairs that appear more than once.']
        ],
        task: `People say my system logs things twice. It doesn't. Please check: activities with the same <code>loan_id</code>, <code>collector_id</code>, <code>activity_date</code>, <code>activity_type</code> and <code>result</code>, more than once. Those five columns plus <code>times_logged</code>.`,
        solution: `SELECT loan_id, collector_id, activity_date, activity_type, result, COUNT(*) AS times_logged
FROM collection_activities
GROUP BY loan_id, collector_id, activity_date, activity_type, result
HAVING COUNT(*) > 1;`,
        altSolutions: [
          `SELECT loan_id, collector_id, activity_date, activity_type, result, COUNT(*) AS times_logged
FROM collection_activities
GROUP BY 1, 2, 3, 4, 5
HAVING times_logged >= 2;`
        ],
        wrong: [
          `SELECT loan_id, collector_id, activity_date, activity_type, result, COUNT(*) AS times_logged FROM collection_activities GROUP BY loan_id, activity_date HAVING COUNT(*) > 1;`,
          `SELECT loan_id, collector_id, activity_date, activity_type, result, COUNT(*) AS times_logged FROM collection_activities GROUP BY loan_id, collector_id, activity_date, activity_type, result;`,
          `SELECT loan_id, collector_id, activity_date, activity_type, result, COUNT(*) AS times_logged FROM collection_activities GROUP BY activity_id, loan_id, collector_id, activity_date, activity_type, result HAVING COUNT(*) > 1;`
        ],
        traps: [
          { re: /GROUP\s+BY[^;]*\bactivity_id\b/i, msg: '<code>activity_id</code> is different on every row, so grouping by it never finds a copy. Leave it out.' },
          { re: /\bDISTINCT\b/i, msg: '<code>DISTINCT</code> hides the copies. You want to find them, so use <code>GROUP BY</code> and <code>HAVING</code>.' }
        ],
        hints: ['The five columns together are one event. Count the rows per event.', 'All five go in <code>GROUP BY</code>. The test on the count goes in <code>HAVING</code>.', '<code>HAVING COUNT(*) &gt; 1</code>'],
        pattern: { sql: `SELECT col_a, col_b, COUNT(*) AS copies\nFROM table_name\nGROUP BY col_a, col_b\nHAVING COUNT(*) > 1;`, note: 'Find duplicates by the columns that define one event' },
        win: `Eleven. Fine. Don't tell anybody before I've looked at them.`
      },
      {
        id: '7.6',
        title: 'Orphan records',
        from: 'Pak Surya, collection system owner',
        teach: `<p>A row that points to something that doesn't exist is an [[orphan]]. Start from the table that points, the [[child|child table]]. <code>LEFT JOIN</code> the [[parent|parent table]] and keep the rows where the parent is NULL. The example returns nothing: every payment has its loan.</p>`,
        ex: [
          ['SELECT p.payment_id, p.loan_id', 'Show each payment and the loan it points to'],
          ['FROM payments p', 'from the payments table,'],
          ['LEFT JOIN loans l', 'looking up the loans table'],
          ['  ON l.loan_id = p.loan_id', 'by loan ID,'],
          ['WHERE l.loan_id IS NULL;', 'keeping only payments where no loan was found.']
        ],
        exAllowEmpty: true,
        task: `One more accusation. Are there activities with a <code>loan_id</code> that isn't in <code>loans</code>? Give me <code>activity_id</code>, <code>loan_id</code>, <code>collector_id</code> and <code>activity_date</code>.`,
        solution: `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date
FROM collection_activities a
LEFT JOIN loans l
  ON l.loan_id = a.loan_id
WHERE l.loan_id IS NULL;`,
        altSolutions: [
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date
FROM collection_activities a
WHERE NOT EXISTS (
  SELECT 1
  FROM loans l
  WHERE l.loan_id = a.loan_id
);`,
          `SELECT activity_id, loan_id, collector_id, activity_date
FROM collection_activities
WHERE loan_id NOT IN (SELECT loan_id FROM loans);`
        ],
        wrong: [
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.loan_id IS NULL;`,
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM loans l LEFT JOIN collection_activities a ON a.loan_id = l.loan_id WHERE a.loan_id IS NULL;`,
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a LEFT JOIN loans l ON l.loan_id = a.loan_id;`
        ],
        traps: [
          { re: /FROM\s+loans\b[\s\S]*LEFT\s+JOIN\s+collection_activities/i, msg: 'This starts from <code>loans</code>, so it finds loans with no activity. Start from <code>collection_activities</code>.' },
          { re: /(?:\b(?!(?:LEFT|OUTER)\b)\w+|[^\w\s])\s+JOIN\s+loans\b/i, msg: 'A plain <code>JOIN</code> drops the activities with no loan, and those are the ones you want. Use <code>LEFT JOIN</code>.' }
        ],
        hints: ['<code>collection_activities</code> points, <code>loans</code> is pointed to.', 'Start <code>FROM collection_activities a</code> and <code>LEFT JOIN loans l</code> on the loan ID.', '<code>WHERE l.loan_id IS NULL</code>'],
        pattern: { sql: `SELECT c.col_a, c.col_b\nFROM child_table c\nLEFT JOIN parent_table p\n  ON p.id = c.parent_id\nWHERE p.id IS NULL;`, note: 'Find orphans: child rows with no parent' },
        win: `Loans 90001 to 90003? We don't have those. Somebody was testing, I guess.`
      },
      {
        id: '7.7',
        title: 'Required fields',
        from: 'Fitri, Desk Call lead',
        teach: '<p>Some fields are only needed on some rows. A [[PTP]] needs a date and an amount, a No Answer needs neither. So test the kind of row and the empty fields together, with brackets around the <code>OR</code>.</p>',
        ex: [
          ['SELECT customer_id, full_name, phone, email', 'Show each customer with their phone and email'],
          ['FROM customers', 'from the customers table'],
          ["WHERE employment = 'Payroll'", 'for payroll customers only'],
          ['  AND (phone IS NULL OR email IS NULL)', 'whose phone or email is missing,'],
          ['LIMIT 10;', 'showing the first ten.']
        ],
        task: 'A customer promised to pay. When, and how much? Somebody left it empty. Find the rows with <code>result</code> <code>PTP</code> where <code>ptp_date</code> or <code>ptp_amount</code> is missing: <code>activity_id</code>, <code>loan_id</code>, <code>activity_date</code>, <code>ptp_date</code>, <code>ptp_amount</code>.',
        solution: `SELECT activity_id, loan_id, activity_date, ptp_date, ptp_amount
FROM collection_activities
WHERE result = 'PTP'
  AND (ptp_date IS NULL OR ptp_amount IS NULL);`,
        altSolutions: [
          `SELECT activity_id, loan_id, activity_date, ptp_date, ptp_amount
FROM collection_activities
WHERE (result = 'PTP' AND ptp_date IS NULL)
  OR (result = 'PTP' AND ptp_amount IS NULL);`
        ],
        wrong: [
          `SELECT activity_id, loan_id, activity_date, ptp_date, ptp_amount FROM collection_activities WHERE result = 'PTP' AND ptp_date IS NULL OR ptp_amount IS NULL;`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, ptp_amount FROM collection_activities WHERE ptp_date IS NULL OR ptp_amount IS NULL;`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, ptp_amount FROM collection_activities WHERE result = 'PTP' AND ptp_date IS NULL AND ptp_amount IS NULL;`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, ptp_amount FROM collection_activities WHERE result = 'PTP' AND ptp_date IS NULL;`
        ],
        traps: [
          { re: /'PTP'\s+AND\s+\w*\.?ptp_\w+\s+IS\s+NULL\s+OR\b/i, msg: '<code>AND</code> runs before <code>OR</code>, so every row with no amount comes back, PTP or not. Put brackets around the <code>OR</code>.' },
          { re: /^(?![\s\S]*'PTP')/i, msg: `Other results are supposed to have these fields empty. Check only <code>result = 'PTP'</code>.` },
          { re: /ptp_date\s+IS\s+NULL\s+AND\s+\w*\.?ptp_amount\s+IS\s+NULL/i, msg: 'This finds rows where both are missing. One missing field is enough, so use <code>OR</code>.' }
        ],
        hints: ['Two things: the row is a PTP, and at least one of the fields is empty.', '<code>OR</code> goes between the two NULL tests, inside brackets.', `<code>WHERE result = 'PTP' AND (ptp_date IS NULL OR ptp_amount IS NULL)</code>`],
        pattern: { sql: `SELECT id, field_a, field_b\nFROM table_name\nWHERE kind = 'X'\n  AND (field_a IS NULL OR field_b IS NULL);`, note: 'Required fields that depend on another column' },
        win: 'All on loan 2, and all from Field. Not my team.',
      },
      {
        id: '7.8',
        title: 'Impossible dates',
        from: 'Fitri, Desk Call lead',
        teach: '<p>Two values can look fine alone and still not both be true. Compare the two columns in <code>WHERE</code>. Dates like 2026-10-31 compare correctly as text.</p>',
        ex: [
          ['SELECT assignment_id, assigned_date, unassigned_date', 'Show each assignment with its start and end dates'],
          ['FROM loan_assignments', 'from the assignments table'],
          ['WHERE unassigned_date < assigned_date;', 'where it ended before it began.']
        ],
        exAllowEmpty: true,
        task: 'Some customers "promised" to pay on a day that had already passed. Find where <code>ptp_date</code> is before <code>activity_date</code>. Show <code>activity_id</code>, <code>loan_id</code>, <code>activity_date</code>, <code>ptp_date</code> and <code>days_early</code>, the days between them.',
        solution: `SELECT activity_id, loan_id, activity_date, ptp_date,
  julianday(activity_date) - julianday(ptp_date) AS days_early
FROM collection_activities
WHERE ptp_date < activity_date;`,
        altSolutions: [
          `SELECT activity_id, loan_id, activity_date, ptp_date, julianday(activity_date) - julianday(ptp_date) AS days_early
FROM collection_activities
WHERE activity_date > ptp_date;`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, julianday(activity_date) - julianday(ptp_date) AS days_early
FROM collection_activities
WHERE julianday(ptp_date) < julianday(activity_date);`
        ],
        requires: [{ re: /^(?![\s\S]*(ptp_date\s*\)?\s*<=|activity_date\s*\)?\s*>=))/i, msg: `The rows match, but <code>&lt;=</code> also catches a promise to pay today, and that's fine. Use <code>&lt;</code>.` }],
        wrong: [
          `SELECT activity_id, loan_id, activity_date, ptp_date, julianday(activity_date) - julianday(ptp_date) AS days_early FROM collection_activities WHERE ptp_date > activity_date;`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, julianday(activity_date) - julianday(ptp_date) AS days_early FROM collection_activities WHERE ptp_date < '2026-10-31';`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, julianday(activity_date) - julianday(ptp_date) AS days_early FROM collection_activities WHERE ptp_date <= activity_date;`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, julianday(ptp_date) - julianday(activity_date) AS days_early FROM collection_activities WHERE ptp_date < activity_date;`,
          `SELECT activity_id, loan_id, activity_date, ptp_date, activity_date - ptp_date AS days_early FROM collection_activities WHERE ptp_date < activity_date;`
        ],
        traps: [
          { re: /ptp_date\s*>\s*\w*\.?activity_date|activity_date\s*<\s*\w*\.?ptp_date/i, msg: 'These are the normal promises, dated after the activity. Turn the comparison around.' },
          { re: /ptp_date\s*<\s*'/i, msg: 'A fixed date finds every old promise. Compare the two columns with each other.' }
        ],
        hints: [`Both dates are on the same row, so you don't need a join.`, 'Use <code>julianday</code> on both dates for the gap, the later one first.', '<code>julianday(activity_date) - julianday(ptp_date) AS days_early</code>, with <code>WHERE ptp_date &lt; activity_date</code>'],
        pattern: { sql: `SELECT id, start_date, end_date,\n  julianday(start_date) - julianday(end_date) AS days_wrong\nFROM table_name\nWHERE end_date < start_date;`, note: 'Two columns on one row that cannot both be true, with the size of the gap' },
        win: 'So the form lets people type a date in the past. Good to know.'
      },
      {
        id: '7.9',
        title: 'Impossible amounts',
        from: 'Dian, Finance',
        teach: `<p>For a number column, look at <code>MIN</code> and <code>MAX</code> first. A payment of zero is no payment. A negative one may be a [[reversal]] of an earlier payment. Join the loan, so people see what it's about.</p>`,
        ex: [
          ['SELECT MIN(ptp_amount) AS lowest,', 'Show the lowest'],
          ['  MAX(ptp_amount) AS highest', 'and highest promised amounts'],
          ['FROM collection_activities;', 'across all activities.']
        ],
        task: 'My cash total is off again. Give me every payment with an <code>amount</code> of zero or below, and its loan: <code>payment_id</code>, <code>loan_id</code>, <code>product</code>, <code>status</code>, <code>payment_date</code>, <code>amount</code>, <code>channel</code>.',
        solution: `SELECT p.payment_id, p.loan_id, l.product, l.status, p.payment_date, p.amount, p.channel
FROM payments p
JOIN loans l
  ON l.loan_id = p.loan_id
WHERE p.amount <= 0;`,
        altSolutions: [
          `SELECT p.payment_id, p.loan_id, l.product, l.status, p.payment_date, p.amount, p.channel
FROM payments p
LEFT JOIN loans l
  ON l.loan_id = p.loan_id
WHERE NOT p.amount > 0;`
        ],
        wrong: [
          `SELECT p.payment_id, p.loan_id, l.product, l.status, p.payment_date, p.amount, p.channel FROM payments p JOIN loans l ON l.loan_id = p.loan_id WHERE p.amount < 0;`,
          `SELECT p.payment_id, p.loan_id, l.product, l.status, p.payment_date, p.amount, p.channel FROM payments p JOIN loans l ON l.loan_id = p.loan_id WHERE p.amount = 0;`,
          `SELECT p.payment_id, p.loan_id, l.product, l.status, p.payment_date, p.amount, p.channel FROM payments p JOIN loans l WHERE p.amount <= 0;`
        ],
        traps: [
          { re: /amount\s*<\s*0\b/i, msg: 'Zero belongs on the list too. Use <code>&lt;=</code>.' },
          { re: /amount\s*=\s*0\b/i, msg: `That's only the zeros. Dian wants the negative amounts too.` }
        ],
        hints: ['<code>product</code> and <code>status</code> are in <code>loans</code>, so join it on <code>loan_id</code>.', 'The filter is one comparison on <code>amount</code>, and zero counts.', '<code>WHERE p.amount &lt;= 0</code>'],
        pattern: { sql: `SELECT t.id, t.amount, p.col_a\nFROM table_name t\nJOIN parent_table p\n  ON p.id = t.parent_id\nWHERE t.amount <= 0;`, note: 'Range check on a number column, with details from the parent row' },
        win: `Minus 250,000, at the Teller. I'm calling the branch.`,
      },
      {
        id: '7.10',
        title: 'Suspicious, or wrong?',
        from: 'Dian, Finance',
        teach: `<p>A balance above the original [[principal]] looks wrong, but it can happen, for example when unpaid interest is added after a [[restructuring]]. So it's a question, not an error yet. Show the gap and last month's balance with it.</p>`,
        ex: [
          ['SELECT s9.loan_id, s9.outstanding AS sep_balance, s10.outstanding AS oct_balance', 'Show each loan with its September and October balance'],
          ['FROM loan_snapshots s9', 'from the snapshots,'],
          ['JOIN loan_snapshots s10', 'paired with the snapshots again'],
          ["  ON s10.loan_id = s9.loan_id AND s10.snapshot_month = '2026-10'", "to find the same loan's October row,"],
          ["WHERE s9.snapshot_month = '2026-09'", 'starting from September,'],
          ['  AND s10.outstanding > s9.outstanding;', 'keeping loans whose balance went up.']
        ],
        task: 'How can somebody owe more than we lent them? Show me loans with <code>outstanding</code> above <code>principal</code>: <code>loan_id</code>, <code>product</code>, <code>status</code>, <code>principal</code>, <code>outstanding</code>, <code>excess</code> (outstanding minus principal) and <code>sep_outstanding</code>, the balance in the <code>2026-09</code> snapshot.',
        solution: `SELECT l.loan_id, l.product, l.status, l.principal, l.outstanding,
  l.outstanding - l.principal AS excess,
  s.outstanding AS sep_outstanding
FROM loans l
JOIN loan_snapshots s
  ON s.loan_id = l.loan_id
  AND s.snapshot_month = '2026-09'
WHERE l.outstanding > l.principal;`,
        altSolutions: [
          `SELECT l.loan_id, l.product, l.status, l.principal, l.outstanding, l.outstanding - l.principal AS excess, s.outstanding AS sep_outstanding
FROM loans l
JOIN loan_snapshots s
  ON s.loan_id = l.loan_id
WHERE s.snapshot_month = '2026-09'
  AND l.outstanding - l.principal > 0;`
        ],
        wrong: [
          `SELECT l.loan_id, l.product, l.status, l.principal, l.outstanding, l.principal - l.outstanding AS excess, s.outstanding AS sep_outstanding FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-09' WHERE l.outstanding > l.principal;`,
          `SELECT l.loan_id, l.product, l.status, l.principal, l.outstanding, l.outstanding - l.principal AS excess, s.outstanding AS sep_outstanding FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-09' WHERE l.outstanding < l.principal;`,
          `SELECT l.loan_id, l.product, l.status, l.principal, l.outstanding, l.outstanding - l.principal AS excess, s.outstanding AS sep_outstanding FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id WHERE l.outstanding > l.principal;`,
          `SELECT l.loan_id, l.product, l.status, l.principal, l.outstanding, l.outstanding - l.principal AS excess, s.outstanding AS sep_outstanding FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-10' WHERE l.outstanding > l.principal;`
        ],
        traps: [
          { re: /principal\s*-\s*outstanding/i, msg: 'Turn it around: <code>outstanding</code> minus <code>principal</code>, so the excess is positive.' },
          { re: /outstanding\s*<\s*principal/i, msg: 'A balance below the principal is normal. You want the ones above it.' }
        ],
        hints: ['One comparison in <code>WHERE</code>, one calculated column for the gap.', 'For September, join <code>loan_snapshots</code> with two conditions in <code>ON</code>, the loan and the month, as in the example.', '<code>l.outstanding - l.principal AS excess</code>, <code>s.outstanding AS sep_outstanding</code>, <code>WHERE l.outstanding &gt; l.principal</code>'],
        pattern: { sql: `SELECT id, limit_value, actual_value, actual_value - limit_value AS excess\nFROM table_name\nWHERE actual_value > limit_value;`, note: 'Show suspicious rows with the size of the gap' },
        win: 'None of them restructured, and all three jumped in October. Hm.',
      },
      {
        id: '7.11',
        title: 'Reconcile two totals',
        from: 'Dian, Finance',
        teach: '<p>A [[reconciliation]] compares two sources that should agree. Make one CTE per source, join them on the column you group by, subtract. A difference says something is wrong, not which side is right.</p>',
        ex: [
          ['WITH loan_side AS (', 'Make a first step called loan_side'],
          ['  SELECT collectibility, COUNT(*) AS loans_count', 'that counts loans per grade'],
          ['  FROM loans', 'in the loans table,'],
          ['  GROUP BY collectibility', 'one row per grade,'],
          ['),', 'then'],
          ['snapshot_side AS (', 'a second step called snapshot_side'],
          ['  SELECT collectibility, COUNT(*) AS snapshot_count', 'with the same count'],
          ['  FROM loan_snapshots', 'from the snapshots'],
          ["  WHERE snapshot_month = '2026-10'", 'for October only,'],
          ['  GROUP BY collectibility', 'also one row per grade.'],
          [')', 'Then'],
          ['SELECT loan_side.collectibility, loans_count, snapshot_count,', 'show each grade, both counts'],
          ['  loans_count - snapshot_count AS difference', 'and the gap between them,'],
          ['FROM loan_side', 'starting from loan_side'],
          ['JOIN snapshot_side', 'and joining snapshot_side'],
          ['  ON snapshot_side.collectibility = loan_side.collectibility;', 'on the grade.']
        ],
        task: 'Does the <code>outstanding</code> in <code>loans</code> match the <code>2026-10</code> snapshot? Same day, so it should. Add it up per product, all four: <code>product</code>, <code>loans_total</code>, <code>snapshot_total</code> and <code>difference</code> (loans minus snapshot).',
        solution: `WITH loan_side AS (
  SELECT product, SUM(outstanding) AS loans_total
  FROM loans
  GROUP BY product
),
snapshot_side AS (
  SELECT l.product, SUM(s.outstanding) AS snapshot_total
  FROM loan_snapshots s
  JOIN loans l
    ON l.loan_id = s.loan_id
  WHERE s.snapshot_month = '2026-10'
  GROUP BY l.product
)
SELECT loan_side.product, loans_total, snapshot_total,
  loans_total - snapshot_total AS difference
FROM loan_side
JOIN snapshot_side
  ON snapshot_side.product = loan_side.product;`,
        altSolutions: [
          `SELECT l.product, SUM(l.outstanding) AS loans_total, SUM(s.outstanding) AS snapshot_total,
  SUM(l.outstanding) - SUM(s.outstanding) AS difference
FROM loans l
JOIN loan_snapshots s
  ON s.loan_id = l.loan_id
  AND s.snapshot_month = '2026-10'
GROUP BY l.product;`
        ],
        wrong: [
          `WITH a1 AS (SELECT product, SUM(outstanding) AS loans_total FROM loans GROUP BY product), b1 AS (SELECT l.product, SUM(s.outstanding) AS snapshot_total FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id GROUP BY l.product) SELECT a1.product, loans_total, snapshot_total, loans_total - snapshot_total AS difference FROM a1 JOIN b1 ON b1.product = a1.product;`,
          `SELECT l.product, SUM(l.outstanding) AS loans_total, SUM(s.outstanding) AS snapshot_total, SUM(s.outstanding) - SUM(l.outstanding) AS difference FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-10' GROUP BY l.product;`,
          `SELECT l.product, SUM(l.outstanding) AS loans_total, SUM(s.outstanding) AS snapshot_total, SUM(l.outstanding) - SUM(s.outstanding) AS difference FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-10' GROUP BY l.product HAVING SUM(l.outstanding) <> SUM(s.outstanding);`
        ],
        traps: [
          { re: /^(?![\s\S]*2026-10)/i, msg: 'Without <code>2026-10</code> you add up ten month ends. Filter the snapshot to that month.' },
          { re: /SUM\(\s*s\.outstanding\s*\)\s*-\s*SUM\(\s*l\.outstanding\s*\)|snapshot_total\s*-\s*loans_total/i, msg: 'Dian wants loans minus snapshot. This way round, every sign is flipped.' },
          { re: /\bHAVING\b/i, msg: 'Dian wants all four products, also the ones that match. Take the <code>HAVING</code> out.' }
        ],
        hints: ['<code>loan_snapshots</code> has no product. Join it to <code>loans</code> on <code>loan_id</code> and group by <code>l.product</code>.', 'One CTE per source, each grouped by product. The snapshot one also needs the <code>2026-10</code> filter.', 'Join the two on <code>product</code> and select <code>loans_total - snapshot_total AS difference</code>.'],
        pattern: { sql: `WITH side_a AS (\n  SELECT key_col, SUM(x) AS a_total FROM table_a GROUP BY key_col\n),\nside_b AS (\n  SELECT key_col, SUM(x) AS b_total FROM table_b GROUP BY key_col\n)\nSELECT side_a.key_col, a_total, b_total, a_total - b_total AS difference\nFROM side_a\nJOIN side_b ON side_b.key_col = side_a.key_col;`, note: 'Reconcile totals from two sources. A plain JOIN drops a key found on one side only, so compare row counts too.' },
        win: 'KKB and KTA are off. Which loans?',
      },
      {
        id: '7.12',
        title: 'Drill down to the loans',
        from: 'Dian, Finance',
        teach: '<p>Nobody can fix a total. Match the two sources loan by loan and keep the rows where the values differ. Added up, they must give the gap you found before.</p>',
        ex: [
          ['SELECT l.loan_id, l.collectibility AS loans_kol, s.collectibility AS snapshot_kol', 'Show each loan with its grade in both places'],
          ['FROM loans l', 'from the loans table,'],
          ['JOIN loan_snapshots s', 'matched to its snapshot'],
          ["  ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-10'", 'for October,'],
          ['WHERE l.collectibility <> s.collectibility;', 'keeping loans where the two grades differ.']
        ],
        task: `Show me the loans behind that gap. Compare each loan's <code>outstanding</code> with its <code>2026-10</code> snapshot: <code>loan_id</code>, <code>product</code>, <code>loans_outstanding</code>, <code>snapshot_outstanding</code> and <code>difference</code> (loans minus snapshot), only where they differ.`,
        solution: `SELECT l.loan_id, l.product,
  l.outstanding AS loans_outstanding,
  s.outstanding AS snapshot_outstanding,
  l.outstanding - s.outstanding AS difference
FROM loans l
JOIN loan_snapshots s
  ON s.loan_id = l.loan_id
  AND s.snapshot_month = '2026-10'
WHERE l.outstanding <> s.outstanding;`,
        wrong: [
          `SELECT l.loan_id, l.product, l.outstanding AS loans_outstanding, s.outstanding AS snapshot_outstanding, l.outstanding - s.outstanding AS difference FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id WHERE l.outstanding <> s.outstanding;`,
          `SELECT l.loan_id, l.product, l.outstanding AS loans_outstanding, s.outstanding AS snapshot_outstanding, s.outstanding - l.outstanding AS difference FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-10' WHERE l.outstanding <> s.outstanding;`,
          `SELECT l.loan_id, l.product, l.outstanding AS loans_outstanding, s.outstanding AS snapshot_outstanding, l.outstanding - s.outstanding AS difference FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id AND s.snapshot_month = '2026-10';`
        ],
        traps: [
          { re: /^(?![\s\S]*2026-10)/i, msg: 'Without <code>2026-10</code>, each loan matches all its old snapshots too. Add the month to the <code>ON</code>.' },
          { re: /s\.outstanding\s*-\s*l\.outstanding/i, msg: 'Dian wants loans minus snapshot, so <code>l.outstanding</code> comes first.' }
        ],
        hints: ['Each loan should match one snapshot row, so join on the loan and the month.', 'Loan ID and <code>snapshot_month</code> go in <code>ON</code>, the comparison goes in <code>WHERE</code>.', '<code>WHERE l.outstanding &lt;&gt; s.outstanding</code>'],
        pattern: { sql: `SELECT a.id, a.x AS a_value, b.x AS b_value, a.x - b.x AS difference\nFROM table_a a\nJOIN table_b b\n  ON b.id = a.id\nWHERE a.x <> b.x;`, note: 'Drill from a total difference to the rows behind it. A plain JOIN lists only keys found on both sides.' },
        win: 'Loans 13 and 14, and it adds up exactly. Thank you.',
      },
      {
        id: '7.13',
        title: 'EXCEPT, the shorter way',
        from: 'Dian, Finance',
        teach: `<p><code>EXCEPT</code> keeps the rows of the first query that the second one doesn't have. It compares the whole row, works in one direction only, and drops repeated rows.</p>`,
        other: 'Older Oracle versions need <code>MINUS</code> instead. BigQuery writes <code>EXCEPT DISTINCT</code>.',
        ex: [
          ['SELECT loan_id, collectibility', 'Take each loan and its grade'],
          ['FROM loans', 'from the loans table'],
          ['EXCEPT', 'and remove every identical pair'],
          ['SELECT loan_id, collectibility', 'of loan and grade'],
          ['FROM loan_snapshots', 'found in the snapshots'],
          ["WHERE snapshot_month = '2026-10';", 'for October.']
        ],
        task: `I have to do this every month now, so make it short. Use <code>EXCEPT</code>: <code>loan_id</code> and <code>outstanding</code> from <code>loans</code> where that pair isn't in the <code>2026-10</code> snapshot.`,
        solution: `SELECT loan_id, outstanding
FROM loans
EXCEPT
SELECT loan_id, outstanding
FROM loan_snapshots
WHERE snapshot_month = '2026-10';`,
        requires: [{ re: /\bEXCEPT\b/i, msg: `That's the right answer. Now get it with <code>EXCEPT</code>.` }],
        wrong: [
          `SELECT loan_id, outstanding FROM loan_snapshots WHERE snapshot_month = '2026-10' EXCEPT SELECT loan_id, outstanding FROM loans;`,
          `SELECT loan_id, outstanding FROM loans EXCEPT SELECT loan_id, outstanding FROM loan_snapshots;`,
          `SELECT loan_id FROM loans EXCEPT SELECT loan_id FROM loan_snapshots WHERE snapshot_month = '2026-10';`
        ],
        traps: [
          { re: /FROM\s+loan_snapshots[\s\S]*EXCEPT[\s\S]*FROM\s+loans\b/i, msg: 'This starts from the snapshot, so you see the snapshot balances. Put the <code>loans</code> query first.' },
          { re: /^(?![\s\S]*2026-10)/i, msg: 'Without <code>2026-10</code>, a balance that matches any earlier month disappears too. Filter the second query to that month.' }
        ],
        hints: ['Two queries with the same two columns, one per table.', 'The <code>loans</code> query comes first, because you want its rows.', `Put <code>EXCEPT</code> between them, and <code>WHERE snapshot_month = '2026-10'</code> at the end.`],
        pattern: { sql: `SELECT id, value FROM table_a\nEXCEPT\nSELECT id, value FROM table_b;`, note: 'Rows in A that are not in B. Run both ways for a full check.' },
        win: 'Same two loans. This one I can keep.',
      },
      {
        id: '7.14',
        title: 'The two-way break report',
        from: 'Dian, Finance',
        teach: '<p><code>EXCEPT</code> compares everything you select, so with a label inside, no row ever matches. Put each <code>EXCEPT</code> in brackets as a [[subquery]], add the label outside, and stack both directions with <code>UNION ALL</code>.</p>',
        ex: [
          [`SELECT 'loans_only' AS side, loan_id, collectibility`, `Label each row with its side, and show the loan and grade,`],
          [`FROM (`, `reading from a list in brackets:`],
          [`  SELECT loan_id, collectibility FROM loans`, `each loan and grade in the loans table,`],
          [`  EXCEPT`, `minus`],
          [`  SELECT loan_id, collectibility FROM loan_snapshots WHERE snapshot_month = '2026-10'`, `the same pairs in the October snapshot,`],
          [`) only_in_loans;`, `and name that list.`]
        ],
        task: `For the month-end file I need both directions on one list: each <code>loan_id</code> and <code>outstanding</code> that's in <code>loans</code> but not in the <code>2026-10</code> snapshot, and the reverse. Columns: <code>side</code> (<code>loans_only</code> or <code>snapshot_only</code>), <code>loan_id</code>, <code>outstanding</code>.`,
        solution: `SELECT 'loans_only' AS side, loan_id, outstanding
FROM (
  SELECT loan_id, outstanding
  FROM loans
  EXCEPT
  SELECT loan_id, outstanding
  FROM loan_snapshots
  WHERE snapshot_month = '2026-10'
) only_in_loans
UNION ALL
SELECT 'snapshot_only', loan_id, outstanding
FROM (
  SELECT loan_id, outstanding
  FROM loan_snapshots
  WHERE snapshot_month = '2026-10'
  EXCEPT
  SELECT loan_id, outstanding
  FROM loans
) only_in_snapshot;`,
        altSolutions: [
          `WITH only_in_loans AS (SELECT loan_id, outstanding FROM loans EXCEPT SELECT loan_id, outstanding FROM loan_snapshots WHERE snapshot_month = '2026-10'), only_in_snapshot AS (SELECT loan_id, outstanding FROM loan_snapshots WHERE snapshot_month = '2026-10' EXCEPT SELECT loan_id, outstanding FROM loans) SELECT 'loans_only' AS side, loan_id, outstanding FROM only_in_loans UNION ALL SELECT 'snapshot_only', loan_id, outstanding FROM only_in_snapshot;`
        ],
        requires: [{ re: /\bEXCEPT\b/i, msg: `That's the right list. Now get it with <code>EXCEPT</code>, once in each direction.` }],
        wrong: [
          `SELECT 'loans_only' AS side, loan_id, outstanding FROM (SELECT loan_id, outstanding FROM loans EXCEPT SELECT loan_id, outstanding FROM loan_snapshots WHERE snapshot_month = '2026-10') only_in_loans;`,
          `SELECT 'snapshot_only' AS side, loan_id, outstanding FROM (SELECT loan_id, outstanding FROM loans EXCEPT SELECT loan_id, outstanding FROM loan_snapshots WHERE snapshot_month = '2026-10') only_in_loans UNION ALL SELECT 'loans_only', loan_id, outstanding FROM (SELECT loan_id, outstanding FROM loan_snapshots WHERE snapshot_month = '2026-10' EXCEPT SELECT loan_id, outstanding FROM loans) only_in_snapshot;`,
          `SELECT 'loans_only' AS side, loan_id, outstanding FROM (SELECT loan_id, outstanding FROM loans EXCEPT SELECT loan_id, outstanding FROM loan_snapshots) only_in_loans UNION ALL SELECT 'snapshot_only', loan_id, outstanding FROM (SELECT loan_id, outstanding FROM loan_snapshots EXCEPT SELECT loan_id, outstanding FROM loans) only_in_snapshot;`
        ],
        traps: [
          { re: /^(?![\s\S]*UNION)/i, msg: `That's one direction. Stack the other one under it with <code>UNION ALL</code>.` },
          { re: /^(?![\s\S]*2026-10)/i, msg: 'Without <code>2026-10</code>, every earlier month comes along. Filter the snapshot in both directions.' },
          { re: /'(loans_only|snapshot_only)'[^()]*EXCEPT/i, msg: 'With the label inside the <code>EXCEPT</code>, nothing ever matches. Put it outside the brackets.' }
        ],
        hints: ['The first direction is your last query. Put it in <code>FROM ( ... )</code>, with a name after the closing bracket.', `The outer line adds the label: <code>SELECT 'loans_only' AS side, loan_id, outstanding</code>`, `Then <code>UNION ALL</code>, and the same again with the two queries swapped and the label <code>'snapshot_only'</code>.`],
        win: 'Good. That goes into the file as it is.',
        pattern: { sql: `SELECT 'a_only' AS side, id, col_a\nFROM (\n  SELECT id, col_a FROM table_a\n  EXCEPT\n  SELECT id, col_a FROM table_b\n) only_in_a\nUNION ALL\nSELECT 'b_only', id, col_a\nFROM (\n  SELECT id, col_a FROM table_b\n  EXCEPT\n  SELECT id, col_a FROM table_a\n) only_in_b;`, note: 'A two-way break report, labeled by side' }
      },
      {
        id: '7.15',
        title: 'Completeness: count what arrived',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: `<p>A row that never arrived gives no error. Count what's there and compare it with what should be there. <code>FROM loans</code> with a <code>LEFT JOIN</code> also shows a loan with no snapshot at all, with 0.</p>`,
        ex: [
          ['SELECT snapshot_month, COUNT(*) AS loans_in_month', 'Show each month with its number of loans'],
          ['FROM loan_snapshots', 'from the snapshots,'],
          ['GROUP BY snapshot_month', 'one row per month,'],
          ['HAVING COUNT(*) < 502;', 'keeping months with fewer than our 502 loans.']
        ],
        task: 'My month-on-month report makes no sense. Every loan should have 10 snapshots, January to October 2026. Which ones have fewer? <code>loan_id</code> and <code>snapshots_held</code>.',
        solution: `SELECT l.loan_id, COUNT(s.loan_id) AS snapshots_held
FROM loans l
LEFT JOIN loan_snapshots s
  ON s.loan_id = l.loan_id
GROUP BY l.loan_id
HAVING COUNT(s.loan_id) < 10;`,
        altSolutions: [
          `SELECT l.loan_id,
  (SELECT COUNT(*) FROM loan_snapshots s WHERE s.loan_id = l.loan_id) AS snapshots_held
FROM loans l
WHERE (SELECT COUNT(*) FROM loan_snapshots s WHERE s.loan_id = l.loan_id) < 10;`
        ],
        requires: [
          { re: /\bLEFT\s+JOIN\b|\(\s*SELECT\s+COUNT/i, msg: 'The right loans for today. But a loan with no snapshot at all would be missing here. Start from <code>loans</code> with <code>LEFT JOIN</code>.' },
          { re: /^(?![\s\S]*\bLEFT\s+JOIN\b)|^(?![\s\S]*COUNT\s*\(\s*\*\s*\))/i, msg: 'The right loans for today. But <code>COUNT(*)</code> gives a loan with no snapshots a 1. Count a column from the snapshot side.' }
        ],
        wrong: [
          `SELECT l.loan_id, COUNT(s.loan_id) AS snapshots_held FROM loans l LEFT JOIN loan_snapshots s ON s.loan_id = l.loan_id GROUP BY l.loan_id;`,
          `SELECT l.loan_id, COUNT(s.loan_id) AS snapshots_held FROM loans l LEFT JOIN loan_snapshots s ON s.loan_id = l.loan_id GROUP BY l.loan_id HAVING COUNT(s.loan_id) <= 10;`,
          `SELECT loan_id, COUNT(*) AS snapshots_held FROM loan_snapshots WHERE snapshot_month = '2026-10' GROUP BY loan_id HAVING COUNT(*) < 10;`,
          `SELECT loan_id, COUNT(*) AS snapshots_held FROM loan_snapshots GROUP BY loan_id HAVING COUNT(*) < 10;`,
          `SELECT l.loan_id, COUNT(s.loan_id) AS snapshots_held FROM loans l JOIN loan_snapshots s ON s.loan_id = l.loan_id GROUP BY l.loan_id HAVING COUNT(s.loan_id) < 10;`,
          `SELECT l.loan_id, COUNT(*) AS snapshots_held FROM loans l LEFT JOIN loan_snapshots s ON s.loan_id = l.loan_id GROUP BY l.loan_id HAVING COUNT(*) < 10;`
        ],
        traps: [
          { re: /<=\s*10\b/i, msg: `Ten is complete, so 10 isn't a problem. Use <code>&lt; 10</code>.` },
          { re: /^(?![\s\S]*\bHAVING\b)/i, msg: `That's the count for every loan. Keep the short ones with <code>HAVING</code>.` }
        ],
        hints: ['One row per loan, with a count of its snapshots.', 'Group by the loan ID and count a column from the snapshot side.', '<code>HAVING COUNT(s.loan_id) &lt; 10</code>'],
        pattern: { sql: `SELECT p.id, COUNT(c.id) AS rows_held\nFROM parent p\nLEFT JOIN child c ON c.parent_id = p.id\nGROUP BY p.id\nHAVING COUNT(c.id) < 10;`, note: 'Completeness: fewer rows than expected' },
        win: 'Five loans, one snapshot short each. Which month?'
      },
      {
        id: '7.16',
        title: 'Completeness: name the gap',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: '<p>To name the gap, first build what should be there. <code>CROSS JOIN</code> pairs every loan with every month: 502 times 10 is 5,020 rows. <code>LEFT JOIN</code> the real snapshots to it, and every NULL is a hole.</p>',
        ex: [
          ['WITH products AS (SELECT DISTINCT product FROM loans),', 'Make a list of the products'],
          ['grades AS (SELECT DISTINCT collectibility FROM loans)', 'and a list of the grades,'],
          ['SELECT products.product, grades.collectibility', 'then show each product and grade'],
          ['FROM products', 'starting from products,'],
          ['CROSS JOIN grades', 'paired with every grade,'],
          ['LEFT JOIN loans l', 'looking up real loans'],
          ['  ON l.product = products.product AND l.collectibility = grades.collectibility', 'with that product and grade,'],
          ['WHERE l.loan_id IS NULL;', 'keeping pairs where no loan was found.']
        ],
        task: 'Then tell me which months. <code>loan_id</code> and <code>missing_month</code> for every loan and month with no row in <code>loan_snapshots</code>. Take the list of months from that same table.',
        solution: `WITH months AS (
  SELECT DISTINCT snapshot_month
  FROM loan_snapshots
)
SELECT l.loan_id, m.snapshot_month AS missing_month
FROM loans l
CROSS JOIN months m
LEFT JOIN loan_snapshots s
  ON s.loan_id = l.loan_id
  AND s.snapshot_month = m.snapshot_month
WHERE s.loan_id IS NULL;`,
        altSolutions: [
          `WITH months AS (
  SELECT DISTINCT snapshot_month
  FROM loan_snapshots
)
SELECT l.loan_id, m.snapshot_month AS missing_month
FROM loans l
CROSS JOIN months m
EXCEPT
SELECT loan_id, snapshot_month
FROM loan_snapshots;`,
          `WITH months AS (
  SELECT DISTINCT snapshot_month
  FROM loan_snapshots
)
SELECT l.loan_id, m.snapshot_month AS missing_month
FROM loans l
CROSS JOIN months m
WHERE NOT EXISTS (
  SELECT 1
  FROM loan_snapshots s
  WHERE s.loan_id = l.loan_id
    AND s.snapshot_month = m.snapshot_month
);`
        ],
        wrong: [
          `WITH months AS (SELECT DISTINCT snapshot_month FROM loan_snapshots) SELECT l.loan_id, m.snapshot_month AS missing_month FROM loans l CROSS JOIN months m LEFT JOIN loan_snapshots s ON s.loan_id = l.loan_id WHERE s.loan_id IS NULL;`,
          `WITH months AS (SELECT DISTINCT snapshot_month FROM loan_snapshots) SELECT l.loan_id, m.snapshot_month AS missing_month FROM loans l CROSS JOIN months m;`
        ],
        traps: [
          { re: /^(?![\s\S]*CROSS\s+JOIN)/i, msg: 'First build the full list: <code>FROM loans l CROSS JOIN months m</code>' },
          { re: /\bCROSS\s+JOIN\b(?![\s\S]*\b(LEFT\s+JOIN|EXCEPT|NOT\s+EXISTS|NOT\s+IN)\b)/i, msg: 'The full list is there. Now <code>LEFT JOIN loan_snapshots</code> and keep the rows with <code>IS NULL</code>.' },
          { re: /LEFT\s+JOIN\s+loan_snapshots\s+\w+\s+ON\s+\w+\.loan_id\s*=\s*\w+\.loan_id\s+WHERE/i, msg: 'Match the month as well as the loan. Otherwise every loan finds a snapshot from some other month.' },
          { re: /\bCROSS\s+JOIN\b(?![\s\S]*\b(ON|USING)\b)/i, msg: `<code>CROSS JOIN</code> has no <code>ON</code>, and that's right. Leave it as it is.` },
          { re: /\bCROSS\s+JOIN\b(?![\s\S]*\b(ON|USING)\b)[\s\S]*\b(EXCEPT|NOT\s+EXISTS|NOT\s+IN)\b/i, msg: 'The second query has to match loan and month. With <code>EXCEPT</code>, it returns <code>loan_id</code> and <code>snapshot_month</code>, in the same order as the first.' }
        ],
        hints: ['Put the distinct months in a CTE.', '<code>FROM loans l CROSS JOIN months m</code>, then <code>LEFT JOIN loan_snapshots s</code> on the loan and the month.', '<code>WHERE s.loan_id IS NULL</code>'],
        pattern: { sql: `WITH periods AS (\n  SELECT DISTINCT period FROM facts\n)\nSELECT t.id, p.period AS missing_period\nFROM things t\nCROSS JOIN periods p\nLEFT JOIN facts f\n  ON f.id = t.id AND f.period = p.period\nWHERE f.id IS NULL;`, note: 'Build the full grid, then find the holes' },
        win: 'April and July. Somebody in IT will have a bad afternoon.',
      },
      {
        id: '7.17',
        title: 'A status can lie',
        from: 'Arif, batch support in IT',
        teach: `<p>Every night, [[batch]] jobs load the [[feed]]s from other systems. A job can skip bad rows and still say SUCCESS. Don't trust the status, compare <code>rows_sent</code> with <code>rows_loaded</code>.</p>`,
        ex: [
          ['SELECT run_id, run_date, feed_name, rows_sent, rows_loaded', 'Show each run with its date, feed and row counts'],
          ['FROM batch_runs', 'from the batch log'],
          ["WHERE status = 'FAILED';", 'for runs that report a failure.']
        ],
        task: `My screen is green, apart from two failures. I don't believe it. Which runs have <code>status</code> <code>SUCCESS</code> but loaded less than was sent? <code>run_id</code>, <code>run_date</code>, <code>feed_name</code>, <code>rows_sent</code>, <code>rows_loaded</code>, <code>rows_missing</code> (sent minus loaded).`,
        solution: `SELECT run_id, run_date, feed_name, rows_sent, rows_loaded,
  rows_sent - rows_loaded AS rows_missing
FROM batch_runs
WHERE status = 'SUCCESS'
  AND rows_loaded < rows_sent;`,
        altSolutions: [
          `SELECT run_id, run_date, feed_name, rows_sent, rows_loaded,
  rows_sent - rows_loaded AS rows_missing
FROM batch_runs
WHERE status = 'SUCCESS'
  AND rows_loaded <> rows_sent;`
        ],
        wrong: [
          `SELECT run_id, run_date, feed_name, rows_sent, rows_loaded, rows_sent - rows_loaded AS rows_missing FROM batch_runs WHERE rows_loaded < rows_sent;`,
          `SELECT run_id, run_date, feed_name, rows_sent, rows_loaded, rows_sent - rows_loaded AS rows_missing FROM batch_runs WHERE status = 'FAILED';`,
          `SELECT run_id, run_date, feed_name, rows_sent, rows_loaded, rows_loaded - rows_sent AS rows_missing FROM batch_runs WHERE status = 'SUCCESS' AND rows_loaded < rows_sent;`
        ],
        traps: [
          { re: /^(?![\s\S]*'SUCCESS')/i, msg: 'Arif knows about the two failed runs. He wants the ones that say <code>SUCCESS</code>.' },
          { re: /rows_loaded\s*-\s*rows_sent/i, msg: `<code>rows_missing</code> is sent minus loaded, so it's positive.` }
        ],
        hints: ['Two tests: the status, and the two counts.', 'Both counts are on the same row. Compare them in <code>WHERE</code>.', `<code>WHERE status = 'SUCCESS' AND rows_loaded &lt; rows_sent</code>`],
        pattern: { sql: `SELECT run_id, rows_sent, rows_loaded,\n  rows_sent - rows_loaded AS rows_missing\nFROM batch_runs\nWHERE status = 'SUCCESS'\n  AND rows_loaded < rows_sent;`, note: 'Test the counts, whatever the status says' },
        win: 'Five green runs, 15 rows gone. I hate this screen.'
      },
      {
        id: '7.18',
        title: 'On time, not only complete',
        from: 'Arif, batch support in IT',
        teach: '<p>A feed can load every row and still be too late. Times like <code>07:25</code> always have five characters, so they compare correctly as text, like dates.</p>',
        ex: [
          [`SELECT run_date, feed_name, finished_time`, `Show each run's date, feed and finish time`],
          [`FROM batch_runs`, `from the batch log,`],
          [`WHERE feed_name = 'PAYMENTS'`, `for the PAYMENTS feed,`],
          [`ORDER BY finished_time DESC`, `latest finish first,`],
          [`LIMIT 3;`, `and stop after 3 rows.`]
        ],
        task: `Desk Call starts at 07:00. Every feed has to be done before that, and 07:00 sharp is too late. Which runs didn't make it? <code>run_date</code>, <code>feed_name</code>, <code>status</code>, <code>finished_time</code>, latest finish first.`,
        solution: `SELECT run_date, feed_name, status, finished_time
FROM batch_runs
WHERE finished_time >= '07:00'
ORDER BY finished_time DESC;`,
        ordered: 'finished_time',
        altSolutions: [
          `SELECT run_date, feed_name, status, finished_time FROM batch_runs WHERE NOT finished_time < '07:00' ORDER BY finished_time DESC;`
        ],
        requires: [{ re: /finished_time\s*>=\s*'07:00'|'07:00'\s*<=\s*\w*\.?finished_time|NOT\s+\w*\.?finished_time\s*<\s*'07:00'/i, msg: `The rows match only because nothing finished at exactly 07:00. That's too late as well, so use <code>&gt;= '07:00'</code>.` }],
        wrong: [
          `SELECT run_date, feed_name, status, finished_time FROM batch_runs WHERE finished_time > '07:00' ORDER BY finished_time DESC;`,
          `SELECT run_date, feed_name, status, finished_time FROM batch_runs WHERE finished_time >= '07:00' AND status = 'FAILED' ORDER BY finished_time DESC;`,
          `SELECT run_date, feed_name, status, finished_time FROM batch_runs WHERE finished_time < '07:00' ORDER BY finished_time DESC;`,
          `SELECT run_date, feed_name, status, finished_time FROM batch_runs WHERE finished_time >= '07:00' ORDER BY finished_time;`
        ],
        traps: [
          { re: /'FAILED'/, msg: 'A late run can still say <code>SUCCESS</code>. Test the time, not the status.' },
          { re: /finished_time\s*<\s*'07:00'/i, msg: 'These are the runs that made it. Turn the comparison around.' }
        ],
        hints: [`It's one comparison on <code>finished_time</code>.`, `The time is text, so <code>'07:00'</code> goes in single quotes.`, `<code>WHERE finished_time &gt;= '07:00'</code>, then <code>ORDER BY finished_time DESC</code>`],
        win: 'All CORE_LOANS. So on those mornings they called with old numbers.',
        pattern: { sql: `SELECT run_date, feed_name, finished_time\nFROM batch_runs\nWHERE finished_time >= '07:00'\nORDER BY finished_time DESC;`, note: 'A feed that finished after its deadline' }
      },
      {
        id: '7.19',
        title: 'The next date',
        from: 'Arif, batch support in IT',
        teach: `<p>A date here is text, so <code>+ 1</code> doesn't give you the next day. <code>date(d, '+1 day')</code> does, also at the end of a month. The step is text with a number and a unit.</p>`,
        other: 'SQL Server: <code>DATEADD(day, 1, d)</code>. Oracle and PostgreSQL: <code>d + 1</code>. BigQuery and MySQL: <code>DATE_ADD(d, INTERVAL 1 DAY)</code>.',
        ex: [
          ["SELECT date('2026-10-31', '+1 day') AS next_day;", 'Show the day after 31 October.']
        ],
        task: 'A failed run goes again the next night. For the runs with <code>status</code> <code>FAILED</code>: <code>run_id</code>, <code>run_date</code>, <code>feed_name</code> and <code>rerun_date</code>, one day after <code>run_date</code>.',
        solution: `SELECT run_id, run_date, feed_name,
  date(run_date, '+1 day') AS rerun_date
FROM batch_runs
WHERE status = 'FAILED';`,
        altSolutions: [
          `SELECT run_id, run_date, feed_name,
  strftime('%Y-%m-%d', run_date, '+1 day') AS rerun_date
FROM batch_runs
WHERE status = 'FAILED';`
        ],
        wrong: [
          `SELECT run_id, run_date, feed_name, run_date + 1 AS rerun_date FROM batch_runs WHERE status = 'FAILED';`,
          `SELECT run_id, run_date, feed_name, date(run_date, '-1 day') AS rerun_date FROM batch_runs WHERE status = 'FAILED';`,
          `SELECT run_id, run_date, feed_name, date(run_date, '+1') AS rerun_date FROM batch_runs WHERE status = 'FAILED';`,
          `SELECT run_id, run_date, feed_name, date(run_date, '+1 day') AS rerun_date FROM batch_runs;`
        ],
        traps: [
          { re: /run_date\s*\+\s*\d/i, msg: `This turns the date into the number 2026 and adds to it. Use <code>date(run_date, '+1 day')</code>.` },
          { re: /date\(\s*run_date\s*,\s*'-/i, msg: 'A minus goes back in time. The rerun is a day later, so use a plus.' },
          { re: /date\(\s*run_date\s*,\s*'\+?\d+'\s*\)/i, msg: `The step needs a unit: <code>'+1 day'</code>. Without it, <code>date()</code> returns NULL.` },
          { re: /^(?![\s\S]*'FAILED')/i, msg: 'Only the failed runs. Filter on <code>status</code>.' }
        ],
        hints: ['One filter, one calculated column.', 'Same as the example, with <code>run_date</code> instead of the fixed date.', `<code>date(run_date, '+1 day') AS rerun_date</code>`],
        pattern: { sql: `SELECT id, date(some_date, '+1 day') AS next_day\nFROM table_name;`, note: 'Move a date forward' },
        win: 'Right. I remember both nights.',
      },
      {
        id: '7.20',
        title: 'Build a calendar',
        from: 'Arif, batch support in IT',
        teach: `<p>A log can't show the dates it missed, so make the list yourself. In <code>WITH RECURSIVE</code>, the first <code>SELECT</code> gives the first row. The second one reads the newest row and adds the next, until <code>WHERE</code> stops it.</p>`,
        other: 'Oracle and SQL Server leave out the word <code>RECURSIVE</code>. SQL Server stops after 100 steps unless you add <code>OPTION (MAXRECURSION 0)</code>.',
        ex: [
          ['WITH RECURSIVE calendar(d) AS (', 'Build a list called calendar with one column, d,'],
          ["  SELECT '2026-01-01'", 'starting at 1 January'],
          ['  UNION ALL', 'and adding rows,'],
          ["  SELECT date(d, '+1 day')", 'each one day after the last,'],
          ['  FROM calendar', 'taken from the list so far,'],
          ["  WHERE d < '2026-01-07'", 'while the date is still before 7 January.'],
          [')', 'Then'],
          ['SELECT d', 'show each date'],
          ['FROM calendar;', 'in the list.']
        ],
        task: 'First I need a calendar. Every date from 2026-10-01 to 2026-10-31, in one column called <code>run_date</code>. Fill in the blanks, you should get 31 rows.',
        starter: `WITH RECURSIVE calendar(run_date) AS (
  SELECT '____'
  UNION ALL
  SELECT date(run_date, '____')
  FROM calendar
  WHERE run_date < '____'
)
SELECT run_date
FROM calendar;`,
        fill: ['2026-10-01', '+1 day', '2026-10-31'],
        solution: `WITH RECURSIVE calendar(run_date) AS (
  SELECT '2026-10-01'
  UNION ALL
  SELECT date(run_date, '+1 day')
  FROM calendar
  WHERE run_date < '2026-10-31'
)
SELECT run_date
FROM calendar;`,
        wrong: [
          `WITH RECURSIVE calendar(run_date) AS (SELECT '2026-10-01' UNION ALL SELECT date(run_date, '+1 day') FROM calendar WHERE run_date <= '2026-10-31') SELECT run_date FROM calendar;`,
          `WITH RECURSIVE calendar(run_date) AS (SELECT '2026-10-01' UNION ALL SELECT date(run_date, '+1 day') FROM calendar WHERE run_date < '2026-10-30') SELECT run_date FROM calendar;`
        ],
        traps: [
          { re: /<=\s*'2026-10-31'/, msg: 'With <code>&lt;=</code>, 31 October still takes a step and adds 1 November. Use <code>&lt;</code>.' },
          { re: /<\s*'2026-10-30'/, msg: `The test runs before the step, so this stops at 30 October. Write <code>&lt; '2026-10-31'</code>.` },
          { re: /<\s*'2026-11-01'/, msg: '31 October passes this test and adds 1 November. Put the last date you want here.' },
          { re: /date\(\s*run_date\s*,\s*'\+?\d+'\s*\)/i, msg: `The step needs a unit: <code>'+1 day'</code>. Without it, <code>date()</code> returns NULL.` }
        ],
        hints: ['The first blank is the first date.', 'The middle one is the step: <code>+1 day</code>.', 'The last one is the last date you want, <code>2026-10-31</code>. The row before it passes the test and adds it.'],
        pattern: { sql: `WITH RECURSIVE calendar(d) AS (\n  SELECT '2026-01-01'\n  UNION ALL\n  SELECT date(d, '+1 day')\n  FROM calendar\n  WHERE d < '2026-01-31'\n)\nSELECT d\nFROM calendar;`, note: 'Build a list of every date in a range' },
        win: 'October, complete. Now we can see which nights are missing.',
      },
      {
        id: '7.21',
        title: 'Find the missing runs',
        from: 'Arif, batch support in IT',
        teach: '<p>A run that never started leaves no row, so no filter finds it. Pair every date with every feed, <code>LEFT JOIN</code> the log on both, and keep the NULLs. <code>RECURSIVE</code> stands once, right after <code>WITH</code>. The next step follows after a comma.</p>',
        ex: [
          ['WITH RECURSIVE calendar(d) AS (', 'Build a calendar'],
          ["  SELECT '2026-01-26'", 'starting at 26 January'],
          ['  UNION ALL', 'and adding'],
          ["  SELECT date(d, '+1 day')", 'one day at a time'],
          ['  FROM calendar', 'to the list so far'],
          ["  WHERE d < '2026-01-31'", 'up to 31 January.'],
          [')', 'Then'],
          ['SELECT calendar.d', 'show each date'],
          ['FROM calendar', 'from the calendar,'],
          ['LEFT JOIN collection_activities a', 'looking up activities'],
          ['  ON a.activity_date = calendar.d', 'on that date,'],
          ['WHERE a.activity_id IS NULL;', 'keeping dates where none were found.']
        ],
        task: 'Which runs never started? For every date from 2026-01-01 to 2026-10-31 and every <code>feed_name</code> in <code>batch_runs</code>, show the pairs with no run: <code>run_date</code> and <code>feed_name</code>. The calendar and the list of feeds are already there.',
        starter: `WITH RECURSIVE calendar(run_date) AS (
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
-- Your query starts here
`,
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
SELECT calendar.run_date, feeds.feed_name
FROM calendar
CROSS JOIN feeds
LEFT JOIN batch_runs r
  ON r.run_date = calendar.run_date
  AND r.feed_name = feeds.feed_name
WHERE r.run_id IS NULL;`,
        altSolutions: [
          `WITH RECURSIVE calendar(run_date) AS (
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
SELECT calendar.run_date, feeds.feed_name
FROM calendar
CROSS JOIN feeds
EXCEPT
SELECT run_date, feed_name
FROM batch_runs;`
        ],
        requires: [{ re: /\bRECURSIVE\b/i, msg: 'Right result. But dates from the log miss a night when both feeds were down. Build the calendar with <code>WITH RECURSIVE</code>.' }],
        wrong: [
          `SELECT run_date, feed_name FROM batch_runs WHERE status = 'FAILED';`,
          `WITH RECURSIVE calendar(run_date) AS (SELECT '2026-01-01' UNION ALL SELECT date(run_date, '+1 day') FROM calendar WHERE run_date < '2026-10-31'), feeds AS (SELECT DISTINCT feed_name FROM batch_runs) SELECT calendar.run_date, feeds.feed_name FROM calendar CROSS JOIN feeds LEFT JOIN batch_runs r ON r.run_date = calendar.run_date WHERE r.run_id IS NULL;`,
          `WITH RECURSIVE calendar(run_date) AS (SELECT '2026-01-01' UNION ALL SELECT date(run_date, '+1 day') FROM calendar WHERE run_date <= '2026-10-31'), feeds AS (SELECT DISTINCT feed_name FROM batch_runs) SELECT calendar.run_date, feeds.feed_name FROM calendar CROSS JOIN feeds LEFT JOIN batch_runs r ON r.run_date = calendar.run_date AND r.feed_name = feeds.feed_name WHERE r.run_id IS NULL;`,
          `WITH cal AS (SELECT DISTINCT run_date FROM batch_runs), feeds AS (SELECT DISTINCT feed_name FROM batch_runs) SELECT cal.run_date, feeds.feed_name FROM cal CROSS JOIN feeds LEFT JOIN batch_runs r ON r.run_date = cal.run_date AND r.feed_name = feeds.feed_name WHERE r.run_id IS NULL;`,
          `SELECT run_date, CASE WHEN MAX(feed_name) = 'CORE_LOANS' THEN 'PAYMENTS' ELSE 'CORE_LOANS' END AS feed_name FROM batch_runs GROUP BY run_date HAVING COUNT(DISTINCT feed_name) < 2;`
        ],
        traps: [
          { re: /'FAILED'/, msg: 'A failed run has a row. Arif wants the nights with no row at all.' },
          { re: /<=\s*'2026-10-31'/, msg: `With <code>&lt;=</code> the calendar goes on to 1 November, and that hasn't run yet. Use <code>&lt;</code>.` },
          { re: /ON\s+\w+\.run_date\s*=\s*\w+\.run_date\s+WHERE/i, msg: 'The other feed did run that night, so the date alone finds a match. Match <code>feed_name</code> too.' },
          { re: /\bCROSS\s+JOIN\b(?![\s\S]*\b(LEFT\s+JOIN|EXCEPT|NOT\s+EXISTS|NOT\s+IN)\b)/i, msg: 'The full list is there. Now <code>LEFT JOIN batch_runs</code> and keep the rows with no match.' },
          { re: /\bCROSS\s+JOIN\b(?![\s\S]*\b(ON|USING)\b)/i, msg: `<code>CROSS JOIN</code> has no <code>ON</code>, and that's right. Leave it as it is.` },
          { re: /\bCROSS\s+JOIN\b(?![\s\S]*\b(ON|USING)\b)[\s\S]*\b(EXCEPT|NOT\s+EXISTS|NOT\s+IN)\b/i, msg: 'The second query has to match date and feed. With <code>EXCEPT</code>, it returns <code>run_date</code> and <code>feed_name</code>, in the same order as the first.' }
        ],
        hints: ['The calendar and the feeds are there. The log is missing.', '<code>SELECT calendar.run_date, feeds.feed_name FROM calendar CROSS JOIN feeds</code>, then <code>LEFT JOIN batch_runs r</code>', 'Match <code>run_date</code> and <code>feed_name</code> in <code>ON</code>, then <code>WHERE r.run_id IS NULL</code>.'],
        pattern: { sql: `WITH RECURSIVE calendar(d) AS (...),\nfeeds AS (SELECT DISTINCT feed_name FROM batch_runs)\nSELECT calendar.d, feeds.feed_name\nFROM calendar\nCROSS JOIN feeds\nLEFT JOIN batch_runs r\n  ON r.run_date = calendar.d AND r.feed_name = feeds.feed_name\nWHERE r.run_id IS NULL;`, note: 'Find jobs that never ran' },
        win: `17 August is Independence Day. The other one I can't explain.`,
      },
      {
        id: '7.22',
        title: 'Overdue with no collector',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: '<p>[[Allocation|allocation]] says who gets which loan. An active assignment has no <code>unassigned_date</code>. Put that test in <code>ON</code>, so a loan with only old assignments finds nothing and comes back with NULL. In <code>WHERE</code> it would disappear.</p>',
        ex: [
          ['SELECT k.collector_id, k.collector_name, k.team', 'Show each collector and their team'],
          ['FROM collectors k', 'from the collectors table,'],
          ['LEFT JOIN loan_assignments g', 'looking up assignments'],
          ['  ON g.collector_id = k.collector_id', 'belonging to that collector'],
          ['  AND g.unassigned_date IS NULL', 'that are still active,'],
          ["WHERE k.team IN ('Field', 'Agency')", 'for field and agency staff in this example,'],
          ['  AND g.assignment_id IS NULL;', 'keeping those with no active loan.']
        ],
        task: 'I hear some late loans have nobody on them. Show me: <code>dpd</code> above 0, <code>status</code> not <code>Written Off</code>, no active assignment. <code>loan_id</code>, <code>dpd</code>, <code>status</code>, <code>outstanding</code>.',
        solution: `SELECT l.loan_id, l.dpd, l.status, l.outstanding
FROM loans l
LEFT JOIN loan_assignments g
  ON g.loan_id = l.loan_id
  AND g.unassigned_date IS NULL
WHERE l.dpd > 0
  AND l.status <> 'Written Off'
  AND g.assignment_id IS NULL;`,
        altSolutions: [
          `SELECT l.loan_id, l.dpd, l.status, l.outstanding
FROM loans l
WHERE l.dpd > 0
  AND l.status <> 'Written Off'
  AND NOT EXISTS (
    SELECT 1
    FROM loan_assignments g
    WHERE g.loan_id = l.loan_id
      AND g.unassigned_date IS NULL
  );`,
          `SELECT loan_id, dpd, status, outstanding
FROM loans
WHERE dpd > 0
  AND status <> 'Written Off'
  AND loan_id NOT IN (
    SELECT loan_id
    FROM loan_assignments
    WHERE unassigned_date IS NULL
  );`
        ],
        wrong: [
          `SELECT l.loan_id, l.dpd, l.status, l.outstanding FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id WHERE l.dpd > 0 AND l.status <> 'Written Off' AND g.assignment_id IS NULL;`,
          `SELECT l.loan_id, l.dpd, l.status, l.outstanding FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id WHERE l.dpd > 0 AND l.status <> 'Written Off' AND g.unassigned_date IS NULL;`,
          `SELECT l.loan_id, l.dpd, l.status, l.outstanding FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id AND g.unassigned_date IS NULL WHERE l.dpd > 0 AND g.assignment_id IS NULL;`
        ],
        traps: [
          { re: /^(?![\s\S]*unassigned_date)/i, msg: 'This only finds loans that never had a collector. One whose collector was taken off counts too. Test <code>unassigned_date IS NULL</code> in <code>ON</code>.' },
          { re: /LEFT\s+JOIN[\s\S]*\bWHERE[\s\S]*unassigned_date\s+IS\s+NULL/i, msg: 'In <code>WHERE</code>, this keeps the loans that do have a collector. Move it up into <code>ON</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: `Bu Ratih doesn't want the written-off ones. Add <code>status &lt;&gt; 'Written Off'</code>.` }
        ],
        hints: [`Start from <code>loans</code>. That's the side you have to keep.`, 'Two conditions in <code>ON</code>: the same loan, and <code>g.unassigned_date IS NULL</code>.', `In <code>WHERE</code>: <code>l.dpd &gt; 0</code>, <code>l.status &lt;&gt; 'Written Off'</code> and <code>g.assignment_id IS NULL</code>.`],
        pattern: { sql: `SELECT p.id\nFROM parent p\nLEFT JOIN child c\n  ON c.parent_id = p.id\n  AND c.end_date IS NULL\nWHERE c.id IS NULL;`, note: 'No active row: the "active" test goes in ON' },
        win: 'One of them is 354 days late, and nobody has it. Unbelievable.'
      },
      {
        id: '7.23',
        title: 'Two collectors on one loan',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: '<p>Two active collectors on one loan is wrong too: the customer gets called twice. Find those loans in a CTE, active rows only, with a count per loan. Then join back to get the names.</p>',
        ex: [
          ['SELECT collector_id, COUNT(*) AS active_loans', 'Show each collector with a count of their loans'],
          ['FROM loan_assignments', 'from the assignments table,'],
          ['WHERE unassigned_date IS NULL', 'looking at active ones only,'],
          ['GROUP BY collector_id', 'one row per collector,'],
          ['HAVING COUNT(*) >= 9;', 'keeping anyone holding 9 or more.']
        ],
        task: 'And which loans have more than one active collector, at any DPD? One row per active assignment on those loans: <code>loan_id</code>, <code>collector_name</code>, <code>assigned_date</code>. Sort by <code>loan_id</code>, then <code>assigned_date</code>.',
        solution: `WITH doubled AS (
  SELECT loan_id
  FROM loan_assignments
  WHERE unassigned_date IS NULL
  GROUP BY loan_id
  HAVING COUNT(*) > 1
)
SELECT g.loan_id, k.collector_name, g.assigned_date
FROM loan_assignments g
JOIN doubled d
  ON d.loan_id = g.loan_id
JOIN collectors k
  ON k.collector_id = g.collector_id
WHERE g.unassigned_date IS NULL
ORDER BY g.loan_id, g.assigned_date;`,
        ordered: 'assigned_date',
        altSolutions: [
          `SELECT g.loan_id, k.collector_name, g.assigned_date FROM loan_assignments g JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL AND g.loan_id IN (SELECT loan_id FROM loan_assignments WHERE unassigned_date IS NULL GROUP BY loan_id HAVING COUNT(*) > 1) ORDER BY g.loan_id, g.assigned_date;`,
          `WITH counted AS (SELECT loan_id, collector_id, assigned_date, COUNT(*) OVER (PARTITION BY loan_id) AS holders FROM loan_assignments WHERE unassigned_date IS NULL) SELECT c.loan_id, k.collector_name, c.assigned_date FROM counted c JOIN collectors k ON k.collector_id = c.collector_id WHERE c.holders > 1 ORDER BY c.loan_id, c.assigned_date;`
        ],
        wrong: [
          `WITH doubled AS (SELECT loan_id FROM loan_assignments GROUP BY loan_id HAVING COUNT(*) > 1) SELECT g.loan_id, k.collector_name, g.assigned_date FROM loan_assignments g JOIN doubled d ON d.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL ORDER BY g.loan_id, g.assigned_date;`,
          `WITH doubled AS (SELECT loan_id FROM loan_assignments WHERE unassigned_date IS NULL GROUP BY loan_id HAVING COUNT(*) > 1) SELECT g.loan_id, k.collector_name, g.assigned_date FROM loan_assignments g JOIN doubled d ON d.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id ORDER BY g.loan_id, g.assigned_date;`,
          `WITH doubled AS (SELECT g.loan_id FROM loan_assignments g JOIN loans l ON l.loan_id = g.loan_id WHERE g.unassigned_date IS NULL AND l.dpd > 0 GROUP BY g.loan_id HAVING COUNT(*) > 1) SELECT g.loan_id, k.collector_name, g.assigned_date FROM loan_assignments g JOIN doubled d ON d.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL ORDER BY g.loan_id, g.assigned_date;`,
          `WITH doubled AS (SELECT loan_id FROM loan_assignments WHERE unassigned_date IS NULL GROUP BY loan_id HAVING COUNT(*) > 1) SELECT g.loan_id, k.collector_name, g.assigned_date FROM loan_assignments g JOIN doubled d ON d.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL ORDER BY k.collector_name;`
        ],
        traps: [
          { re: /^(?![\s\S]*unassigned_date)/i, msg: 'This counts old assignments too, so every loan that changed hands shows up. Keep only <code>unassigned_date IS NULL</code>.' },
          { re: /unassigned_date\s+IS\s+NOT\s+NULL/i, msg: '<code>IS NOT NULL</code> means the assignment has ended. Active ones are <code>IS NULL</code>.' },
          { re: /\bdpd\b/i, msg: 'Any DPD counts, also 0. Take the <code>dpd</code> test out.' }
        ],
        hints: ['First the loans: <code>loan_assignments</code>, active rows only, grouped by <code>loan_id</code>, with <code>HAVING COUNT(*) &gt; 1</code>.', 'Join <code>loan_assignments</code> back to that list, and <code>collectors</code> for the name.', 'The outer query needs <code>WHERE g.unassigned_date IS NULL</code> as well, or old assignments come back.'],
        pattern: { sql: `WITH doubled AS (\n  SELECT id\n  FROM table_name\n  WHERE end_date IS NULL\n  GROUP BY id\n  HAVING COUNT(*) > 1\n)\nSELECT t.id, t.col_a\nFROM table_name t\nJOIN doubled d\n  ON d.id = t.id\nWHERE t.end_date IS NULL;`, note: 'More than one active row where only one is allowed, then list them' },
        win: 'All since 5 October. What changed that day?'
      },
      {
        id: '7.24',
        title: 'Who held the loan that day',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: '<p><code>unassigned_date IS NULL</code> only tells you who has the loan today. For an earlier day, the assignment must have started by then and not ended before it. Both tests go in <code>ON</code>, with brackets around the <code>OR</code>.</p>',
        ex: [
          [`SELECT g.collector_id, g.assigned_date, g.unassigned_date`, `Show the collector and the assignment's dates`],
          [`FROM loan_assignments g`, `from the assignments table,`],
          [`WHERE g.loan_id = 85`, `for loan 85,`],
          [`  AND g.assigned_date <= '2026-06-15'`, `where it started by 15 June`],
          [`  AND (g.unassigned_date IS NULL OR g.unassigned_date >= '2026-06-15');`, `and had not ended before that day.`]
        ],
        task: `Some people log work on loans that aren't theirs. Activities from 2026-10-01 on, with a <code>collector_id</code>, where that collector had no assignment for that loan on that day. <code>activity_id</code>, <code>loan_id</code>, <code>collector_id</code>, <code>activity_date</code>.`,
        solution: `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date
FROM collection_activities a
LEFT JOIN loan_assignments g
  ON g.loan_id = a.loan_id
  AND g.collector_id = a.collector_id
  AND g.assigned_date <= a.activity_date
  AND (g.unassigned_date IS NULL OR g.unassigned_date >= a.activity_date)
WHERE a.activity_date >= '2026-10-01'
  AND a.collector_id IS NOT NULL
  AND g.assignment_id IS NULL;`,
        altSolutions: [
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a WHERE a.activity_date >= '2026-10-01' AND a.collector_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM loan_assignments g WHERE g.loan_id = a.loan_id AND g.collector_id = a.collector_id AND g.assigned_date <= a.activity_date AND (g.unassigned_date IS NULL OR g.unassigned_date >= a.activity_date));`,
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a LEFT JOIN loan_assignments g ON g.loan_id = a.loan_id AND g.collector_id = a.collector_id AND a.activity_date BETWEEN g.assigned_date AND COALESCE(g.unassigned_date, '9999-12-31') WHERE a.activity_date >= '2026-10-01' AND a.collector_id IS NOT NULL AND g.assignment_id IS NULL;`
        ],
        wrong: [
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a LEFT JOIN loan_assignments g ON g.loan_id = a.loan_id AND g.collector_id = a.collector_id AND g.unassigned_date IS NULL WHERE a.activity_date >= '2026-10-01' AND a.collector_id IS NOT NULL AND g.assignment_id IS NULL;`,
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a LEFT JOIN loan_assignments g ON g.loan_id = a.loan_id AND g.collector_id = a.collector_id AND g.assigned_date <= a.activity_date AND (g.unassigned_date IS NULL OR g.unassigned_date >= a.activity_date) WHERE a.activity_date >= '2026-10-01' AND g.assignment_id IS NULL;`,
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a LEFT JOIN loan_assignments g ON g.loan_id = a.loan_id AND g.collector_id = a.collector_id AND g.assigned_date <= a.activity_date AND g.unassigned_date IS NULL OR g.unassigned_date >= a.activity_date WHERE a.activity_date >= '2026-10-01' AND a.collector_id IS NOT NULL AND g.assignment_id IS NULL;`,
          `SELECT a.activity_id, a.loan_id, a.collector_id, a.activity_date FROM collection_activities a LEFT JOIN loan_assignments g ON g.loan_id = a.loan_id AND g.assigned_date <= a.activity_date AND (g.unassigned_date IS NULL OR g.unassigned_date >= a.activity_date) WHERE a.activity_date >= '2026-10-01' AND a.collector_id IS NOT NULL AND g.assignment_id IS NULL;`
        ],
        traps: [
          { re: /^(?![\s\S]*assigned_date\s*<=|[\s\S]*BETWEEN)/i, msg: 'You need who had the loan on the day of the activity. Compare <code>assigned_date</code> with <code>activity_date</code>.' },
          { re: /assigned_date\s*<=\s*\w+\.activity_date\s+AND\s+\w+\.unassigned_date\s+IS\s+NULL\s+OR/i, msg: 'Without brackets, the <code>OR</code> matches other loans too. Put them around <code>unassigned_date IS NULL OR unassigned_date &gt;= activity_date</code>.' },
          { re: /^(?![\s\S]*collector_id\s+IS\s+NOT\s+NULL)(?![\s\S]*NOT\s+EXISTS)/i, msg: 'Auto SMS rows have no collector. Keep only <code>collector_id IS NOT NULL</code>.' }
        ],
        hints: ['Start from the activities, look for an assignment that covers the day, and keep the ones that find none.', '<code>ON</code>: loan, collector, <code>g.assigned_date &lt;= a.activity_date</code> and <code>(g.unassigned_date IS NULL OR g.unassigned_date &gt;= a.activity_date)</code>', '<code>WHERE</code>: the date, <code>a.collector_id IS NOT NULL</code> and <code>g.assignment_id IS NULL</code>'],
        win: 'Either they help each other or our list is wrong. 30 times in October.',
        pattern: { sql: `SELECT t.id, t.event_date\nFROM table_name t\nLEFT JOIN history_table h\n  ON h.id = t.id\n  AND h.start_date <= t.event_date\n  AND (h.end_date IS NULL OR h.end_date >= t.event_date)\nWHERE h.id IS NULL;`, note: 'Who or what was in force on the day of the event' }
      },
      {
        id: '7.25',
        title: 'Right team for the bucket',
        from: 'Bu Ratih, Head of Collection Operations',
        teach: `<p>Write down what's not allowed, each case in its own brackets, with <code>OR</code> between them. Then one more pair of brackets around the whole thing, or <code>AND</code> takes only the first case.</p>`,
        ex: [
          [`SELECT k.team,`, `For each team, show its name,`],
          [`  COUNT(*) AS active_loans,`, `how many loans it holds,`],
          [`  MIN(l.dpd) AS lowest_dpd,`, `the lowest DPD`],
          [`  MAX(l.dpd) AS highest_dpd`, `and the highest,`],
          [`FROM loan_assignments g`, `from the assignments`],
          [`JOIN loans l ON l.loan_id = g.loan_id`, `with each loan`],
          [`JOIN collectors k ON k.collector_id = g.collector_id`, `and each collector,`],
          [`WHERE g.unassigned_date IS NULL`, `using active assignments`],
          [`  AND l.status <> 'Written Off'`, `on loans not written off,`],
          [`GROUP BY k.team;`, `with one row per team.`]
        ],
        task: `Our rule: <code>Desk Call</code> has the loans up to 90 DPD, <code>Field</code> and <code>Agency</code> the ones above 90. Who has the wrong ones? Active assignments on loans that aren't <code>Written Off</code>: <code>loan_id</code>, <code>dpd</code>, <code>collector_name</code>, <code>team</code>.`,
        solution: `SELECT l.loan_id, l.dpd, k.collector_name, k.team
FROM loan_assignments g
JOIN loans l
  ON l.loan_id = g.loan_id
JOIN collectors k
  ON k.collector_id = g.collector_id
WHERE g.unassigned_date IS NULL
  AND l.status <> 'Written Off'
  AND (
    (k.team = 'Desk Call' AND l.dpd > 90)
    OR (k.team IN ('Field', 'Agency') AND l.dpd <= 90)
  );`,
        requires: [
          { re: /Written Off/i, msg: `The rows match only because no written-off loan breaks the rule today. Leave them out with <code>l.status &lt;&gt; 'Written Off'</code>.` },
          { re: /^(?![\s\S]*dpd\s*(>=|<)\s*90\b)/i, msg: 'The rows match only because no loan is at exactly 90 today. Up to 90 includes 90, so write <code>&lt;= 90</code> and <code>&gt; 90</code>.' }
        ],
        altSolutions: [
          `SELECT l.loan_id, l.dpd, k.collector_name, k.team FROM loan_assignments g JOIN loans l ON l.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL AND l.status <> 'Written Off' AND CASE WHEN l.dpd <= 90 THEN 'Desk Call' ELSE 'Field or Agency' END <> CASE WHEN k.team = 'Desk Call' THEN 'Desk Call' ELSE 'Field or Agency' END;`
        ],
        wrong: [
          `SELECT l.loan_id, l.dpd, k.collector_name, k.team FROM loan_assignments g JOIN loans l ON l.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL AND l.status <> 'Written Off' AND (k.team = 'Desk Call' AND l.dpd > 90) OR (k.team IN ('Field', 'Agency') AND l.dpd <= 90);`,
          `SELECT l.loan_id, l.dpd, k.collector_name, k.team FROM loan_assignments g JOIN loans l ON l.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL AND ((k.team = 'Desk Call' AND l.dpd > 90) OR (k.team IN ('Field', 'Agency') AND l.dpd <= 90));`,
          `SELECT l.loan_id, l.dpd, k.collector_name, k.team FROM loan_assignments g JOIN loans l ON l.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE l.status <> 'Written Off' AND ((k.team = 'Desk Call' AND l.dpd > 90) OR (k.team IN ('Field', 'Agency') AND l.dpd <= 90));`,
          `SELECT l.loan_id, l.dpd, k.collector_name, k.team FROM loan_assignments g JOIN loans l ON l.loan_id = g.loan_id JOIN collectors k ON k.collector_id = g.collector_id WHERE g.unassigned_date IS NULL AND l.status <> 'Written Off' AND k.team = 'Desk Call' AND l.dpd > 90;`
        ],
        traps: [
          { re: /'Written Off'[\s\S]*?\bAND\s*\(\s*k\.team[^()]*\)\s*OR\b/i, msg: 'The second case skips the active and status tests. Put one more pair of brackets around both cases.' },
          { re: /^(?![\s\S]*unassigned_date)/i, msg: `Old assignments don't count. Keep only <code>unassigned_date IS NULL</code>.` },
          { re: /'Desk Call'[^)]*dpd\s*>\s*\d+[^)]*\)\s*\)?\s*;?\s*$/i, msg: `That's half of the rule. Add the other case, Field or Agency at 90 or below.` }
        ],
        hints: ['Three tables: <code>loan_assignments</code>, <code>loans</code> for the DPD and status, <code>collectors</code> for the name and team.', 'Wrong is Desk Call above 90, or Field or Agency at 90 or below.', `<code>AND ((k.team = 'Desk Call' AND l.dpd &gt; 90) OR (k.team IN ('Field', 'Agency') AND l.dpd &lt;= 90))</code>`],
        win: 'Field has loans with 0 days late. Why would you visit those?',
        pattern: { sql: `WHERE g.end_date IS NULL\n  AND (\n    (k.team = 'Team A' AND t.size > 90)\n    OR (k.team = 'Team B' AND t.size <= 90)\n  )`, note: 'Allocation check: list the combinations the rule forbids' }
      },
      {
        id: '7.26',
        title: 'Near-duplicate customers',
        from: 'Pak Surya, collection system owner',
        teach: '<p>Join the table to itself on the phone, a [[self-join]]. <code>c1.customer_id &lt; c2.customer_id</code> stops a row from matching itself and shows each pair once. With <code>&lt;&gt;</code> you get every pair twice. A NULL phone matches nobody.</p>',
        ex: [
          ['SELECT b1.city, b1.branch_name AS first_branch, b2.branch_name AS second_branch', 'Show a city and two branch names'],
          ['FROM branches b1', 'from the branches table,'],
          ['JOIN branches b2', 'paired with the same table,'],
          ['  ON b2.city = b1.city', 'where the city matches'],
          ['  AND b1.branch_id < b2.branch_id;', 'and the first ID is the smaller one.']
        ],
        task: 'I think some customers are in here twice. Find pairs with the same <code>phone</code>, each pair once, the smaller <code>customer_id</code> first: <code>phone</code>, <code>first_id</code>, <code>first_name</code>, <code>second_id</code>, <code>second_name</code>.',
        solution: `SELECT c1.phone,
  c1.customer_id AS first_id,
  c1.full_name AS first_name,
  c2.customer_id AS second_id,
  c2.full_name AS second_name
FROM customers c1
JOIN customers c2
  ON c2.phone = c1.phone
  AND c1.customer_id < c2.customer_id;`,
        requires: [{ re: /(\w+)\.customer_id\s+(?:AS\s+)?first_id[\s\S]*(\1\.customer_id\s*<|>\s*\1\.customer_id)/i, msg: 'The pairs are right. The smaller ID has to be <code>first_id</code>, so swap the two sides.' }],
        wrong: [
          `SELECT c1.phone, c1.customer_id AS first_id, c1.full_name AS first_name, c2.customer_id AS second_id, c2.full_name AS second_name FROM customers c1 JOIN customers c2 ON c2.phone = c1.phone AND c1.customer_id <> c2.customer_id;`,
          `SELECT c1.phone, c1.customer_id AS first_id, c1.full_name AS first_name, c2.customer_id AS second_id, c2.full_name AS second_name FROM customers c1 JOIN customers c2 ON c2.phone = c1.phone;`,
          `SELECT c1.phone, c1.customer_id AS first_id, c1.full_name AS first_name, c2.customer_id AS second_id, c2.full_name AS second_name FROM customers c1 JOIN customers c2 ON c2.phone = c1.phone AND c1.customer_id > c2.customer_id;`
        ],
        traps: [
          { re: /customer_id\s*(<>|!=)/i, msg: 'With <code>&lt;&gt;</code> each pair comes twice, once in each direction. Use <code>&lt;</code>.' },
          { re: /^(?![\s\S]*customer_id\s*[<>])/i, msg: 'Every row matches itself on its own phone. Add a test on the two IDs.' }
        ],
        hints: ['You need <code>customers</code> twice, with two short names.', 'Join on the phone, and put the test on the IDs in the same <code>ON</code>.', '<code>ON c2.phone = c1.phone AND c1.customer_id &lt; c2.customer_id</code>'],
        pattern: { sql: `SELECT t1.id AS first_id, t2.id AS second_id\nFROM table_name t1\nJOIN table_name t2\n  ON t2.match_col = t1.match_col\n  AND t1.id < t2.id;`, note: 'List each matching pair once' },
        win: 'Three are the same name in capitals. The other seven I have to check.'
      },
      {
        id: '7.27',
        title: 'Build a test pack',
        from: 'Maya, UAT lead',
        teach: '<p>A [[test pack]] is all your checks in one table, stacked with <code>UNION ALL</code>. <code>COUNT(*)</code> is the rows tested, <code>SUM(CASE ...)</code> the ones that failed. Run it after every release, as a [[regression test]]. The request says what to test, then what fails.</p>',
        ex: [
          [`SELECT 'customers_no_phone' AS check_name,`, `Label the first check,`],
          [`  COUNT(*) AS rows_tested,`, `count the rows it tested`],
          [`  SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END) AS failed_rows`, `and count the rows with no phone,`],
          [`FROM customers`, `from the customers table,`],
          [`UNION ALL`, `then stack underneath`],
          [`SELECT 'dpd_below_zero',`, `a second check,`],
          [`  COUNT(*),`, `the rows it tested`],
          [`  SUM(CASE WHEN dpd < 0 THEN 1 ELSE 0 END)`, `and the rows where DPD is below zero,`],
          [`FROM loans;`, `from the loans table.`]
        ],
        task: 'Release is tonight. Per check: <code>check_name</code>, <code>rows_tested</code>, <code>failed_rows</code>.<ul><li><code>orphan_activities</code>: all activities, unknown loan</li><li><code>ptp_missing_fields</code>: PTP rows, date or amount missing</li><li><code>bad_payments</code>: all payments, zero or below</li><li><code>short_loads</code>: SUCCESS runs, <code>rows_loaded</code> below <code>rows_sent</code></li><li><code>negative_balances</code>: all loans, below zero</li></ul>',
        solution: `SELECT 'orphan_activities' AS check_name,
  COUNT(*) AS rows_tested,
  SUM(CASE WHEN l.loan_id IS NULL THEN 1 ELSE 0 END) AS failed_rows
FROM collection_activities a
LEFT JOIN loans l
  ON l.loan_id = a.loan_id
UNION ALL
SELECT 'ptp_missing_fields',
  COUNT(*),
  SUM(CASE WHEN ptp_date IS NULL OR ptp_amount IS NULL THEN 1 ELSE 0 END)
FROM collection_activities
WHERE result = 'PTP'
UNION ALL
SELECT 'bad_payments',
  COUNT(*),
  SUM(CASE WHEN amount <= 0 THEN 1 ELSE 0 END)
FROM payments
UNION ALL
SELECT 'short_loads',
  COUNT(*),
  SUM(CASE WHEN rows_loaded < rows_sent THEN 1 ELSE 0 END)
FROM batch_runs
WHERE status = 'SUCCESS'
UNION ALL
SELECT 'negative_balances',
  COUNT(*),
  SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END)
FROM loans;`,
        requires: [{ re: /\bUNION\b/i, msg: 'The numbers are right. Now stack the checks with <code>UNION ALL</code>.' }],
        altSolutions: [
          `SELECT 'orphan_activities' AS check_name, COUNT(*) AS rows_tested, COUNT(*) - COUNT(l.loan_id) AS failed_rows FROM collection_activities a LEFT JOIN loans l ON l.loan_id = a.loan_id UNION ALL SELECT 'ptp_missing_fields', COUNT(*), SUM(CASE WHEN ptp_date IS NULL OR ptp_amount IS NULL THEN 1 ELSE 0 END) FROM collection_activities WHERE result = 'PTP' UNION ALL SELECT 'bad_payments', COUNT(*), SUM(amount <= 0) FROM payments UNION ALL SELECT 'short_loads', COUNT(*), SUM(rows_loaded <> rows_sent) FROM batch_runs WHERE status = 'SUCCESS' UNION ALL SELECT 'negative_balances', COUNT(*), SUM(outstanding < 0) FROM loans;`,
          `SELECT 'orphan_activities' AS check_name, (SELECT COUNT(*) FROM collection_activities) AS rows_tested, (SELECT COUNT(*) FROM collection_activities WHERE loan_id NOT IN (SELECT loan_id FROM loans)) AS failed_rows UNION ALL SELECT 'ptp_missing_fields', (SELECT COUNT(*) FROM collection_activities WHERE result = 'PTP'), (SELECT COUNT(*) FROM collection_activities WHERE result = 'PTP' AND (ptp_date IS NULL OR ptp_amount IS NULL)) UNION ALL SELECT 'bad_payments', (SELECT COUNT(*) FROM payments), (SELECT COUNT(*) FROM payments WHERE amount <= 0) UNION ALL SELECT 'short_loads', (SELECT COUNT(*) FROM batch_runs WHERE status = 'SUCCESS'), (SELECT COUNT(*) FROM batch_runs WHERE status = 'SUCCESS' AND rows_loaded < rows_sent) UNION ALL SELECT 'negative_balances', (SELECT COUNT(*) FROM loans), (SELECT COUNT(*) FROM loans WHERE outstanding < 0);`
        ],
        wrong: [
          `SELECT 'orphan_activities' AS check_name, COUNT(*) AS failed_rows FROM collection_activities a LEFT JOIN loans l ON l.loan_id = a.loan_id WHERE l.loan_id IS NULL UNION ALL SELECT 'ptp_missing_fields', COUNT(*) FROM collection_activities WHERE result = 'PTP' AND (ptp_date IS NULL OR ptp_amount IS NULL) UNION ALL SELECT 'bad_payments', COUNT(*) FROM payments WHERE amount <= 0 UNION ALL SELECT 'short_loads', COUNT(*) FROM batch_runs WHERE status = 'SUCCESS' AND rows_loaded < rows_sent UNION ALL SELECT 'negative_balances', COUNT(*) FROM loans WHERE outstanding < 0;`,
          `SELECT 'orphan_activities' AS check_name, COUNT(*) AS rows_tested, SUM(CASE WHEN l.loan_id IS NULL THEN 1 ELSE 0 END) AS failed_rows FROM collection_activities a LEFT JOIN loans l ON l.loan_id = a.loan_id UNION ALL SELECT 'ptp_missing_fields', COUNT(*), SUM(CASE WHEN ptp_date IS NULL OR ptp_amount IS NULL THEN 1 ELSE 0 END) FROM collection_activities WHERE result = 'PTP' UNION ALL SELECT 'bad_payments', COUNT(*), SUM(CASE WHEN amount <= 0 THEN 1 ELSE 0 END) FROM payments UNION ALL SELECT 'short_loads', COUNT(*), SUM(CASE WHEN rows_loaded < rows_sent THEN 1 ELSE 0 END) FROM batch_runs UNION ALL SELECT 'negative_balances', COUNT(*), SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END) FROM loans;`,
          `SELECT 'orphan_activities' AS check_name, COUNT(*) AS rows_tested, SUM(CASE WHEN l.loan_id IS NULL THEN 1 ELSE 0 END) AS failed_rows FROM collection_activities a LEFT JOIN loans l ON l.loan_id = a.loan_id UNION ALL SELECT 'ptp_missing_fields', COUNT(*), SUM(CASE WHEN ptp_date IS NULL OR ptp_amount IS NULL THEN 1 ELSE 0 END) FROM collection_activities WHERE result = 'PTP' UNION ALL SELECT 'bad_payments', COUNT(*), SUM(CASE WHEN amount < 0 THEN 1 ELSE 0 END) FROM payments UNION ALL SELECT 'short_loads', COUNT(*), SUM(CASE WHEN rows_loaded < rows_sent THEN 1 ELSE 0 END) FROM batch_runs WHERE status = 'SUCCESS' UNION ALL SELECT 'negative_balances', COUNT(*), SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END) FROM loans;`,
          `SELECT 'orphan_activities' AS check_name, COUNT(*) AS rows_tested, SUM(CASE WHEN l.loan_id IS NULL THEN 1 ELSE 0 END) AS failed_rows FROM collection_activities a LEFT JOIN loans l ON l.loan_id = a.loan_id UNION ALL SELECT 'ptp_missing_fields', COUNT(*), SUM(CASE WHEN ptp_date IS NULL OR ptp_amount IS NULL THEN 1 ELSE 0 END) FROM collection_activities WHERE result = 'ptp' UNION ALL SELECT 'bad_payments', COUNT(*), SUM(CASE WHEN amount <= 0 THEN 1 ELSE 0 END) FROM payments UNION ALL SELECT 'short_loads', COUNT(*), SUM(CASE WHEN rows_loaded < rows_sent THEN 1 ELSE 0 END) FROM batch_runs WHERE status = 'SUCCESS' UNION ALL SELECT 'negative_balances', COUNT(*), SUM(CASE WHEN outstanding < 0 THEN 1 ELSE 0 END) FROM loans;`
        ],
        traps: [
          { re: /^(?![\s\S]*\b(CASE|SELECT\s+COUNT\s*\(\s*\*\s*\)\s+FROM\s+\w+\s+WHERE|SUM\s*\(\s*\w+\s*(<|>)|COUNT\s*\(\s*\*\s*\)\s*-\s*COUNT)\b)/i, msg: 'Each line needs two numbers: <code>COUNT(*)</code> for the rows tested and <code>SUM(CASE WHEN ... THEN 1 ELSE 0 END)</code> for the failed ones.' },
          { re: /amount\s*<\s*0\b/i, msg: '<code>bad_payments</code> includes zero, so use <code>&lt;=</code>.' },
          { re: /LEFT\s+JOIN/i, msg: '<code>COUNT(*)</code> after the <code>LEFT JOIN</code> is right for <code>orphan_activities</code>. If a number is off, look at the other checks.' },
          { re: /LEFT\s+JOIN/i, msg: 'Run each <code>SELECT</code> alone and compare the number with your earlier result for that check.' }
        ],
        hints: ['Each check is a small query: a label, <code>COUNT(*)</code> and a <code>SUM(CASE ...)</code>. You wrote most of the tests already.', `The first <code>SELECT</code> names the columns. <code>WHERE</code> picks the rows to test, such as <code>result = 'PTP'</code>. What fails goes in <code>CASE</code>.`, `One line: <code>SELECT 'bad_payments', COUNT(*), SUM(CASE WHEN amount &lt;= 0 THEN 1 ELSE 0 END) FROM payments</code>. Put <code>UNION ALL</code> between the five.`],
        pattern: { sql: `SELECT 'check_one' AS check_name,\n  COUNT(*) AS rows_tested,\n  SUM(CASE WHEN ... THEN 1 ELSE 0 END) AS failed_rows\nFROM table_a\nUNION ALL\nSELECT 'check_two',\n  COUNT(*),\n  SUM(CASE WHEN ... THEN 1 ELSE 0 END)\nFROM table_b;`, note: 'A test pack: one row per check, rows tested beside rows failed' },
        win: 'One pass, four failures. Same query again tomorrow morning, please.'
      },
      {
        id: '7.28',
        type: 'quiz',
        title: 'From query to defect report',
        teach: '<p>IT has to be able to repeat what you found. Write what you expected, what you got, how many rows, a few IDs, and the query. If you guess at the cause, call it a guess.</p>',
        question: 'You found these five short loads. Which report do you send to IT?',
        code: `SELECT run_id, run_date, feed_name, rows_sent, rows_loaded\nFROM batch_runs\nWHERE status = 'SUCCESS'\n  AND rows_loaded < rows_sent;`,
        showCodeResult: true,
        check: { sql: `SELECT COUNT(*) FROM batch_runs WHERE status = 'SUCCESS' AND rows_loaded < rows_sent`, equals: 5 },
        choices: [
          { t: 'Expected: rows_loaded equals rows_sent on every SUCCESS run. Actual: 5 of 604 runs are short, 15 rows lost. Run_ids 83, 277, 306, 527, 558. Query attached, data as of 2026-10-31.', correct: true, why: 'Yes. The rule, the result, the count, the IDs and the query. IT can start right away.' },
          { t: 'The batch is broken and the numbers are wrong. Please fix urgently.', why: `No rule, no count, no IDs. They'll call you back and ask for all of it.` },
          { t: 'Query attached. Please check the result.', why: 'They have to guess what you expected and what looks wrong. Write both.' },
          { t: 'Run 83 loaded 540 of 542 rows. Please look at it.', why: 'True, but it hides the other four. They fix one run and close the ticket.' },
          { t: 'The load job has a bug that skips bad records. Please patch the job. 5 runs affected.', why: 'You can prove that rows are missing, not why. A wrong guess sends them to the wrong place.' }
        ],
        win: 'IT runs the query, sees the same five runs and can start.'
      },
      {
        id: '7.29',
        checkpoint: true,
        title: 'Checkpoint: a check from a spec',
        from: 'Wulan, Internal Audit',
        teach: '<p>One query per rule, each with its own label, stacked with <code>UNION ALL</code>. A loan that breaks both rules gets two rows.</p>',
        task: 'Two rules for <code>Written Off</code> loans: <code>write_off_date</code> must be filled, and the loan must have an active assignment (<code>unassigned_date</code> is NULL). One row per failure: <code>loan_id</code> and <code>failed_rule</code>, either <code>No write-off date</code> or <code>No active collector</code>.',
        solution: `SELECT loan_id, 'No write-off date' AS failed_rule
FROM loans
WHERE status = 'Written Off'
  AND write_off_date IS NULL
UNION ALL
SELECT l.loan_id, 'No active collector'
FROM loans l
LEFT JOIN loan_assignments g
  ON g.loan_id = l.loan_id
  AND g.unassigned_date IS NULL
WHERE l.status = 'Written Off'
  AND g.assignment_id IS NULL;`,
        altSolutions: [
          `SELECT loan_id, 'No write-off date' AS failed_rule
FROM loans
WHERE status = 'Written Off'
  AND write_off_date IS NULL
UNION ALL
SELECT loan_id, 'No active collector'
FROM loans
WHERE status = 'Written Off'
  AND loan_id NOT IN (
    SELECT loan_id
    FROM loan_assignments
    WHERE unassigned_date IS NULL
  );`,
          `SELECT loan_id, 'No write-off date' AS failed_rule
FROM loans
WHERE status = 'Written Off'
  AND write_off_date IS NULL
UNION ALL
SELECT l.loan_id, 'No active collector'
FROM loans l
WHERE l.status = 'Written Off'
  AND NOT EXISTS (
    SELECT 1
    FROM loan_assignments g
    WHERE g.loan_id = l.loan_id
      AND g.unassigned_date IS NULL
  );`
        ],
        requires: [
          { re: /unassigned_date/i, msg: 'Rule 2 is about an active assignment, so test <code>unassigned_date</code>. A loan whose last collector was taken off fails too.' },
          { re: /\bUNION\b/i, msg: 'Right rows for today. But a loan that fails both rules needs two rows. Write one query per rule and stack them with <code>UNION ALL</code>.' }
        ],
        wrong: [
          `SELECT loan_id, 'No write-off date' AS failed_rule FROM loans WHERE status = 'Written Off' AND write_off_date IS NULL;`,
          `SELECT loan_id, 'No write-off date' AS failed_rule FROM loans WHERE status = 'Written Off' AND write_off_date IS NULL UNION ALL SELECT l.loan_id, 'No active collector' FROM loans l JOIN loan_assignments g ON g.loan_id = l.loan_id AND g.unassigned_date IS NULL WHERE l.status = 'Written Off' AND g.assignment_id IS NULL;`,
          `SELECT loan_id, 'No write-off date' AS failed_rule FROM loans WHERE status = 'Written Off' AND write_off_date IS NULL UNION ALL SELECT l.loan_id, 'No active collector' FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id WHERE l.status = 'Written Off' AND g.unassigned_date IS NULL;`,
          `SELECT loan_id, 'No write-off date' AS failed_rule FROM loans WHERE write_off_date IS NULL UNION ALL SELECT l.loan_id, 'No active collector' FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id AND g.unassigned_date IS NULL WHERE l.status = 'Written Off' AND g.assignment_id IS NULL;`,
          `SELECT loan_id, 'No write-off date' AS failed_rule FROM loans WHERE status = 'Written Off' AND write_off_date IS NULL UNION ALL SELECT l.loan_id, 'No active collector' FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id WHERE l.status = 'Written Off' AND g.assignment_id IS NULL;`,
          `SELECT loan_id, 'No write-off date' AS failed_rule FROM loans WHERE status = 'Written Off' AND write_off_date IS NULL UNION ALL SELECT loan_id, 'No active collector' FROM loans WHERE status = 'Written Off' AND loan_id NOT IN (SELECT loan_id FROM loan_assignments);`,
          `SELECT l.loan_id, CASE WHEN l.write_off_date IS NULL THEN 'No write-off date' ELSE 'No active collector' END AS failed_rule FROM loans l LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id AND g.unassigned_date IS NULL WHERE l.status = 'Written Off' AND (l.write_off_date IS NULL OR g.assignment_id IS NULL);`
        ],
        traps: [
          { re: /^(?![\s\S]*No active collector)/i, msg: `That's one rule of two. Add the loans with no active assignment.` },
          { re: /^(?![\s\S]*No write-off date)/i, msg: `That's one rule of two. Add the loans with no <code>write_off_date</code>.` },
          { re: /LEFT\s+JOIN(?:(?!\bUNION\b)[\s\S])*\bWHERE(?:(?!\bUNION\b)[\s\S])*\bunassigned_date\s+IS\s+NULL/i, msg: 'After a <code>LEFT JOIN</code>, the active test goes in <code>ON</code>. In <code>WHERE</code> it keeps the loans that do have a collector.' },
          { re: /(?:\b(?!(?:LEFT|OUTER)\b)\w+|[^\w\s])\s+JOIN\s+loan_assignments\b/i, msg: 'A plain <code>JOIN</code> drops the loans with no assignment, and those are the failures. Use <code>LEFT JOIN</code>.' },
          { re: /FROM\s+loans(\s+l)?\s+WHERE\s+(l\.)?write_off_date\s+IS\s+NULL/i, msg: 'Rule 1 is only for Written Off loans. The others are supposed to have no write-off date.' }
        ],
        hints: ['Rule 1 needs one table and two tests in <code>WHERE</code>.', 'Rule 2 works like the late loans with nobody on them. Put <code>UNION ALL</code> between the two queries.', `Rule 2: <code>LEFT JOIN loan_assignments g ON g.loan_id = l.loan_id AND g.unassigned_date IS NULL</code>, then <code>WHERE l.status = 'Written Off' AND g.assignment_id IS NULL</code>`],
        pattern: { sql: `SELECT id, 'Rule one failed' AS failed_rule\nFROM table_name\nWHERE ...\nUNION ALL\nSELECT id, 'Rule two failed'\nFROM table_name\nWHERE ...;`, note: 'One row per failure, labeled by rule' },
        win: 'Then my report has three more findings. Nobody likes my reports.'
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
