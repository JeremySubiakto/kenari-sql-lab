/* Level 4: break hard questions into small steps, and read long queries calmly. */
(function (root) {
  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 4,
    title: 'Work in Steps',
    rank: 'Query Planner',
    tagline: 'One hard question, a few small steps.',
    goal: 'Put a query inside a query, and give each step a name.',
    terms: {
      'inner query': 'The query inside the brackets, also called a subquery.',
      'outer query': 'The main query, the one around the brackets.',
      'EXISTS': 'True when the query in brackets finds at least one row.',
      'correlated subquery': 'A subquery that uses a value from the outer query, so it runs again for each row.'
    },
    lessons: [
      {
        id: '4.1',
        title: 'A query inside a query',
        from: 'Fitri, Desk Call lead',
        teach: '<p>You need the average before you can filter on it. Put a second query in brackets where the number belongs, a [[subquery]]. The [[inner query]] runs first, and the [[outer query]] uses its number.</p>',
        other: 'SQLite takes the first row when the brackets return several. Other databases give an error.',
        ex: [
          ['SELECT loan_id, product, dpd', 'Show the loan, its product and its days past due'],
          ['FROM loans', 'from the loans table,'],
          ['WHERE dpd = (', 'keeping only loans whose days past due equal'],
          ['  SELECT MAX(dpd)', 'the highest value'],
          ['  FROM loans', 'anywhere in the loans table,'],
          [');', 'which the database works out first.']
        ],
        task: `My senior callers should take the big [[KTA]] loans. That's every KTA loan above the average <code>outstanding</code> of all KTA loans. <code>loan_id</code>, <code>customer_id</code> and <code>outstanding</code>, biggest first.`,
        starter: `SELECT loan_id, customer_id, outstanding
FROM loans
WHERE product = 'KTA'
  AND outstanding > (
    SELECT ____(outstanding)
    FROM loans
    WHERE product = ____
  )
ORDER BY outstanding DESC;`,
        fill: ['AVG', `'KTA'`],
        solution: `SELECT loan_id, customer_id, outstanding
FROM loans
WHERE product = 'KTA'
  AND outstanding > (
    SELECT AVG(outstanding)
    FROM loans
    WHERE product = 'KTA'
  )
ORDER BY outstanding DESC;`,
        ordered: 'outstanding',
        hints: [`The average is the number you don't have yet. The brackets work it out.`, 'First blank: the function for an average. Second blank: the product.', `<code>AVG</code> and <code>'KTA'</code>, with the quotes.`],
        requires: [{ re: /\(\s*SELECT\b/i, msg: 'Right today, but a typed average gets old. Put a <code>SELECT</code> in brackets there.' },
          { re: /^(?![\s\S]*\(\s*SELECT\b(?:[^()]|\([^()]*\))*?\b(status|dpd)\b)/i, msg: 'Same rows today, but the average is over all KTA loans. Take the extra filter out of the brackets.' }
        ],
        traps: [
          { re: /WHERE[^()]*\bAVG\s*\(/i, msg: `<code>AVG</code> can't stand in <code>WHERE</code> alone. Give it its own query: <code>(SELECT AVG(outstanding) FROM loans WHERE ...)</code>.` },
          { re: />\s*\(\s*SELECT\s+AVG\s*\(\s*outstanding\s*\)\s*FROM\s+loans\s*\)/i, msg: `This is the average of every product. Add <code>WHERE product = 'KTA'</code> inside the brackets.` },
          { re: /^(?![\s\S]*product\s*=\s*'KTA'[\s\S]*product\s*=\s*'KTA')[\s\S]*\(\s*SELECT[\s\S]*product\s*=\s*'KTA'/i, msg: `The list still has every product. Add <code>product = 'KTA'</code> to the outer <code>WHERE</code>.` }
        ],
        wrong: [
          `SELECT loan_id, customer_id, outstanding FROM loans WHERE product = 'KTA' AND outstanding > (SELECT AVG(outstanding) FROM loans) ORDER BY outstanding DESC;`,
          `SELECT loan_id, customer_id, outstanding FROM loans WHERE outstanding > (SELECT AVG(outstanding) FROM loans WHERE product = 'KTA') ORDER BY outstanding DESC;`,
          `SELECT loan_id, customer_id, outstanding FROM loans WHERE product = 'KTA' AND outstanding > (SELECT AVG(outstanding) FROM loans WHERE product = 'KTA');`,
          `SELECT loan_id, customer_id, outstanding FROM loans WHERE product = 'KTA' AND outstanding > 24643677 ORDER BY outstanding DESC;`,
          `SELECT loan_id, customer_id, outstanding FROM loans WHERE product = 'KTA' AND outstanding > (SELECT AVG(outstanding) FROM loans WHERE product = 'KTA' AND status <> 'Written Off') ORDER BY outstanding DESC;`
        ],
        altSolutions: [
          `SELECT loan_id, customer_id, outstanding FROM loans WHERE outstanding > (SELECT AVG(outstanding) FROM loans WHERE product = 'KTA') AND product = 'KTA' ORDER BY outstanding DESC;`,
          `SELECT l.loan_id, l.customer_id, l.outstanding FROM loans l WHERE l.product = 'KTA' AND l.outstanding > (SELECT SUM(x.outstanding) * 1.0 / COUNT(*) FROM loans x WHERE x.product = 'KTA') ORDER BY l.outstanding DESC;`
        ],
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b > (\n  SELECT AVG(col_b)\n  FROM table_name\n);`, note: 'Compare each row with one calculated value' },
        win: `The top one is 92 million. I'll split them up.`
      },
      {
        id: '4.2',
        title: 'A subquery that returns a list',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>IN</code> can get its list from a subquery. The subquery returns one column, the same kind of ID as the one before <code>IN</code>.</p><p>A JOIN would repeat a loan for every match. <code>IN</code> keeps it once.</p>',
        ex: [
          ['SELECT customer_id, full_name', `Show each customer's ID and name`],
          ['FROM customers', 'from the customers table,'],
          ['WHERE customer_id IN (', 'keeping only customers found in'],
          ['  SELECT customer_id', 'the list of customer IDs'],
          ['  FROM loans', 'taken from the loans table'],
          ['  WHERE collectibility = 5', 'for loans graded Kol 5,'],
          [')', 'which ends the list,'],
          ['LIMIT 5;', 'and stop after 5 rows, to keep this preview short.']
        ],
        task: `Which numbers are wrong? Late loans (<code>dpd</code> above 0) with at least one activity where <code>result</code> is <code>'Wrong Number'</code>, dated 1 September 2026 or later. <code>loan_id</code>, <code>customer_id</code>, <code>product</code>, <code>dpd</code>, each loan once.`,
        starter: `SELECT loan_id, customer_id, product, dpd
FROM loans
WHERE dpd > 0
  AND loan_id IN (
    -- Write the inner query here. It returns one column: loan_id.
  );`,
        solution: `SELECT loan_id, customer_id, product, dpd
FROM loans
WHERE dpd > 0
  AND loan_id IN (
    SELECT loan_id
    FROM collection_activities
    WHERE result = 'Wrong Number'
      AND activity_date >= '2026-09-01'
  );`,
        hints: ['Write the inner query first. Which table has the result of each call?', 'It reads <code>collection_activities</code>, returns only <code>loan_id</code>, and filters on <code>result</code> and <code>activity_date</code>.', `<code>SELECT loan_id FROM collection_activities WHERE result = 'Wrong Number' AND activity_date &gt;= '2026-09-01'</code>`],
        requires: [
          { re: /\bIN\s*\(\s*SELECT\b/i, msg: `The list is right. Now write it with <code>WHERE loan_id IN (SELECT ...)</code>, then you don't need <code>DISTINCT</code>.` },
          { re: /^(?![\s\S]*\bactivity_date\s*>\s*'2026-09-01')/i, msg: 'Same rows today, but 1 September counts too. Use <code>&gt;=</code>.' }
        ],
        traps: [
          { re: /^(?![\s\S]*\bdpd\s*(>|<>|!=))/i, msg: 'Some of these loans are paid up to date. Add <code>dpd &gt; 0</code> to the outer <code>WHERE</code>.' },
          { re: /^(?![\s\S]*\bactivity_date\b)/i, msg: `You have wrong numbers from any date. Inside the brackets, keep <code>activity_date</code> from <code>'2026-09-01'</code> on.` },
          { re: /\bJOIN\b/i, msg: 'A JOIN repeats a loan that had two wrong numbers. <code>IN</code> keeps it once.' },
          { re: /\bIN\s*\(\s*SELECT\s+(\*|[\w.]+\s*,)/i, msg: 'The list for <code>IN</code> can only have one column. Select <code>loan_id</code> and nothing else.' },
          { re: /\bIN\s*\(\s*SELECT\s+(\w+\.)?(activity_id|customer_id|collector_id)\b/i, msg: `That's another kind of ID than the one before <code>IN</code>. Select <code>loan_id</code>.` }
        ],
        wrong: [
          `SELECT l.loan_id, l.customer_id, l.product, l.dpd FROM loans l JOIN collection_activities a ON a.loan_id = l.loan_id WHERE l.dpd > 0 AND a.result = 'Wrong Number' AND a.activity_date >= '2026-09-01';`,
          `SELECT loan_id, customer_id, product, dpd FROM loans WHERE dpd > 0 AND loan_id IN (SELECT loan_id FROM collection_activities WHERE result = 'Wrong Number');`,
          `SELECT loan_id, customer_id, product, dpd FROM loans WHERE dpd > 0 AND loan_id IN (SELECT activity_id FROM collection_activities WHERE result = 'Wrong Number' AND activity_date >= '2026-09-01');`,
          `SELECT loan_id, customer_id, product, dpd FROM loans WHERE dpd > 0 AND loan_id IN (SELECT loan_id FROM collection_activities WHERE result = 'Wrong Number' AND activity_date >= '2026-10-01');`,
          `SELECT loan_id, customer_id, product, dpd FROM loans WHERE loan_id IN (SELECT loan_id FROM collection_activities WHERE result = 'Wrong Number' AND activity_date >= '2026-09-01');`,
          `SELECT loan_id, customer_id, product, dpd FROM loans WHERE dpd > 0 AND loan_id IN (SELECT loan_id FROM collection_activities WHERE result = 'Wrong Number' AND activity_date > '2026-09-01');`
        ],
        altSolutions: [
          `SELECT loan_id, customer_id, product, dpd FROM loans WHERE dpd > 0 AND loan_id IN (SELECT a.loan_id FROM collection_activities a WHERE a.result = 'Wrong Number' AND a.activity_date > '2026-08-31');`,
          `SELECT loan_id, customer_id, product, dpd FROM loans WHERE loan_id IN (SELECT DISTINCT loan_id FROM collection_activities WHERE result = 'Wrong Number' AND activity_date BETWEEN '2026-09-01' AND '2026-10-31') AND dpd <> 0;`
        ],
        pattern: { sql: `SELECT col_a\nFROM table_a\nWHERE id IN (\n  SELECT id\n  FROM table_b\n  WHERE col_b = 'value'\n);`, note: 'Filter using a list from another table' },
        win: 'Good. These go to [[skip tracing]], my people can stop dialling them.'
      },
      {
        id: '4.3',
        title: 'An inner query that uses the outer query',
        from: 'Fitri, Desk Call lead',
        teach: `<p>The inner query below uses <code>l.loan_id</code> from outside, so it runs again for every loan, with that loan's ID. That's a [[correlated subquery]]. Without the link, every row gets the same count.</p>`,
        ex: [
          [`SELECT l.loan_id, l.product`, `Show each loan's ID and product`],
          [`FROM loans l`, `from the loans table,`],
          [`WHERE (`, `keeping a loan only if`],
          [`  SELECT COUNT(*)`, `the number of rows`],
          [`  FROM loan_assignments g`, `in the assignments table`],
          [`  WHERE g.loan_id = l.loan_id`, `for the loan we are checking now`],
          [`) >= 3;`, `is 3 or more.`]
        ],
        task: 'Some people get three calls a day from us, because they have three loans. Who has 3 or more rows in <code>loans</code>? <code>customer_id</code>, <code>full_name</code>, <code>city</code>.',
        starter: `SELECT c.customer_id, c.full_name, c.city
FROM customers c
WHERE (
  SELECT ____(*)
  FROM loans l
  WHERE l.customer_id = ____
) >= 3;`,
        fill: ['COUNT', 'c.customer_id'],
        solution: `SELECT c.customer_id, c.full_name, c.city
FROM customers c
WHERE (
  SELECT COUNT(*)
  FROM loans l
  WHERE l.customer_id = c.customer_id
) >= 3;`,
        hints: ['For each customer, the inner query counts their loans.', `First blank: the function that counts rows. Second blank: the customer's ID from outside, with the <code>c</code> in front.`, '<code>COUNT</code> and <code>c.customer_id</code>'],
        requires: [{ re: /\(\s*SELECT\b[\s\S]*\b(c|customers)\.customer_id\b/i, msg: 'The customers are right. Now do the count in brackets, with <code>WHERE l.customer_id = c.customer_id</code>.' }],
        traps: [
          { re: /\(\s*SELECT\s+COUNT\s*\(\s*\*\s*\)\s*FROM\s+loans(\s+\w+)?\s*\)/i, msg: 'Everybody gets the same count, because nothing links the brackets to the customer. Add <code>WHERE l.customer_id = c.customer_id</code>.' },
          { re: /\bl\.customer_id\s*=\s*(l\.)?customer_id\b|WHERE\s+customer_id\s*=\s*customer_id\b/i, msg: `Inside the brackets, <code>customer_id</code> alone means the inner table, so it's compared with itself. Write <code>c.customer_id</code>.` },
          { re: /\)\s*>\s*3\b/, msg: '3 counts too, so use <code>&gt;= 3</code>.' }
        ],
        wrong: [
          `SELECT c.customer_id, c.full_name, c.city FROM customers c WHERE (SELECT COUNT(*) FROM loans l) >= 3;`,
          `SELECT c.customer_id, c.full_name, c.city FROM customers c WHERE (SELECT COUNT(*) FROM loans l WHERE l.customer_id = customer_id) >= 3;`,
          `SELECT c.customer_id, c.full_name, c.city FROM customers c WHERE (SELECT COUNT(*) FROM loans l WHERE l.customer_id = c.customer_id) > 3;`,
          `SELECT c.customer_id, c.full_name, c.city FROM customers c JOIN loans l ON l.customer_id = c.customer_id GROUP BY c.customer_id, c.full_name, c.city HAVING COUNT(*) >= 3;`
        ],
        altSolutions: [
          `SELECT customer_id, full_name, city FROM customers WHERE (SELECT COUNT(*) FROM loans WHERE loans.customer_id = customers.customer_id) >= 3;`,
          `SELECT c.customer_id, c.full_name, c.city FROM customers c WHERE 3 <= (SELECT COUNT(l.loan_id) FROM loans l WHERE l.customer_id = c.customer_id);`
        ],
        pattern: { sql: `SELECT a.col_a\nFROM table_a a\nWHERE (\n  SELECT COUNT(*)\n  FROM table_b b\n  WHERE b.id = a.id\n) >= 2;`, note: 'Run an inner query again for each row' },
        win: 'Thanks. From now on they each get one caller, not three.',
      },
      {
        id: '4.4',
        title: 'EXISTS: is there at least one?',
        from: 'Ayu, Recovery team lead',
        teach: `<p>[[EXISTS]] asks one thing: does the inner query find a row, yes or no. What you select doesn't matter, so people write <code>SELECT 1</code>. It needs the same link to the outer row as in 4.3.</p>`,
        ex: [
          [`SELECT k.collector_name`, `Show each person's name`],
          [`FROM collectors k`, `from the collectors table,`],
          [`WHERE k.team = 'Agency'`, `for the Agency team,`],
          [`  AND EXISTS (`, `keeping a person only if this finds at least one row:`],
          [`    SELECT 1`, `the value here does not matter,`],
          [`    FROM loan_assignments g`, `looking in the assignments table`],
          [`    WHERE g.collector_id = k.collector_id`, `for a loan held by the person we are checking now`],
          [`      AND g.unassigned_date IS NULL`, `that is still active,`],
          [`  );`, `which ends the test.`]
        ],
        task: `I need everybody with a [[write-off]]. <code>customer_id</code>, <code>full_name</code> and <code>phone</code>, for customers with at least one loan where <code>status</code> is <code>'Written Off'</code>. Use <code>EXISTS</code>.`,
        starter: `SELECT c.customer_id, c.full_name, c.phone
FROM customers c
WHERE EXISTS (
  SELECT 1
  FROM ____ l
  WHERE l.customer_id = ____
    AND l.status = 'Written Off'
);`,
        fill: ['loans', 'c.customer_id'],
        solution: `SELECT c.customer_id, c.full_name, c.phone
FROM customers c
WHERE EXISTS (
  SELECT 1
  FROM loans l
  WHERE l.customer_id = c.customer_id
    AND l.status = 'Written Off'
);`,
        hints: ['For each customer, look for one written-off loan.', `First blank: the table with the loans. Second blank: the customer's ID from outside, with the <code>c</code> in front.`, '<code>loans</code> and <code>c.customer_id</code>'],
        requires: [{ re: /\bEXISTS\b/i, msg: 'The customers are right. Now write it with <code>WHERE EXISTS (SELECT 1 FROM loans l WHERE ...)</code>.' }],
        traps: [
          { re: /\bNOT\s+EXISTS\b/i, msg: '<code>NOT EXISTS</code> gives you the customers with no write-off. Take the <code>NOT</code> out.' },
          { re: /\bl\.customer_id\s*=\s*l\.customer_id\b/i, msg: 'This compares a column with itself. The right side has to be <code>c.customer_id</code>.' },
          { re: /\bEXISTS\s*\((?![\s\S]*\b(c|customers)\.customer_id)/i, msg: 'Nothing links the brackets to the customer. Add <code>l.customer_id = c.customer_id</code>.' }
        ],
        wrong: [
          `SELECT c.customer_id, c.full_name, c.phone FROM customers c WHERE EXISTS (SELECT 1 FROM loans l WHERE l.status = 'Written Off');`,
          `SELECT c.customer_id, c.full_name, c.phone FROM customers c WHERE EXISTS (SELECT 1 FROM loans l WHERE l.customer_id = l.customer_id AND l.status = 'Written Off');`,
          `SELECT c.customer_id, c.full_name, c.phone FROM customers c WHERE NOT EXISTS (SELECT 1 FROM loans l WHERE l.customer_id = c.customer_id AND l.status = 'Written Off');`,
          `SELECT c.customer_id, c.full_name, c.phone FROM customers c WHERE c.customer_id IN (SELECT customer_id FROM loans WHERE status = 'Written Off');`
        ],
        altSolutions: [
          `SELECT customer_id, full_name, phone FROM customers WHERE EXISTS (SELECT * FROM loans WHERE loans.customer_id = customers.customer_id AND loans.status = 'Written Off');`,
          `SELECT c.customer_id, c.full_name, c.phone FROM customers c WHERE EXISTS (SELECT l.loan_id FROM loans l WHERE l.status = 'Written Off' AND c.customer_id = l.customer_id);`
        ],
        pattern: { sql: `SELECT a.col_a\nFROM table_a a\nWHERE EXISTS (\n  SELECT 1\n  FROM table_b b\n  WHERE b.id = a.id\n);`, note: 'Keep rows that have at least one match' },
        win: `23 people, and some don't even have a phone number. My favourites.`
      },
      {
        id: '4.5',
        title: 'NOT EXISTS: find what is missing',
        from: 'Dimas, Portfolio Analyst',
        teach: '<p><code>NOT EXISTS</code> keeps a row when the inner query finds nothing. The [[anti-join]] from 3.8 gives the same answer. People use both.</p>',
        ex: [
          [`SELECT k.collector_name, k.team`, `Show each person's name and team`],
          [`FROM collectors k`, `from the collectors table,`],
          [`WHERE NOT EXISTS (`, `keeping a person only if this finds no row:`],
          [`  SELECT 1`, `the value here does not matter,`],
          [`  FROM loan_assignments g`, `looking in the assignments table`],
          [`  WHERE g.collector_id = k.collector_id`, `for a loan held by the person we are checking now,`],
          [`);`, `which ends the test.`]
        ],
        task: `Who is in our system without a single loan? I want to know why they're there. <code>customer_id</code>, <code>full_name</code> and <code>city</code>. Use <code>NOT EXISTS</code>.`,
        starter: `SELECT c.customer_id, c.full_name, c.city
FROM customers c
WHERE NOT EXISTS (
  -- Look in loans for a row belonging to this customer.
);`,
        solution: `SELECT c.customer_id, c.full_name, c.city
FROM customers c
WHERE NOT EXISTS (
  SELECT 1
  FROM loans l
  WHERE l.customer_id = c.customer_id
);`,
        hints: ['What must not exist? A loan of this customer.', 'Select from <code>loans</code> and link its <code>customer_id</code> to the customer outside.', '<code>SELECT 1 FROM loans l WHERE l.customer_id = c.customer_id</code>'],
        requires: [{ re: /\bNOT\s+EXISTS\b/i, msg: 'The customers are right. Now write the test with <code>NOT EXISTS</code>.' }],
        traps: [
          { re: /^(?![\s\S]*\bNOT\b)[\s\S]*\bEXISTS\b/i, msg: '<code>EXISTS</code> gives you the customers who do have a loan. Write <code>NOT EXISTS</code>.' },
          { re: /\bNOT\s+EXISTS\s*\((?![\s\S]*\b(c|customers)\.customer_id)/i, msg: 'Nothing links the brackets to the customer, so you get no rows. Add <code>WHERE l.customer_id = c.customer_id</code>.' }
        ],
        wrong: [
          `SELECT c.customer_id, c.full_name, c.city FROM customers c WHERE NOT EXISTS (SELECT 1 FROM loans l);`,
          `SELECT c.customer_id, c.full_name, c.city FROM customers c WHERE EXISTS (SELECT 1 FROM loans l WHERE l.customer_id = c.customer_id);`,
          `SELECT c.customer_id, c.full_name, c.city FROM customers c LEFT JOIN loans l ON l.customer_id = c.customer_id WHERE l.loan_id IS NULL;`
        ],
        altSolutions: [
          `SELECT customer_id, full_name, city FROM customers WHERE NOT EXISTS (SELECT * FROM loans WHERE loans.customer_id = customers.customer_id);`
        ],
        pattern: { sql: `SELECT a.col_a\nFROM table_a a\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM table_b b\n  WHERE b.id = a.id\n);`, note: 'Keep rows that have no match' },
        win: `The same 15 as last time. So it wasn't your query.`
      },
      {
        id: '4.6',
        title: 'A subquery as a temporary table',
        from: 'Citra, Head of Collection',
        teach: '<p><code>AVG(COUNT(*))</code> is an error. Count first in an inner query, put it after <code>FROM</code>, give it a name, and take the average of that.</p>',
        other: 'SQL Server cuts the average of whole numbers to a whole number. Write <code>AVG(activity_count * 1.0)</code> there.',
        ex: [
          ['SELECT ROUND(AVG(loan_total), 0) AS avg_per_loan', 'Show the average of the per-loan totals, rounded to a whole number,'],
          ['FROM (', 'reading from a temporary table'],
          ['  SELECT loan_id, SUM(amount) AS loan_total', 'that holds each loan and its total paid'],
          ['  FROM payments', 'from the payments table,'],
          [`  WHERE channel = 'Collector'`, 'counting only money received through a collector,'],
          ['  GROUP BY loan_id', 'with one row per loan,'],
          [') per_loan;', 'and that temporary table is named per_loan.']
        ],
        task: 'How often do we contact a late customer? For loans with <code>dpd</code> above 0 and at least one activity: the average number of activities per loan, as <code>avg_activities</code>, 2 decimals.',
        starter: `SELECT ROUND(AVG(____), 2) AS avg_activities
FROM (
  SELECT a.loan_id, COUNT(*) AS activity_count
  FROM collection_activities a
  JOIN loans l
    ON l.loan_id = a.loan_id
  WHERE l.dpd > 0
  GROUP BY ____
) per_loan;`,
        fill: ['activity_count', 'a.loan_id'],
        solution: `SELECT ROUND(AVG(activity_count), 2) AS avg_activities
FROM (
  SELECT a.loan_id, COUNT(*) AS activity_count
  FROM collection_activities a
  JOIN loans l
    ON l.loan_id = a.loan_id
  WHERE l.dpd > 0
  GROUP BY a.loan_id
) per_loan;`,
        hints: ['The inner query makes one row per loan. The outer query takes the average.', 'First blank: the name the count has. Second blank: what makes one row per loan.', '<code>activity_count</code> and <code>a.loan_id</code>'],
        requires: [{ re: /\bFROM\s*\(\s*SELECT\b/i, msg: 'The number is right. Now write it with a subquery in <code>FROM</code>, one count per loan inside.' }],
        traps: [
          { re: /\bAVG\s*\(\s*COUNT\s*\(/i, msg: `<code>AVG(COUNT(*))</code> doesn't work here. Count in the inner query, take the average in the outer one.` },
          { re: /^(?![\s\S]*\bdpd\b)/i, msg: 'This has every loan in it. Add <code>WHERE l.dpd &gt; 0</code> inside the brackets.' },
          { re: /\bFROM\s*\(\s*SELECT\b(?![\s\S]*\bGROUP\s+BY\b)/i, msg: 'Without <code>GROUP BY</code>, the inner query puts all loans in one row. Group by the loan.' },
          { re: /\/\s*COUNT\s*\(\s*DISTINCT\b/i, msg: 'Whole numbers divided lose their decimals: 13, not 13.13. Use <code>AVG</code> over a subquery in <code>FROM</code>.' },
          { re: /\bLEFT\s+JOIN\b/i, msg: 'A LEFT JOIN adds loans with zero activities. Citra wants only loans with at least one.' }
        ],
        wrong: [
          `SELECT ROUND(AVG(activity_count), 2) AS avg_activities FROM (SELECT l.loan_id, COUNT(a.activity_id) AS activity_count FROM loans l LEFT JOIN collection_activities a ON a.loan_id = l.loan_id WHERE l.dpd > 0 GROUP BY l.loan_id) per_loan;`,
          `SELECT ROUND(AVG(activity_count), 2) AS avg_activities FROM (SELECT a.loan_id, COUNT(*) AS activity_count FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id GROUP BY a.loan_id) per_loan;`,
          `SELECT ROUND(AVG(activity_count), 2) AS avg_activities FROM (SELECT a.loan_id, COUNT(*) AS activity_count FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.dpd > 0) per_loan;`,
          `SELECT COUNT(*) / COUNT(DISTINCT a.loan_id) AS avg_activities FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.dpd > 0;`
        ],
        altSolutions: [
          `SELECT ROUND(AVG(activity_count), 2) AS avg_activities FROM (SELECT loan_id, COUNT(*) AS activity_count FROM collection_activities WHERE loan_id IN (SELECT loan_id FROM loans WHERE dpd > 0) GROUP BY loan_id);`,
          `SELECT ROUND(AVG(n), 2) AS avg_activities FROM (SELECT l.loan_id, COUNT(a.activity_id) AS n FROM loans l JOIN collection_activities a ON a.loan_id = l.loan_id WHERE l.dpd > 0 GROUP BY l.loan_id) per_loan;`
        ],
        pattern: { sql: `SELECT AVG(row_count)\nFROM (\n  SELECT id, COUNT(*) AS row_count\n  FROM table_name\n  GROUP BY id\n) per_id;`, note: 'Group once, then calculate on the groups' },
        win: `That leaves out 15 late loans nobody has contacted. I'll ask why.`
      },
      {
        id: '4.7',
        title: 'Name a step with WITH',
        from: 'Rudi, Credit Risk',
        teach: `<p><code>WITH</code> puts a step at the top and gives it a name. That's a [[CTE]]. The <code>SELECT</code> below reads from it like from a table, so you read the query from top to bottom.</p>`,
        ex: [
          ['WITH collector_load AS (', 'First make a step called collector_load'],
          ['  SELECT collector_id, COUNT(*) AS activity_count', 'that counts activities for each collector'],
          ['  FROM collection_activities', 'from the activity log,'],
          ['  GROUP BY collector_id', 'with one row per collector,'],
          [')', 'and then'],
          ['SELECT k.collector_name, cl.activity_count', 'show each name and count'],
          ['FROM collector_load cl', 'reading from that step,'],
          ['JOIN collectors k ON k.collector_id = cl.collector_id', 'matched to the collectors table for the names,'],
          ['WHERE cl.activity_count > 100', 'keeping people above 100 activities,'],
          ['ORDER BY cl.activity_count DESC;', 'busiest first.']
        ],
        task: 'Who owes us the most? Add up <code>outstanding</code> per customer over all their loans, written-off ones too. <code>customer_id</code>, <code>full_name</code>, <code>total_outstanding</code>, only above Rp 450,000,000, biggest first. Use <code>WITH</code>.',
        starter: `WITH customer_totals AS (
  SELECT customer_id, ____(outstanding) AS total_outstanding
  FROM loans
  GROUP BY ____
)
SELECT c.customer_id, c.full_name, t.total_outstanding
FROM ____ t
JOIN customers c
  ON c.customer_id = t.customer_id
WHERE t.total_outstanding > 450000000
ORDER BY t.total_outstanding DESC;`,
        fill: ['SUM', 'customer_id', 'customer_totals'],
        solution: `WITH customer_totals AS (
  SELECT customer_id, SUM(outstanding) AS total_outstanding
  FROM loans
  GROUP BY customer_id
)
SELECT c.customer_id, c.full_name, t.total_outstanding
FROM customer_totals t
JOIN customers c
  ON c.customer_id = t.customer_id
WHERE t.total_outstanding > 450000000
ORDER BY t.total_outstanding DESC;`,
        ordered: 'total_outstanding',
        hints: ['The step makes one row per customer. The <code>SELECT</code> below adds the name and the limit.', 'First the function that adds up, then the column to group by, then the name of your step.', '<code>SUM</code>, <code>customer_id</code> and <code>customer_totals</code>'],
        requires: [{ re: /\bWITH\b/i, msg: 'The result is right. Now move the totals into <code>WITH customer_totals AS ( ... )</code> and read from that.' },
          { re: /^(?![\s\S]*\bGROUP\s+BY\s+(\w+\.)?full_name\b(?!\s*,))/i, msg: 'Same rows today, but two customers can have the same name. Group by <code>customer_id</code>.' }
        ],
        traps: [
          { re: /\)\s*,\s*SELECT\b/i, msg: 'No comma before the last <code>SELECT</code>. Commas only go between steps.' },
          { re: /\bprincipal\b/i, msg: '<code>principal</code> is what they borrowed. Rudi wants what they still owe, <code>outstanding</code>.' },
          { re: /^(?![\s\S]*450000000)(?![\s\S]*450[,.]000)/i, msg: 'Rudi only wants customers above Rp 450,000,000. Filter on the total.' },
          { re: /450[,.]000/, msg: 'Write the number without commas or dots: <code>450000000</code>.' },
          { re: /\bstatus\b/i, msg: 'Written-off loans count here, the customer still owes that money. Take the <code>status</code> filter out.' }
        ],
        wrong: [
          `WITH customer_totals AS (SELECT customer_id, SUM(outstanding) AS total_outstanding FROM loans WHERE status <> 'Written Off' GROUP BY customer_id) SELECT c.customer_id, c.full_name, t.total_outstanding FROM customer_totals t JOIN customers c ON c.customer_id = t.customer_id WHERE t.total_outstanding > 450000000 ORDER BY t.total_outstanding DESC;`,
          `WITH customer_totals AS (SELECT c.customer_id, c.full_name, SUM(l.outstanding) AS total_outstanding FROM loans l JOIN customers c ON c.customer_id = l.customer_id GROUP BY c.full_name) SELECT customer_id, full_name, total_outstanding FROM customer_totals WHERE total_outstanding > 450000000 ORDER BY total_outstanding DESC;`,
          `WITH customer_totals AS (SELECT customer_id, SUM(principal) AS total_outstanding FROM loans GROUP BY customer_id) SELECT c.customer_id, c.full_name, t.total_outstanding FROM customer_totals t JOIN customers c ON c.customer_id = t.customer_id WHERE t.total_outstanding > 450000000 ORDER BY t.total_outstanding DESC;`,
          `SELECT c.customer_id, c.full_name, SUM(l.outstanding) AS total_outstanding FROM loans l JOIN customers c ON c.customer_id = l.customer_id GROUP BY c.customer_id, c.full_name HAVING SUM(l.outstanding) > 450000000 ORDER BY total_outstanding DESC;`,
          `WITH customer_totals AS (SELECT customer_id, SUM(outstanding) AS total_outstanding FROM loans GROUP BY customer_id) SELECT c.customer_id, c.full_name, t.total_outstanding FROM customer_totals t JOIN customers c ON c.customer_id = t.customer_id ORDER BY t.total_outstanding DESC;`
        ],
        altSolutions: [
          `WITH customer_totals AS (SELECT customer_id, SUM(outstanding) AS total_outstanding FROM loans GROUP BY customer_id HAVING SUM(outstanding) > 450000000) SELECT c.customer_id, c.full_name, t.total_outstanding FROM customer_totals t JOIN customers c ON c.customer_id = t.customer_id ORDER BY t.total_outstanding DESC;`,
          `WITH big AS (SELECT customer_id, SUM(outstanding) AS total_outstanding FROM loans GROUP BY customer_id) SELECT customers.customer_id, customers.full_name, big.total_outstanding FROM customers JOIN big ON big.customer_id = customers.customer_id WHERE big.total_outstanding > 450000000 ORDER BY 3 DESC;`
        ],
        pattern: { sql: `WITH step_name AS (\n  SELECT id, SUM(col_a) AS total\n  FROM table_name\n  GROUP BY id\n)\nSELECT id, total\nFROM step_name\nWHERE total > 100;`, note: 'Name a step, then read from it' },
        win: 'Wulan Sutanto, 663 million. That file I want to see.'
      },
      {
        id: '4.8',
        title: 'Chain two steps together',
        from: 'Citra, Head of Collection',
        teach: '<p>Write <code>WITH</code> once, then the steps with a comma between them. Each step can read the ones above it.</p><p>[[NPL]] is Kol 3, 4 or 5. On-book means not written off.</p>',
        ex: [
          ['WITH serious_loans AS (', 'Make a first step called serious_loans'],
          ['  SELECT product, outstanding', `that keeps each loan's product and balance`],
          ['  FROM loans', 'from the loans table,'],
          ['  WHERE dpd > 90', 'for loans over 90 days past due'],
          [`    AND status <> 'Written Off'`, 'that are [[on-book]],'],
          ['),', 'and after a comma,'],
          ['product_totals AS (', 'make a second step called product_totals'],
          ['  SELECT product, SUM(outstanding) AS total_outstanding', 'that adds up those balances'],
          ['  FROM serious_loans', 'reading from the first step,'],
          ['  GROUP BY product', 'with one row per product,'],
          [')', 'and finally'],
          ['SELECT product, total_outstanding', 'show the product and its balance'],
          ['FROM product_totals;', 'from the second step.']
        ],
        task: 'Per branch, the on-book balance and the NPL part of it. <code>branch_name</code>, <code>total_outstanding</code> and <code>npl_balance</code>, the balance of loans with <code>collectibility</code> 3 or higher. The first step is written. Add the second, <code>branch_totals</code>, with one row per <code>branch_id</code>.',
        starter: `WITH on_book_loans AS (
  SELECT branch_id, collectibility, outstanding
  FROM loans
  WHERE status <> 'Written Off'
),
branch_totals AS (
  -- SELECT branch_id, SUM(...) AS total_outstanding,
  --   SUM(CASE WHEN ... THEN ... ELSE 0 END) AS npl_balance
  -- FROM on_book_loans GROUP BY branch_id
)
SELECT b.branch_name, t.total_outstanding, t.npl_balance
FROM branch_totals t
JOIN branches b
  ON b.branch_id = t.branch_id;`,
        solution: `WITH on_book_loans AS (
  SELECT branch_id, collectibility, outstanding
  FROM loans
  WHERE status <> 'Written Off'
),
branch_totals AS (
  SELECT branch_id,
    SUM(outstanding) AS total_outstanding,
    SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance
  FROM on_book_loans
  GROUP BY branch_id
)
SELECT b.branch_name, t.total_outstanding, t.npl_balance
FROM branch_totals t
JOIN branches b
  ON b.branch_id = t.branch_id;`,
        hints: ['<code>branch_totals</code> is a normal <code>GROUP BY</code> query. It reads from <code>on_book_loans</code>.', 'The total is <code>SUM(outstanding)</code>. The NPL part is a <code>SUM</code> with a <code>CASE</code> inside.', '<code>SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility &gt;= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM on_book_loans GROUP BY branch_id</code>'],
        requires: [{ re: /\bWITH\b[\s\S]*\)\s*,\s*\w+\s+AS\s*\(/i, msg: 'The numbers are right. Now keep two steps: <code>on_book_loans</code>, and <code>branch_totals</code> that reads from it.' }],
        traps: [
          { re: /branch_totals\s+AS\s*\([\s\S]*?\bWHERE\b[\s\S]*?collectibility/i, msg: '<code>WHERE</code> cuts both totals. Use <code>CASE</code>: <code>SUM(CASE WHEN collectibility &gt;= 3 THEN outstanding ELSE 0 END)</code>.' },
          { re: /branch_totals\s+AS\s*\([\s\S]*?\bFROM\s+loans\b/i, msg: 'This reads <code>loans</code> again, and the written-off loans are back. Read from <code>on_book_loans</code>.' },
          { re: /\)\s*,\s*SELECT\b/i, msg: 'No comma before the last <code>SELECT</code>. Commas only go between steps.' },
          { re: /\)\s*,?\s*WITH\b/i, msg: '<code>WITH</code> comes once, at the start. The next steps begin with their name.' },
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: `Written-off loans are still in this total. Keep <code>WHERE status &lt;&gt; 'Written Off'</code> in the first step.` },
          { re: /collectibility\s*>\s*3\b/i, msg: 'Kol 3 is NPL too, so use <code>&gt;= 3</code>.' },
          { re: /THEN\s+1\b/i, msg: '<code>THEN 1</code> counts loans. Citra wants the balance: <code>THEN outstanding</code>.' }
        ],
        wrong: [
          `WITH branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`,
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans), branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM on_book_loans GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`,
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans WHERE status <> 'Written Off'), branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility > 3 THEN outstanding ELSE 0 END) AS npl_balance FROM on_book_loans GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`,
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans WHERE status <> 'Written Off'), branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN 1 ELSE 0 END) AS npl_balance FROM on_book_loans GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`,
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans WHERE status <> 'Written Off'), branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(outstanding) AS npl_balance FROM on_book_loans WHERE collectibility >= 3 GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`,
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans WHERE status <> 'Written Off'), branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`
        ],
        altSolutions: [
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans WHERE status <> 'Written Off'), branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(outstanding) FILTER (WHERE collectibility IN (3, 4, 5)) AS npl_balance FROM on_book_loans GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`,
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans WHERE status <> 'Written Off'), branch_totals AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(iif(collectibility >= 3, outstanding, 0)) AS npl_balance FROM on_book_loans GROUP BY branch_id) SELECT b.branch_name, t.total_outstanding, t.npl_balance FROM branches b JOIN branch_totals t ON t.branch_id = b.branch_id ORDER BY b.branch_name;`
        ],
        pattern: { sql: `WITH step_one AS (\n  SELECT id, col_a\n  FROM table_name\n  WHERE col_b = 'value'\n),\nstep_two AS (\n  SELECT id, SUM(col_a) AS total\n  FROM step_one\n  GROUP BY id\n)\nSELECT id, total\nFROM step_two;`, note: 'One step feeds the next. Comma between steps.' },
        win: 'Fine. Now do it as a percentage.'
      },
      {
        id: '4.9',
        title: 'Work out the ratio in the last step',
        from: 'Citra, Head of Collection',
        teach: '<p>Divide in the last <code>SELECT</code>, when both totals are there. Start with <code>100.0</code>, or SQLite works in whole numbers and drops the decimals.</p>',
        ex: [
          [`WITH type_totals AS (`, `Make a step called type_totals`],
          [`  SELECT activity_type, COUNT(*) AS activities,`, `that counts activities for each type`],
          [`    SUM(CASE WHEN result = 'PTP' THEN 1 ELSE 0 END) AS ptps`, `and the ones that ended in a [[PTP]]`],
          [`  FROM collection_activities`, `from the activity log,`],
          [`  GROUP BY activity_type`, `with one row per type,`],
          [`)`, `and then`],
          [`SELECT activity_type,`, `show each type`],
          [`  ROUND(100.0 * ptps / activities, 2) AS ptp_share_pct`, `with its PTP share as a percent, to 2 decimals,`],
          [`FROM type_totals;`, `reading from that step.`]
        ],
        task: 'So, the percentage. <code>npl_balance</code> out of <code>total_outstanding</code> for each branch, as <code>npl_ratio_pct</code>, 2 decimals. With <code>branch_name</code>, highest first. Still no written-off loans.',
        starter: `WITH on_book_loans AS (
  SELECT branch_id, collectibility, outstanding
  FROM loans
  WHERE status <> 'Written Off'
),
branch_totals AS (
  SELECT branch_id,
    SUM(outstanding) AS total_outstanding,
    SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance
  FROM on_book_loans
  GROUP BY branch_id
)
SELECT b.branch_name,
  -- Your ratio here, named npl_ratio_pct
FROM branch_totals t
JOIN branches b
  ON b.branch_id = t.branch_id
-- Sort here, highest first
;`,
        solution: `WITH on_book_loans AS (
  SELECT branch_id, collectibility, outstanding
  FROM loans
  WHERE status <> 'Written Off'
),
branch_totals AS (
  SELECT branch_id,
    SUM(outstanding) AS total_outstanding,
    SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance
  FROM on_book_loans
  GROUP BY branch_id
)
SELECT b.branch_name,
  ROUND(100.0 * t.npl_balance / t.total_outstanding, 2) AS npl_ratio_pct
FROM branch_totals t
JOIN branches b
  ON b.branch_id = t.branch_id
ORDER BY npl_ratio_pct DESC;`,
        ordered: 'npl_ratio_pct',
        hints: ['Both steps are done. Only the last <code>SELECT</code> is yours.', '<code>100.0 *</code> the NPL balance, divided by the total, inside <code>ROUND(..., 2)</code>.', '<code>ROUND(100.0 * t.npl_balance / t.total_outstanding, 2) AS npl_ratio_pct</code>, then <code>ORDER BY npl_ratio_pct DESC</code>'],
        traps: [
          { re: /\/\s*(\w+\.)?total_outstanding\s*\)\s*\*\s*100|100(\.0)?\s*\*\s*\(\s*(\w+\.)?npl_balance\s*\//i, msg: 'The brackets divide first, and two whole numbers give 0. Take them out: <code>100.0 * t.npl_balance / t.total_outstanding</code>.' },
          { re: /\*\s*100\s*\//, msg: 'All numbers here are whole, so the decimals are gone. Write <code>100.0</code>, not <code>100</code>.' },
          { re: /\b100\s*\*/, msg: 'With <code>100 *</code> everything stays whole, and 11.43 becomes 11. Write <code>100.0 *</code>.' },
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: `Written-off loans are still in there. Add <code>WHERE status &lt;&gt; 'Written Off'</code> to the first step.` },
          { re: /\/\s*(\w+\.)?total_outstanding\s*\*\s*100\b/i, msg: 'This divides first, and two whole numbers give 0. Put <code>100.0 *</code> in front.' },
          { re: /\bTHEN\s+1\b/i, msg: '<code>THEN 1</code> counts loans. The ratio is about money: <code>THEN outstanding</code>.' },
          { re: /collectibility\s*>\s*3\b/i, msg: 'Kol 3 is NPL too, so use <code>&gt;= 3</code>.' }
        ],
        wrong: [
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND(100 * t.npl_balance / t.total_outstanding, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct DESC;`,
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND(t.npl_balance / t.total_outstanding * 100, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct DESC;`,
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans GROUP BY branch_id) SELECT b.branch_name, ROUND(100.0 * t.npl_balance / t.total_outstanding, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct DESC;`,
          `WITH t AS (SELECT branch_id, COUNT(*) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN 1 ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND(100.0 * t.npl_balance / t.total_outstanding, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct DESC;`,
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND(100.0 * t.npl_balance / t.total_outstanding, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct;`,
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND(t.npl_balance * 100 / t.total_outstanding, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct DESC;`,
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND((t.npl_balance / t.total_outstanding) * 100, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct DESC;`,
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND(100.0 * (t.npl_balance / t.total_outstanding), 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY npl_ratio_pct DESC;`
        ],
        altSolutions: [
          `SELECT b.branch_name, ROUND(100.0 * SUM(CASE WHEN l.collectibility >= 3 THEN l.outstanding ELSE 0 END) / SUM(l.outstanding), 2) AS npl_ratio_pct FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name ORDER BY npl_ratio_pct DESC;`,
          `WITH t AS (SELECT branch_id, SUM(outstanding) AS total_outstanding, SUM(CASE WHEN collectibility IN (3, 4, 5) THEN outstanding ELSE 0 END) AS npl_balance FROM loans WHERE status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, ROUND(t.npl_balance * 100.0 / t.total_outstanding, 2) AS npl_ratio_pct FROM t JOIN branches b ON b.branch_id = t.branch_id ORDER BY 2 DESC;`,
          `WITH on_book_loans AS (SELECT branch_id, collectibility, outstanding FROM loans WHERE status <> 'Written Off'), npl AS (SELECT branch_id, SUM(outstanding) AS npl_balance FROM on_book_loans WHERE collectibility >= 3 GROUP BY branch_id), total AS (SELECT branch_id, SUM(outstanding) AS total_outstanding FROM on_book_loans GROUP BY branch_id) SELECT b.branch_name, ROUND(100.0 * n.npl_balance / a.total_outstanding, 2) AS npl_ratio_pct FROM total a JOIN npl n ON n.branch_id = a.branch_id JOIN branches b ON b.branch_id = a.branch_id ORDER BY npl_ratio_pct DESC;`
        ],
        pattern: { sql: `SELECT id,\n  ROUND(100.0 * part / whole, 2) AS share_pct\nFROM step_name\nORDER BY share_pct DESC;`, note: 'A percent that keeps its decimals' },
        win: `Bandung Dago, 11.43%. I'm calling them now.`
      },
      {
        id: '4.10',
        title: 'A subquery as an extra column',
        from: 'Budi, Field Collection lead',
        teach: '<p>A subquery in brackets can also be a column. It runs for each row and gives back one value, or NULL when it finds nothing.</p>',
        other: 'Oracle and PostgreSQL sort NULL last here. Write <code>ORDER BY last_activity_date NULLS FIRST</code> there.',
        ex: [
          ['SELECT l.loan_id, l.write_off_date,', 'Show each loan and its write-off date,'],
          ['  (', 'plus one extra column that holds'],
          ['    SELECT MAX(p.payment_date)', 'the latest payment date'],
          ['    FROM payments p', 'in the payments table'],
          ['    WHERE p.loan_id = l.loan_id', 'for this particular loan,'],
          ['  ) AS last_payment_date', 'named last_payment_date,'],
          ['FROM loans l', 'from the loans table,'],
          [`WHERE l.status = 'Written Off'`, 'for written-off loans only,'],
          ['LIMIT 5;', 'and stop after 5 rows, to keep this preview short.']
        ],
        task: `When did we last try? For loans with <code>dpd</code> above 90 that aren't Written Off: <code>loan_id</code>, <code>product</code>, <code>dpd</code> and <code>last_activity_date</code>. If we never did, NULL, and those come first. Then longest ago first.`,
        starter: `SELECT l.loan_id, l.product, l.dpd,
  (
    SELECT ____(a.activity_date)
    FROM collection_activities a
    WHERE a.loan_id = ____
  ) AS last_activity_date
FROM loans l
WHERE l.dpd > 90
  AND l.status <> 'Written Off'
ORDER BY last_activity_date;`,
        fill: ['MAX', 'l.loan_id'],
        solution: `SELECT l.loan_id, l.product, l.dpd,
  (
    SELECT MAX(a.activity_date)
    FROM collection_activities a
    WHERE a.loan_id = l.loan_id
  ) AS last_activity_date
FROM loans l
WHERE l.dpd > 90
  AND l.status <> 'Written Off'
ORDER BY last_activity_date;`,
        ordered: 'last_activity_date',
        hints: ['Dates like <code>2026-10-31</code> compare correctly as text, so the last date is the largest.', 'First blank: the function for the largest value. Second blank: the ID of the loan outside.', '<code>MAX</code> and <code>l.loan_id</code>'],
        requires: [{ re: /^(?![\s\S]*\bdpd\s*>=\s*90\b)/i, msg: 'Same rows today, but Budi said above 90, so 90 itself is out. Use <code>dpd &gt; 90</code>.' }],
        traps: [
          { re: /\(\s*SELECT\s+MAX\s*\(\s*(\w+\.)?activity_date\s*\)\s*FROM\s+collection_activities(\s+\w+)?\s*\)/i, msg: 'Nothing links the brackets to the loan, so every row has the same date. Add <code>WHERE a.loan_id = l.loan_id</code>.' },
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: `No written-off loans. Keep <code>l.status &lt;&gt; 'Written Off'</code> in the outer <code>WHERE</code>.` },
          { re: /\ba\.loan_id\s*=\s*(a\.)?loan_id\b/i, msg: `Inside the brackets, <code>loan_id</code> alone means the inner table, so it's compared with itself. Write <code>l.loan_id</code>.` },
          { re: /\bMIN\s*\(\s*(a\.)?activity_date/i, msg: '<code>MIN</code> gives the first date. For the last one, use <code>MAX</code>.' },
          { re: /^(?![\s\S]*\bLEFT\s+JOIN\b)[\s\S]*\bJOIN\s+collection_activities\b/i, msg: 'A plain JOIN drops the loans nobody contacted, and Budi wants those most. The subquery keeps them.' }
        ],
        wrong: [
          `SELECT l.loan_id, l.product, l.dpd, (SELECT MAX(a.activity_date) FROM collection_activities a) AS last_activity_date FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' ORDER BY last_activity_date;`,
          `SELECT l.loan_id, l.product, l.dpd, (SELECT MIN(a.activity_date) FROM collection_activities a WHERE a.loan_id = l.loan_id) AS last_activity_date FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' ORDER BY last_activity_date;`,
          `SELECT l.loan_id, l.product, l.dpd, MAX(a.activity_date) AS last_activity_date FROM loans l JOIN collection_activities a ON a.loan_id = l.loan_id WHERE l.dpd > 90 AND l.status <> 'Written Off' GROUP BY l.loan_id, l.product, l.dpd ORDER BY last_activity_date;`,
          `SELECT l.loan_id, l.product, l.dpd, (SELECT MAX(a.activity_date) FROM collection_activities a WHERE a.loan_id = l.loan_id) AS last_activity_date FROM loans l WHERE l.dpd > 90 ORDER BY last_activity_date;`,
          `SELECT l.loan_id, l.product, l.dpd, (SELECT MAX(a.activity_date) FROM collection_activities a WHERE a.loan_id = l.loan_id) AS last_activity_date FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off';`,
          `SELECT l.loan_id, l.product, l.dpd, (SELECT MAX(a.activity_date) FROM collection_activities a WHERE a.loan_id = loan_id) AS last_activity_date FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' ORDER BY last_activity_date;`,
          `SELECT l.loan_id, l.product, l.dpd, (SELECT MAX(a.activity_date) FROM collection_activities a WHERE a.loan_id = l.loan_id) AS last_activity_date FROM loans l WHERE l.dpd >= 90 AND l.status <> 'Written Off' ORDER BY last_activity_date;`
        ],
        altSolutions: [
          `SELECT l.loan_id, l.product, l.dpd, MAX(a.activity_date) AS last_activity_date FROM loans l LEFT JOIN collection_activities a ON a.loan_id = l.loan_id WHERE l.dpd > 90 AND l.status <> 'Written Off' GROUP BY l.loan_id, l.product, l.dpd ORDER BY last_activity_date;`,
          `SELECT l.loan_id, l.product, l.dpd, (SELECT a.activity_date FROM collection_activities a WHERE a.loan_id = l.loan_id ORDER BY a.activity_date DESC LIMIT 1) AS last_activity_date FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' ORDER BY 4;`
        ],
        pattern: { sql: `SELECT a.id,\n  (\n    SELECT MAX(b.date_col)\n    FROM table_b b\n    WHERE b.id = a.id\n  ) AS latest_date\nFROM table_a a;`, note: 'Look up one value for each row' },
        win: '251 and 272, never. Not even an SMS.'
      },
      {
        id: '4.11',
        title: 'Compare a row with its own group',
        from: 'Budi, Field Collection lead',
        teach: '<p>Rp 30 million is a lot for a credit card and little for a house. So compare each loan with its own product.</p><p><code>loans</code> is in there twice, as <code>l</code> and <code>l2</code>. Use both names in the link.</p>',
        ex: [
          ['SELECT k.collector_name, k.team, k.hired_date', `Show each person's name, team and start date`],
          ['FROM collectors k', 'from the collectors table,'],
          ['WHERE k.hired_date = (', 'keeping a person only if their start date equals'],
          ['  SELECT MIN(k2.hired_date)', 'the earliest start date'],
          ['  FROM collectors k2', 'in a second copy of the same table'],
          ['  WHERE k2.team = k.team', `among people on that person's own team,`],
          [');', 'which gives the longest-serving person per team.']
        ],
        task: 'Which bad loans are big for their product? <code>dpd</code> above 90, not Written Off, <code>outstanding</code> above the average of every loan of that product, whatever its status or DPD. <code>loan_id</code>, <code>product</code>, <code>outstanding</code>, <code>dpd</code>.',
        starter: `SELECT l.loan_id, l.product, l.outstanding, l.dpd
FROM loans l
WHERE l.dpd > 90
  AND l.status <> 'Written Off'
  AND l.outstanding > (
    -- The average for this loan's own product goes here.
  );`,
        solution: `SELECT l.loan_id, l.product, l.outstanding, l.dpd
FROM loans l
WHERE l.dpd > 90
  AND l.status <> 'Written Off'
  AND l.outstanding > (
    SELECT AVG(l2.outstanding)
    FROM loans l2
    WHERE l2.product = l.product
  );`,
        hints: ['The inner query reads <code>loans</code> again, as <code>l2</code>, and keeps only the product of the outer loan.', 'The link is <code>l2.product = l.product</code>.', '<code>SELECT AVG(l2.outstanding) FROM loans l2 WHERE l2.product = l.product</code>'],
        requires: [
          { re: /^(?![\s\S]*\(\s*SELECT\b(?:[^()]|\([^()]*\))*?\b(status|dpd)\b)/i, msg: 'Same rows today, but the average is over every loan of the product. Keep DPD and status outside the brackets.' },
          { re: /^(?![\s\S]*\bdpd\s*>=\s*90\b)/i, msg: 'Same rows today, but Budi said above 90, so 90 itself is out. Use <code>dpd &gt; 90</code>.' }
        ],
        traps: [
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: `No written-off loans. Keep <code>l.status &lt;&gt; 'Written Off'</code> in the outer <code>WHERE</code>.` },
          { re: /\bAVG\s*\(\s*(\w+\.)?outstanding\s*\)\s*FROM\s+loans(\s+\w+)?\s*\)/i, msg: 'This is the average of all loans. Link the inner product to the outer one.' },
          { re: /\b(?!l\.product)(\w+)\.product\s*=\s*(\1\.)?product\b|WHERE\s+product\s*=\s*product\b/i, msg: 'This compares a column with itself. The right side has to be <code>l.product</code>.' },
          { re: /\(\s*SELECT\b(?:[^()]|\([^()]*\))*?\b(status|dpd)\b/i, msg: 'The DPD and status filters belong in the outer query only.' }
        ],
        wrong: [
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > (SELECT AVG(l2.outstanding) FROM loans l2);`,
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > (SELECT AVG(l2.outstanding) FROM loans l2 WHERE l2.product = l2.product);`,
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > (SELECT AVG(l2.outstanding) FROM loans l2 WHERE l2.product = l.product AND l2.dpd > 90);`,
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd > 90 AND l.outstanding > (SELECT AVG(l2.outstanding) FROM loans l2 WHERE l2.product = l.product);`,
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > (SELECT AVG(l2.outstanding) FROM loans l2 WHERE l2.product = l.product AND l2.status <> 'Written Off');`,
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd >= 90 AND l.status <> 'Written Off' AND l.outstanding > (SELECT AVG(l2.outstanding) FROM loans l2 WHERE l2.product = l.product);`,
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > (SELECT AVG(l2.outstanding) FROM loans l2 WHERE l2.product = product);`
        ],
        altSolutions: [
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > (SELECT AVG(outstanding) FROM loans WHERE product = l.product);`,
          `WITH product_avg AS (SELECT product, AVG(outstanding) AS avg_outstanding FROM loans GROUP BY product) SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l JOIN product_avg x ON x.product = l.product WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > x.avg_outstanding;`,
          `SELECT l.loan_id, l.product, l.outstanding, l.dpd FROM loans l JOIN (SELECT product, AVG(outstanding) AS avg_outstanding FROM loans GROUP BY product) x ON x.product = l.product WHERE l.dpd > 90 AND l.status <> 'Written Off' AND l.outstanding > x.avg_outstanding;`
        ],
        pattern: { sql: `SELECT a.id, a.col_a\nFROM table_name a\nWHERE a.col_a > (\n  SELECT AVG(a2.col_a)\n  FROM table_name a2\n  WHERE a2.group_col = a.group_col\n);`, note: 'Compare each row with its own group' },
        win: 'So 8 million is a lot for a credit card.'
      },
      {
        id: '4.12',
        type: 'quiz',
        title: 'Read a long query top-down',
        teach: `<p>Don't read a long query line by line.</p><ul><li>The names of the steps first.</li><li>Then the last <code>SELECT</code>, to see what comes out.</li><li>Then each step, to see what one row is there.</li></ul>`,
        question: 'Somebody left this report without a single note. What does it show?',
        code: `WITH overdue AS (
  SELECT loan_id, branch_id, outstanding
  FROM loans
  WHERE dpd > 0
    AND status <> 'Written Off'
),
last_contact AS (
  SELECT loan_id, MAX(activity_date) AS last_date
  FROM collection_activities
  GROUP BY loan_id
),
no_recent_contact AS (
  SELECT o.loan_id, o.branch_id, o.outstanding
  FROM overdue o
  LEFT JOIN last_contact t ON t.loan_id = o.loan_id
  WHERE t.last_date IS NULL
    OR t.last_date < '2026-10-01'
)
SELECT b.branch_name,
  COUNT(*) AS loans_no_contact,
  SUM(s.outstanding) AS balance_no_contact
FROM no_recent_contact s
JOIN branches b ON b.branch_id = s.branch_id
GROUP BY b.branch_name
ORDER BY balance_no_contact DESC;`,
        showCodeResult: true,
        choices: [
          { t: 'Per branch: how many late on-book loans had no activity since 1 October 2026, and what is their balance?', correct: true, why: '<code>overdue</code> has the late loans, <code>last_contact</code> the last activity of each, <code>no_recent_contact</code> the ones without any since 1 October. Then it adds up per branch.' },
          { t: 'Per branch: how many activities were logged before 1 October 2026, and what is the balance of those loans?', why: 'Activities are only there for the last date. <code>COUNT(*)</code> counts <code>no_recent_contact</code>, and one row there is one loan.' },
          { t: 'Per branch: how many late on-book loans made no payment since 1 October 2026, and what is their balance?', why: `<code>last_contact</code> reads <code>collection_activities</code>, so it's about contact. Payments are in another table.` },
          { t: 'Per branch: how many late on-book loans were contacted in October 2026, and what is their balance?', why: 'The other way round. It keeps loans with no date, or a date before 1 October.' }
        ],
        win: 'Late loans with no contact since 1 October, and the money in them.'
      },
      {
        id: '4.13',
        type: 'fix',
        title: 'Turn a nested query into steps',
        from: 'Reza, senior analyst',
        teach: '<p>Start with the innermost <code>SELECT</code> and make it the first CTE. Then take the one around it, until no <code>SELECT</code> is left inside a <code>FROM</code>.</p><p>To look at one step, end with <code>SELECT * FROM step_name</code>.</p>',
        ex: [
          ['WITH per_loan AS (', 'Make a step called per_loan'],
          ['  SELECT loan_id, SUM(amount) AS loan_total', 'that holds each loan and its total paid'],
          ['  FROM payments', 'from the payments table,'],
          [`  WHERE channel = 'Collector'`, 'counting only money received through a collector,'],
          ['  GROUP BY loan_id', 'with one row per loan,'],
          [')', 'and then'],
          ['SELECT ROUND(AVG(loan_total), 0) AS avg_per_loan', 'show the average of those totals, rounded to a whole number,'],
          ['FROM per_loan;', 'reading from that step.']
        ],
        task: `I wrote this last year and can't read it anymore. Rewrite it with <code>WITH</code>, no <code>SELECT</code> inside a <code>FROM</code>. Same result: <code>branch_name</code>, <code>late_loan_count</code>, <code>late_balance</code>, biggest balance first.`,
        starter: `SELECT b.branch_name, x.late_loan_count, x.late_balance
FROM (
  SELECT y.branch_id, COUNT(*) AS late_loan_count, SUM(y.outstanding) AS late_balance
  FROM (
    SELECT branch_id, outstanding
    FROM loans
    WHERE dpd > 30
      AND status <> 'Written Off'
  ) y
  GROUP BY y.branch_id
) x
JOIN branches b
  ON b.branch_id = x.branch_id
ORDER BY x.late_balance DESC;`,
        solution: `WITH late_loans AS (
  SELECT branch_id, outstanding
  FROM loans
  WHERE dpd > 30
    AND status <> 'Written Off'
),
branch_totals AS (
  SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance
  FROM late_loans
  GROUP BY branch_id
)
SELECT b.branch_name, t.late_loan_count, t.late_balance
FROM branch_totals t
JOIN branches b
  ON b.branch_id = t.branch_id
ORDER BY t.late_balance DESC;`,
        ordered: 'late_balance',
        hints: ['The <code>SELECT</code> called <code>y</code> is the innermost one. It becomes the first step, with a better name.', '<code>x</code> becomes the second step and reads from the first. Then take <code>x.</code> and <code>y.</code> off the columns.', '<code>WITH late_loans AS (...), branch_totals AS (SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance FROM late_loans GROUP BY branch_id)</code>, then join <code>branches</code>.'],
        requires: [
          { re: /\bWITH\b/i, msg: 'The result is right, but the query is still nested. Move each inner <code>SELECT</code> to the top with <code>WITH</code>.' },
          { re: /^(?![\s\S]*(\bFROM|\bJOIN|,)\s*\(\s*SELECT\b)/i, msg: 'One <code>SELECT</code> is still inside a <code>FROM</code> or a <code>JOIN</code>. Make it a step of its own.' },
          { re: /\bWITH\s+(\w+)\s+AS\s*\([\s\S]*(?:\bFROM\s+|\bJOIN\s+|,\s*)\1\b/i, msg: 'The result is right, but nothing reads your first step. The next step or the last <code>SELECT</code> should.' }
        ],
        traps: [
          { re: /\b[xy]\.\w+/, msg: '<code>x</code> and <code>y</code> are names from the old version. Take them off the columns.' },
          { re: /\)\s*,\s*SELECT\b/i, msg: 'No comma before the last <code>SELECT</code>. Commas only go between steps.' },
          { re: /\)\s*,?\s*WITH\b/i, msg: '<code>WITH</code> comes once, at the start. The next steps begin with their name.' },
          { re: /\)\s+(?!SELECT\b)\w+\s+AS\s*\(/i, msg: `There's a comma missing between two steps, right after the closing bracket.` },
          { re: /\bdpd\s*>\s*(?!30\b)\d+/i, msg: 'The old query says <code>dpd &gt; 30</code>. Keep that, or the numbers change.' },
          { re: /^(?![\s\S]*\bstatus\b)/i, msg: 'The old query leaves out Written Off loans. Keep that filter, or the numbers change.' }
        ],
        wrong: [
          `WITH late_loans AS (SELECT branch_id, outstanding FROM loans WHERE dpd > 0 AND status <> 'Written Off'), branch_totals AS (SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance FROM late_loans GROUP BY branch_id) SELECT b.branch_name, t.late_loan_count, t.late_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id ORDER BY t.late_balance DESC;`,
          `WITH late_loans AS (SELECT branch_id, outstanding FROM loans WHERE dpd > 30), branch_totals AS (SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance FROM late_loans GROUP BY branch_id) SELECT b.branch_name, t.late_loan_count, t.late_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id ORDER BY t.late_balance DESC;`,
          `WITH branch_totals AS (SELECT y.branch_id, COUNT(*) AS late_loan_count, SUM(y.outstanding) AS late_balance FROM (SELECT branch_id, outstanding FROM loans WHERE dpd > 30 AND status <> 'Written Off') y GROUP BY y.branch_id) SELECT b.branch_name, t.late_loan_count, t.late_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id ORDER BY t.late_balance DESC;`,
          `WITH late_loans AS (SELECT branch_id, outstanding FROM loans WHERE dpd > 30 AND status <> 'Written Off'), branch_totals AS (SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance FROM late_loans GROUP BY branch_id) SELECT b.branch_name, t.late_loan_count, t.late_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id;`,
          `WITH late_loans AS (SELECT branch_id, outstanding FROM loans WHERE dpd > 30 AND status <> 'Written Off') SELECT b.branch_name, x.late_loan_count, x.late_balance FROM branches b JOIN (SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance FROM late_loans GROUP BY branch_id) x ON b.branch_id = x.branch_id ORDER BY x.late_balance DESC;`,
          `WITH unused AS (SELECT 1) SELECT b.branch_name, COUNT(*) AS late_loan_count, SUM(l.outstanding) AS late_balance FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.dpd > 30 AND l.status <> 'Written Off' GROUP BY b.branch_name ORDER BY late_balance DESC;`
        ],
        altSolutions: [
          `WITH branch_totals AS (SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance FROM loans WHERE dpd > 30 AND status <> 'Written Off' GROUP BY branch_id) SELECT b.branch_name, t.late_loan_count, t.late_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id ORDER BY t.late_balance DESC;`,
          `WITH late_loans AS (SELECT branch_id, outstanding FROM loans WHERE dpd > 30 AND status <> 'Written Off'), branch_totals AS (SELECT branch_id, COUNT(*) AS late_loan_count, SUM(outstanding) AS late_balance FROM late_loans GROUP BY branch_id), named AS (SELECT b.branch_name, t.late_loan_count, t.late_balance FROM branch_totals t JOIN branches b ON b.branch_id = t.branch_id) SELECT branch_name, late_loan_count, late_balance FROM named ORDER BY late_balance DESC;`
        ],
        pattern: { sql: `-- Nested: FROM (SELECT ... FROM (SELECT ...))\nWITH inner_step AS (\n  SELECT ...\n),\nouter_step AS (\n  SELECT ...\n  FROM inner_step\n)\nSELECT ...\nFROM outer_step;`, note: 'Turn nesting into named steps, innermost first' },
        win: 'Same numbers, and now I understand what I did.'
      },
      {
        id: '4.14',
        type: 'quiz',
        title: 'Grain: what is one row?',
        teach: `<p>The [[grain]] is what one row stands for. Look at it before you use <code>SUM</code>.</p><table class="plain"><tr><th>Table</th><th>One row is</th></tr><tr><td><code>loans</code></td><td>one loan</td></tr><tr><td><code>payments</code></td><td>one payment</td></tr><tr><td><code>loan_snapshots</code></td><td>one loan in one month</td></tr></table><p>Payments add up. Balances of different months don't, it's the same money again.</p>`,
        ex: [
          ['SELECT snapshot_month, loan_id, outstanding', 'Show the month, the loan and its balance'],
          ['FROM loan_snapshots', 'from the monthly snapshots,'],
          ['WHERE loan_id = 1', 'for loan 1 alone,'],
          ['ORDER BY snapshot_month', 'earliest month first,'],
          ['LIMIT 3;', 'and stop after 3 rows, to keep this preview short.']
        ],
        question: 'This gives Rp 357.8 billion as the total balance. The same <code>SUM</code> on <code>loans</code> gives Rp 34.7 billion. Why is it so much more?',
        code: `SELECT SUM(outstanding) AS total_outstanding
FROM loan_snapshots;`,
        showCodeResult: true,
        check: { sql: `SELECT SUM(outstanding) FROM loan_snapshots`, equals: 357808635000 },
        choices: [
          { t: 'One row is one loan in one month, so the same balance is in there up to ten times.', correct: true, why: `For the balance of today, keep one month: <code>WHERE snapshot_month = '2026-10'</code>.` },
          { t: 'The snapshots have loans that <code>loans</code> doesn\'t have.', why: 'Both tables have the same 502 loans. In the snapshots they come back every month.' },
          { t: 'NULL values push the total up.', why: `<code>SUM</code> skips NULL, so NULL can't make a total bigger.` },
          { t: 'It needs <code>SUM(DISTINCT outstanding)</code>.', why: '<code>DISTINCT</code> drops equal amounts. Two loans with the same balance would lose one, and a balance that changes would still count every month.' }
        ],
        win: 'Ten months of the same loans, added together.'
      },
      {
        id: '4.15',
        checkpoint: true,
        title: 'Customer exposure report',
        from: 'Rudi, Credit Risk',
        teach: `<p>Empty editor. First decide what one row of the answer is, which step makes it and which step filters it.</p><p>A customer's [[exposure]] is what they owe on all their loans together.</p>`,
        task: 'If one loan goes bad, I want to see the others too. Per customer, all loans, any status: <code>customer_id</code>, <code>full_name</code>, <code>loans_held</code>, <code>total_outstanding</code>, <code>worst_kol</code> (highest <code>collectibility</code>). Only two or more loans and <code>worst_kol</code> 2 or higher. Biggest total first.',
        solution: `WITH customer_exposure AS (
  SELECT customer_id,
    COUNT(*) AS loans_held,
    SUM(outstanding) AS total_outstanding,
    MAX(collectibility) AS worst_kol
  FROM loans
  GROUP BY customer_id
),
watch_list AS (
  SELECT customer_id, loans_held, total_outstanding, worst_kol
  FROM customer_exposure
  WHERE loans_held >= 2
    AND worst_kol >= 2
)
SELECT c.customer_id, c.full_name, w.loans_held, w.total_outstanding, w.worst_kol
FROM watch_list w
JOIN customers c
  ON c.customer_id = w.customer_id
ORDER BY w.total_outstanding DESC;`,
        ordered: 'total_outstanding',
        hints: ['One row is one customer. The first step groups <code>loans</code> by <code>customer_id</code>.', 'It needs <code>COUNT(*)</code>, <code>SUM(outstanding)</code> and <code>MAX(collectibility)</code>. The next step filters on those, and <code>customers</code> has the name.', '<code>WHERE loans_held &gt;= 2 AND worst_kol &gt;= 2</code>, join <code>customers</code> on <code>customer_id</code>, then <code>ORDER BY total_outstanding DESC</code>'],
        requires: [{ re: /^(?![\s\S]*\bGROUP\s+BY\s+(\w+\.)?full_name\b(?!\s*,))/i, msg: 'Same rows today, but two customers can have the same name. Group by <code>customer_id</code>.' }],
        traps: [
          { re: /\bWHERE\b(?:(?!\bGROUP\s+BY\b)[\s\S])*\bcollectibility\b(?:(?!\bWHERE\b)[\s\S])*\bGROUP\s+BY\b/i, msg: 'This throws out the Kol 1 loans before you count them. Group first, then filter on <code>worst_kol</code>.' },
          { re: /^(?![\s\S]*(worst_kol|collectibility\s*\)?)\s*(>|<>|!=|IN\b|BETWEEN\b))/i, msg: 'Keep only customers with a <code>worst_kol</code> of 2 or higher.' },
          { re: /\bMIN\s*\(\s*(\w+\.)?collectibility/i, msg: 'Kol 5 is the worst, so the worst loan has the highest number. Use <code>MAX</code>.' },
          { re: /\bstatus\b/i, msg: 'Rudi wants all loans, written-off ones too. Take the <code>status</code> filter out.' },
          { re: /\bloans_held\s*>\s*2\b|\bCOUNT\s*\(\s*\*\s*\)\s*>\s*2\b/i, msg: 'Two loans count too, so use <code>&gt;= 2</code>.' },
          { re: /\bworst_kol\s*>\s*2\b/i, msg: 'Kol 2 counts too, so use <code>&gt;= 2</code>.' },
          { re: /\bJOIN\s+(collection_activities|payments|loan_snapshots)\b/i, msg: 'That table has many rows per loan, so every balance is repeated. You only need <code>loans</code> and <code>customers</code>.' }
        ],
        wrong: [
          `WITH e AS (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MAX(collectibility) AS worst_kol FROM loans WHERE status <> 'Written Off' GROUP BY customer_id) SELECT c.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM e JOIN customers c ON c.customer_id = e.customer_id WHERE e.loans_held >= 2 AND e.worst_kol >= 2 ORDER BY e.total_outstanding DESC;`,
          `WITH e AS (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MAX(collectibility) AS worst_kol FROM loans GROUP BY customer_id) SELECT c.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM e JOIN customers c ON c.customer_id = e.customer_id WHERE e.loans_held >= 2 ORDER BY e.total_outstanding DESC;`,
          `WITH e AS (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MIN(collectibility) AS worst_kol FROM loans GROUP BY customer_id) SELECT c.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM e JOIN customers c ON c.customer_id = e.customer_id WHERE e.loans_held >= 2 AND e.worst_kol >= 2 ORDER BY e.total_outstanding DESC;`,
          `WITH e AS (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MAX(collectibility) AS worst_kol FROM loans GROUP BY customer_id) SELECT c.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM e JOIN customers c ON c.customer_id = e.customer_id WHERE e.loans_held > 2 AND e.worst_kol >= 2 ORDER BY e.total_outstanding DESC;`,
          `WITH e AS (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MAX(collectibility) AS worst_kol FROM loans GROUP BY customer_id) SELECT c.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM e JOIN customers c ON c.customer_id = e.customer_id WHERE e.loans_held >= 2 AND e.worst_kol >= 2;`,
          `SELECT c.customer_id, c.full_name, COUNT(*) AS loans_held, SUM(l.outstanding) AS total_outstanding, MAX(l.collectibility) AS worst_kol FROM loans l JOIN customers c ON c.customer_id = l.customer_id LEFT JOIN collection_activities a ON a.loan_id = l.loan_id GROUP BY c.customer_id, c.full_name HAVING COUNT(*) >= 2 AND MAX(l.collectibility) >= 2 ORDER BY total_outstanding DESC;`,
          `SELECT c.customer_id, c.full_name, COUNT(*) AS loans_held, SUM(l.outstanding) AS total_outstanding, MAX(l.collectibility) AS worst_kol FROM loans l JOIN customers c ON c.customer_id = l.customer_id WHERE l.collectibility >= 2 GROUP BY c.customer_id, c.full_name HAVING COUNT(*) >= 2 ORDER BY total_outstanding DESC;`,
          `SELECT c.customer_id, c.full_name, COUNT(*) AS loans_held, SUM(l.outstanding) AS total_outstanding, MAX(l.collectibility) AS worst_kol FROM loans l JOIN customers c ON c.customer_id = l.customer_id GROUP BY c.full_name HAVING COUNT(*) >= 2 AND MAX(l.collectibility) >= 2 ORDER BY total_outstanding DESC;`
        ],
        altSolutions: [
          `WITH e AS (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MAX(collectibility) AS worst_kol FROM loans GROUP BY customer_id) SELECT c.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM e JOIN customers c ON c.customer_id = e.customer_id WHERE e.loans_held >= 2 AND e.worst_kol >= 2 ORDER BY e.total_outstanding DESC;`,
          `SELECT c.customer_id, c.full_name, COUNT(*) AS loans_held, SUM(l.outstanding) AS total_outstanding, MAX(l.collectibility) AS worst_kol FROM loans l JOIN customers c ON c.customer_id = l.customer_id GROUP BY c.customer_id, c.full_name HAVING COUNT(*) >= 2 AND MAX(l.collectibility) >= 2 ORDER BY total_outstanding DESC;`,
          `WITH e AS (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MAX(collectibility) AS worst_kol FROM loans GROUP BY customer_id HAVING COUNT(*) > 1 AND MAX(collectibility) > 1) SELECT e.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM e JOIN customers c ON c.customer_id = e.customer_id ORDER BY 4 DESC;`,
          `SELECT c.customer_id, c.full_name, e.loans_held, e.total_outstanding, e.worst_kol FROM (SELECT customer_id, COUNT(*) AS loans_held, SUM(outstanding) AS total_outstanding, MAX(collectibility) AS worst_kol FROM loans GROUP BY customer_id) AS e JOIN customers c ON c.customer_id = e.customer_id WHERE e.loans_held >= 2 AND e.worst_kol >= 2 ORDER BY e.total_outstanding DESC;`
        ],
        pattern: { sql: `WITH per_customer AS (\n  SELECT id, COUNT(*) AS items, SUM(col_a) AS total, MAX(col_b) AS worst\n  FROM table_name\n  GROUP BY id\n),\nfiltered AS (\n  SELECT id, items, total, worst\n  FROM per_customer\n  WHERE items >= 2\n)\nSELECT n.name, f.items, f.total, f.worst\nFROM filtered f\nJOIN names n ON n.id = f.id\nORDER BY f.total DESC;`, note: 'Build, filter, then add the names' },
        win: `33 names. I'll start with the ones on Kol 5.`
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
