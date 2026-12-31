/* Level 5: window functions. Ranking, comparing and trends that keep every row. */
(function (root) {
  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 5,
    title: 'Rank and Compare',
    rank: 'Trend Analyst',
    tagline: 'Rank the loans, compare the months, keep every row.',
    goal: 'Rank inside groups, find the latest row, compare with last month.',
    terms: {
      'running total': 'A sum that grows with every row, like the balance on a bank statement.',
      'moving average': 'The average of this row and a few before it, to smooth out the jumps.',
      'frame': 'The rows a window function uses for the current row.',
      'quartile': 'One of four groups with the same number of rows, sorted by size.',
      'gaps and islands': 'Finding runs of rows without a break, and the breaks between them.'
    },
    lessons: [
      {
        id: '5.1',
        title: 'Keep the rows, add a total',
        from: 'Citra, Head of Collection',
        teach: '<p><code>GROUP BY</code> squeezes rows together. A [[window function]] keeps every row and puts the total next to it. Write <code>OVER ()</code> after <code>SUM</code>. Empty brackets mean all the rows.</p>[[demo:window]]',
        ex: [
          ['SELECT loan_id, product, outstanding,', 'Show each loan\'s ID, product and balance,'],
          ['  SUM(outstanding) OVER () AS all_loans_total', 'add the balance of all loans beside every row,'],
          ['FROM loans', 'from the loans table,'],
          ['ORDER BY loan_id', 'in loan ID order,'],
          ['LIMIT 5;', 'and show the first 5.']
        ],
        task: `Each product's total, and next to it the total of the whole [[book]]. One row per product: <code>product</code>, <code>product_total</code>, <code>book_total</code>. No written-off loans.`,
        starter: `WITH product_totals AS (\n  SELECT product, SUM(outstanding) AS product_total\n  FROM loans\n  WHERE status <> 'Written Off'\n  GROUP BY product\n)\nSELECT product, product_total,\n  ____(product_total) ____ () AS book_total\nFROM product_totals;`,
        fill: ['SUM', 'OVER'],
        solution: `WITH product_totals AS (
  SELECT product, SUM(outstanding) AS product_total
  FROM loans
  WHERE status <> 'Written Off'
  GROUP BY product
)
SELECT product, product_total,
  SUM(product_total) OVER () AS book_total
FROM product_totals;`,
        altSolutions: [
          `SELECT product, SUM(outstanding) AS outstanding,
  SUM(SUM(outstanding)) OVER () AS book_total
FROM loans
WHERE status <> 'Written Off'
GROUP BY product;`
        ],
        wrong: [
          `SELECT SUM(outstanding) AS book_total FROM loans WHERE status <> 'Written Off';`,
          `SELECT product, SUM(outstanding) AS outstanding, SUM(outstanding) AS book_total FROM loans WHERE status <> 'Written Off' GROUP BY product;`,
          `WITH product_totals AS (SELECT product, SUM(outstanding) AS product_total FROM loans GROUP BY product) SELECT product, product_total, SUM(product_total) OVER () AS book_total FROM product_totals;`,
          `WITH product_totals AS (SELECT product, SUM(outstanding) AS product_total FROM loans WHERE status <> 'Written Off' GROUP BY product) SELECT product, SUM(product_total) OVER () AS product_total, product_total AS book_total FROM product_totals;`,
          `SELECT product, outstanding, SUM(outstanding) OVER () AS book_total FROM loans WHERE status <> 'Written Off';`
        ],
        traps: [
          { re: /^(?![\s\S]*Written Off)/i, msg: `Written-off loans aren't in the book. Keep <code>WHERE status &lt;&gt; 'Written Off'</code> in the first step.` },
          { re: /^(?![\s\S]*GROUP\s+BY)/i, msg: 'Without <code>GROUP BY product</code> you get one row per loan.' },
          { re: /^(?![\s\S]*\bOVER\b)/i, msg: 'Without <code>OVER ()</code> the <code>SUM</code> stays inside each product. Add it, and <code>book_total</code> covers all of them.' },
          { re: /OVER\s*\(\s*(ORDER|PARTITION)/i, msg: 'Leave the brackets after <code>OVER</code> empty here. What you put in changes which rows it adds up.' }
        ],
        requires: [
          { re: /\bOVER\b/i, msg: 'The numbers are right. Now get <code>book_total</code> with <code>SUM(...) OVER ()</code>.' },
          { re: /\bOVER\s*\(\s*\)\s*(AS\s+)?book_total\b/i, msg: 'The numbers are right, the names are swapped. <code>book_total</code> is the column with <code>OVER ()</code>.' }
        ],
        hints: ['The first step is done. You need the function, and the word that keeps the rows.', 'The function adds things up. The word goes before the empty brackets.', '<code>SUM(product_total) OVER () AS book_total</code>'],
        win: 'More than half of it is home loans. Thought so.',
        pattern: { sql: `SELECT col_a, amount,\n  SUM(amount) OVER () AS grand_total\nFROM table_name;`, note: 'Put a grand total beside every row' },
      },
      {
        id: '5.2',
        title: 'Share of the total',
        from: 'Dian, Finance',
        teach: '<p>Divide the row by the window total, times <code>100.0</code>. With a plain <code>100</code> SQLite drops the decimals.</p>',
        ex: [
          ['WITH kol_counts AS (', 'First build a step called kol_counts'],
          ['  SELECT collectibility, COUNT(*) AS loan_count', 'holding each Kol grade and its number of loans'],
          ['  FROM loans', 'from the loans table,'],
          [`  WHERE status <> 'Written Off'`, 'leaving out written-off loans,'],
          ['  GROUP BY collectibility', 'with one row per grade.'],
          [')', 'With that ready,'],
          ['SELECT collectibility, loan_count,', 'show each grade and its loan count,'],
          ['  ROUND(100.0 * loan_count / SUM(loan_count) OVER (), 1) AS pct_of_loans', 'work out its percent of all loans to 1 decimal,'],
          ['FROM kol_counts', 'read from that step,'],
          ['ORDER BY pct_of_loans DESC;', 'and put the biggest share first.']
        ],
        task: `How much of the book is in each branch? <code>branch_name</code>, <code>outstanding</code> and <code>pct_of_book</code>, the branch's percent of the book, 2 decimals, highest first. No written-off loans.`,
        starter: `WITH branch_totals AS (\n  SELECT b.branch_name, SUM(l.outstanding) AS outstanding\n  FROM loans l\n  JOIN branches b ON b.branch_id = l.branch_id\n  WHERE l.status <> 'Written Off'\n  GROUP BY b.branch_name\n)\nSELECT branch_name, outstanding,\n  -- add pct_of_book here\nFROM branch_totals\nORDER BY pct_of_book DESC;`,
        solution: `WITH branch_totals AS (
  SELECT b.branch_name, SUM(l.outstanding) AS outstanding
  FROM loans l
  JOIN branches b
    ON b.branch_id = l.branch_id
  WHERE l.status <> 'Written Off'
  GROUP BY b.branch_name
)
SELECT branch_name, outstanding,
  ROUND(100.0 * outstanding / SUM(outstanding) OVER (), 2) AS pct_of_book
FROM branch_totals
ORDER BY pct_of_book DESC;`,
        ordered: 'pct_of_book',
        precision: 4,
        altSolutions: [
          `SELECT b.branch_name, SUM(l.outstanding) AS outstanding,
  ROUND(100.0 * SUM(l.outstanding) / SUM(SUM(l.outstanding)) OVER (), 2) AS pct_of_book
FROM loans l
JOIN branches b ON b.branch_id = l.branch_id
WHERE l.status <> 'Written Off'
GROUP BY b.branch_name
ORDER BY pct_of_book DESC;`,
          `WITH branch_totals AS (
  SELECT b.branch_name, SUM(l.outstanding) AS outstanding
  FROM loans l
  JOIN branches b ON b.branch_id = l.branch_id
  WHERE l.status <> 'Written Off'
  GROUP BY b.branch_name
)
SELECT branch_name, outstanding,
  ROUND(outstanding * 100.0 / SUM(outstanding) OVER (), 2) AS pct_of_book
FROM branch_totals
ORDER BY pct_of_book DESC;`
        ],
        wrong: [
          `WITH branch_totals AS (SELECT b.branch_name, SUM(l.outstanding) AS outstanding FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name) SELECT branch_name, outstanding, ROUND(100 * outstanding / SUM(outstanding) OVER (), 2) AS pct_of_book FROM branch_totals ORDER BY pct_of_book DESC;`,
          `WITH branch_totals AS (SELECT b.branch_name, SUM(l.outstanding) AS outstanding FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name) SELECT branch_name, outstanding, ROUND(100.0 * outstanding / SUM(outstanding), 2) AS pct_of_book FROM branch_totals;`,
          `WITH branch_totals AS (SELECT b.branch_name, SUM(l.outstanding) AS outstanding FROM loans l JOIN branches b ON b.branch_id = l.branch_id GROUP BY b.branch_name) SELECT branch_name, outstanding, ROUND(100.0 * outstanding / SUM(outstanding) OVER (), 2) AS pct_of_book FROM branch_totals ORDER BY pct_of_book DESC;`,
          `WITH branch_totals AS (SELECT b.branch_name, SUM(l.outstanding) AS outstanding FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name) SELECT branch_name, outstanding, ROUND(100.0 * outstanding / SUM(outstanding) OVER (), 1) AS pct_of_book FROM branch_totals ORDER BY pct_of_book DESC;`,
          `WITH branch_totals AS (SELECT b.branch_name, SUM(l.outstanding) AS outstanding FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name) SELECT branch_name, outstanding, ROUND(100.0 * outstanding / SUM(outstanding) OVER (), 2) AS pct_of_book FROM branch_totals ORDER BY pct_of_book;`,
          `WITH branch_totals AS (SELECT b.branch_name, SUM(l.outstanding) AS outstanding FROM loans l JOIN branches b ON b.branch_id = l.branch_id WHERE l.status <> 'Written Off' GROUP BY b.branch_name) SELECT branch_name, outstanding, 100.0 * outstanding / SUM(outstanding) OVER () AS pct_of_book FROM branch_totals ORDER BY pct_of_book DESC;`
        ],
        traps: [
          { re: /SUM\(\s*outstanding\s*\)\s*,\s*2\s*\)/i, msg: 'The total needs <code>OVER ()</code> behind it. Without that, <code>SUM</code> squeezes everything into one row.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: `Written-off loans aren't in the book. Keep that filter in the first step.` }
        ],
        requires: [{ re: /\bOVER\b/i, msg: 'The percentages are right. Now get the total with <code>SUM(...) OVER ()</code>.' }],
        hints: [`This row's amount, divided by the total of all rows, times 100.`, 'The total of all rows is <code>SUM(outstanding) OVER ()</code>.', '<code>ROUND(100.0 * outstanding / SUM(outstanding) OVER (), 2) AS pct_of_book</code>'],
        win: 'The top three have 36% of it. That goes in the report.',
        pattern: { sql: `SELECT col_a, amount,\n  ROUND(100.0 * amount / SUM(amount) OVER (), 2) AS pct\nFROM table_name;`, note: 'Each row as a percent of the total' }
      },
      {
        id: '5.3',
        title: 'Number the rows',
        from: 'Citra, Head of Collection',
        teach: '<p><code>ROW_NUMBER()</code> numbers the rows. The <code>ORDER BY</code> inside <code>OVER</code> decides who is number 1. The one at the end sorts the list, and <code>LIMIT</code> cuts that. You need both.</p>',
        ex: [
          [`SELECT`, `Show`],
          [`  ROW_NUMBER() OVER (ORDER BY amount DESC) AS rn,`, `a number for each payment, with the largest as 1,`],
          [`  payment_id, channel, amount`, `then its ID, channel and amount`],
          [`FROM payments`, `from the payments table,`],
          [`ORDER BY rn`, `sorted in number order,`],
          [`LIMIT 5;`, `and stop after the first 5.`]
        ],
        task: 'I have a meeting on Monday. The 10 biggest [[NPL]] loans, numbered, with the biggest as 1. NPL is Kol 3 or worse and not written off. <code>rn</code>, <code>loan_id</code>, <code>product</code>, <code>outstanding</code>.',
        starter: `SELECT\n  ____() OVER (ORDER BY ____ DESC) AS rn,\n  loan_id, product, outstanding\nFROM loans\nWHERE collectibility >= 3\n  AND status <> 'Written Off'\nORDER BY rn\nLIMIT 10;`,
        fill: ['ROW_NUMBER', 'outstanding'],
        solution: `SELECT
  ROW_NUMBER() OVER (ORDER BY outstanding DESC) AS rn,
  loan_id, product, outstanding
FROM loans
WHERE collectibility >= 3
  AND status <> 'Written Off'
ORDER BY rn
LIMIT 10;`,
        ordered: 'rn',
        altSolutions: [
          `SELECT ROW_NUMBER() OVER (ORDER BY outstanding DESC) AS rn, loan_id, product, outstanding
FROM loans
WHERE collectibility IN (3, 4, 5) AND status <> 'Written Off'
ORDER BY outstanding DESC
LIMIT 10;`
        ],
        wrong: [
          `SELECT ROW_NUMBER() OVER (ORDER BY outstanding) AS rn, loan_id, product, outstanding FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' ORDER BY rn LIMIT 10;`,
          `SELECT ROW_NUMBER() OVER (ORDER BY outstanding DESC) AS rn, loan_id, product, outstanding FROM loans WHERE collectibility >= 3 ORDER BY rn LIMIT 10;`,
          `SELECT ROW_NUMBER() OVER (ORDER BY outstanding DESC) AS rn, loan_id, product, outstanding FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' ORDER BY rn;`,
          `SELECT ROW_NUMBER() OVER (ORDER BY outstanding DESC) AS rn, loan_id, product, outstanding FROM loans WHERE status <> 'Written Off' ORDER BY rn LIMIT 10;`
        ],
        traps: [
          { re: /OVER\s*\(\s*ORDER\s+BY\s+outstanding\s*(ASC\s*)?\)/i, msg: 'This makes the smallest loan number 1. Add <code>DESC</code> inside <code>OVER</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: `Written-off loans aren't NPL here. Filter them out.` },
          { re: /^(?![\s\S]*LIMIT)/i, msg: 'Citra asked for 10. End with <code>LIMIT 10</code>.' },
          { re: /^(?![\s\S]*collectibility)/i, msg: 'NPL is Kol 3 or worse. Filter on <code>collectibility &gt;= 3</code>.' }
        ],
        requires: [{ re: /ROW_NUMBER/i, msg: 'The result is right. Now make the numbers with <code>ROW_NUMBER()</code>.' }],
        hints: ['First blank: the function that numbers rows.', 'Second blank: the column that decides which loan is biggest.', '<code>ROW_NUMBER() OVER (ORDER BY outstanding DESC) AS rn,</code>'],
        win: `Number 1 is a home loan, 246 million. We'll start there.`,
        pattern: { sql: `SELECT\n  ROW_NUMBER() OVER (ORDER BY amount DESC) AS rn,\n  col_a\nFROM table_name\nORDER BY rn;`, note: 'Number rows in a chosen order' },
      },
      {
        id: '5.4',
        title: 'Ties: RANK and DENSE_RANK',
        from: 'Citra, Head of Collection',
        teach: `<p>Collectors with the same score should share a place. <code>ROW_NUMBER</code> can't do that.</p><table class="plain"><tr><th>Score</th><th>ROW_NUMBER</th><th>RANK</th><th>DENSE_RANK</th></tr><tr><td>30</td><td>1</td><td>1</td><td>1</td></tr><tr><td>20</td><td>2</td><td>2</td><td>2</td></tr><tr><td>20</td><td>3</td><td>2</td><td>2</td></tr><tr><td>10</td><td>4</td><td>4</td><td>3</td></tr></table><p>After a tie <code>RANK</code> skips a number, <code>DENSE_RANK</code> doesn't.</p>`,
        ex: [
          ['WITH npl_counts AS (', 'First build a step called npl_counts'],
          ['  SELECT b.branch_name, COUNT(*) AS npl_loans', 'holding each branch and its number of NPL loans'],
          ['  FROM loans l', 'from the loans table,'],
          ['  JOIN branches b ON b.branch_id = l.branch_id', 'with branch names joined on,'],
          ['  WHERE l.collectibility >= 3', 'keeping Kol 3 or worse'],
          [`    AND l.status <> 'Written Off'`, 'that are not written off,'],
          ['  GROUP BY b.branch_name', 'with one row per branch.'],
          [')', 'With that ready,'],
          ['SELECT branch_name, npl_loans,', 'show each branch and its count,'],
          ['  RANK() OVER (ORDER BY npl_loans DESC) AS with_gaps,', 'a rank that skips numbers after a tie,'],
          ['  DENSE_RANK() OVER (ORDER BY npl_loans DESC) AS no_gaps', 'and a rank that never skips,'],
          ['FROM npl_counts', 'read from that step,'],
          ['ORDER BY npl_loans DESC;', 'with the highest count first.']
        ],
        task: `Who gets the most promises to pay? Count the rows where <code>result</code> is <code>'PTP'</code> per collector, all teams. <code>collector_name</code>, <code>ptps</code>, <code>ptp_rank</code> (RANK) and <code>ptp_dense_rank</code> (DENSE_RANK). The most [[PTP]]s is 1, highest first.`,
        starter: `WITH ptp_counts AS (\n  SELECT k.collector_name, COUNT(*) AS ptps\n  FROM collection_activities a\n  JOIN collectors k ON k.collector_id = a.collector_id\n  WHERE a.result = 'PTP'\n  GROUP BY k.collector_name\n)\nSELECT collector_name, ptps,\n  ____() OVER (ORDER BY ptps DESC) AS ptp_rank,\n  ____() OVER (ORDER BY ptps DESC) AS ptp_dense_rank\nFROM ptp_counts\nORDER BY ptps DESC;`,
        fill: ['RANK', 'DENSE_RANK'],
        solution: `WITH ptp_counts AS (
  SELECT k.collector_name, COUNT(*) AS ptps
  FROM collection_activities a
  JOIN collectors k
    ON k.collector_id = a.collector_id
  WHERE a.result = 'PTP'
  GROUP BY k.collector_name
)
SELECT collector_name, ptps,
  RANK() OVER (ORDER BY ptps DESC) AS ptp_rank,
  DENSE_RANK() OVER (ORDER BY ptps DESC) AS ptp_dense_rank
FROM ptp_counts
ORDER BY ptps DESC;`,
        ordered: 'ptps',
        altSolutions: [
          `SELECT k.collector_name, COUNT(*) AS ptps,
  RANK() OVER (ORDER BY COUNT(*) DESC) AS ptp_rank,
  DENSE_RANK() OVER (ORDER BY COUNT(*) DESC) AS ptp_dense_rank
FROM collection_activities a
JOIN collectors k ON k.collector_id = a.collector_id
WHERE a.result = 'PTP'
GROUP BY k.collector_name
ORDER BY ptps DESC;`
        ],
        wrong: [
          `WITH ptp_counts AS (SELECT k.collector_name, COUNT(*) AS ptps FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' GROUP BY k.collector_name) SELECT collector_name, ptps, ROW_NUMBER() OVER (ORDER BY ptps DESC) AS ptp_rank, DENSE_RANK() OVER (ORDER BY ptps DESC) AS ptp_dense_rank FROM ptp_counts ORDER BY ptps DESC;`,
          `WITH ptp_counts AS (SELECT k.collector_name, COUNT(*) AS ptps FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' GROUP BY k.collector_name) SELECT collector_name, ptps, RANK() OVER (ORDER BY ptps) AS ptp_rank, DENSE_RANK() OVER (ORDER BY ptps) AS ptp_dense_rank FROM ptp_counts ORDER BY ptps DESC;`,
          `WITH ptp_counts AS (SELECT k.collector_name, COUNT(*) AS ptps FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id GROUP BY k.collector_name) SELECT collector_name, ptps, RANK() OVER (ORDER BY ptps DESC) AS ptp_rank, DENSE_RANK() OVER (ORDER BY ptps DESC) AS ptp_dense_rank FROM ptp_counts ORDER BY ptps DESC;`,
          `WITH ptp_counts AS (SELECT k.collector_name, COUNT(*) AS ptps FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' GROUP BY k.collector_name) SELECT collector_name, ptps, DENSE_RANK() OVER (ORDER BY ptps DESC) AS ptp_rank, RANK() OVER (ORDER BY ptps DESC) AS ptp_dense_rank FROM ptp_counts ORDER BY ptps DESC;`,
          `WITH ptp_counts AS (SELECT k.collector_name, COUNT(*) AS ptps FROM collection_activities a JOIN collectors k ON k.collector_id = a.collector_id WHERE a.result = 'PTP' AND k.team = 'Desk Call' GROUP BY k.collector_name) SELECT collector_name, ptps, RANK() OVER (ORDER BY ptps DESC) AS ptp_rank, DENSE_RANK() OVER (ORDER BY ptps DESC) AS ptp_dense_rank FROM ptp_counts ORDER BY ptps DESC;`
        ],
        traps: [
          { re: /ROW_NUMBER/i, msg: '<code>ROW_NUMBER</code> splits up a tie. Use <code>RANK</code> and <code>DENSE_RANK</code>.' },
          { re: /(RANK)\s*\(\s*\)\s*OVER\s*\(\s*ORDER\s+BY\s+(ptps|COUNT\(\*\))\s*(ASC\s*)?\)/i, msg: 'The most PTPs should be number 1. Add <code>DESC</code> inside <code>OVER</code>.' },
          { re: /^(?![\s\S]*'PTP')/i, msg: `This counts every activity. Count only rows where <code>result = 'PTP'</code>.` },
          { re: /\bteam\s*(=|IN\b)/i, msg: 'Citra wants all teams. Take the team filter out.' }
        ],
        requires: [
          { re: /\bRANK\s*\(\s*\)\s*OVER\s*\((?:[^()]|\([^()]*\))*\)\s*(AS\s+)?ptp_rank\b/i, msg: 'The numbers are right, the functions are swapped. <code>ptp_rank</code> needs <code>RANK</code>, which skips a number after a tie.' },
          { re: /\bDENSE_RANK\s*\(\s*\)\s*OVER\s*\((?:[^()]|\([^()]*\))*\)\s*(AS\s+)?ptp_dense_rank\b/i, msg: 'The numbers are right, the functions are swapped. <code>ptp_dense_rank</code> needs <code>DENSE_RANK</code>, which skips nothing.' }
        ],
        hints: ['Each blank is a function, and the column names tell you which.', `<code>ptp_rank</code> skips a number after a tie, <code>ptp_dense_rank</code> doesn't.`, '<code>RANK</code>, then <code>DENSE_RANK</code>'],
        win: 'Wahyu Nasution, 34. And Fitri and Yohanes share fourth place.',
        pattern: { sql: `SELECT col_a, score,\n  RANK() OVER (ORDER BY score DESC) AS rnk,\n  DENSE_RANK() OVER (ORDER BY score DESC) AS dense_rnk\nFROM table_name;`, note: 'Rankings where ties share a position' }
      },
      {
        id: '5.5',
        title: 'Rank inside each group',
        from: 'Dimas, Portfolio Analyst',
        teach: '<p><code>PARTITION BY</code> starts the numbering again for each group, called a [[partition]]. All the rows stay. Inside the brackets it comes first, then <code>ORDER BY</code>.</p>',
        ex: [
          [`SELECT channel, payment_id, amount,`, `Show each payment's channel, ID and amount,`],
          [`  RANK() OVER (PARTITION BY channel ORDER BY amount DESC) AS rank_in_channel`, `plus its rank by amount, restarting at 1 for each channel,`],
          [`FROM payments`, `from the payments table,`],
          [`WHERE channel IN ('Collector', 'Teller')`, `for these two channels only,`],
          [`  AND payment_date BETWEEN '2026-10-01' AND '2026-10-07'`, `in the first week of October,`],
          [`ORDER BY channel, rank_in_channel;`, `sorted by channel and then by rank.`]
        ],
        task: `Don't rank a house against a credit card. Rank the NPL loans (Kol 3 or worse, not written off) per product, biggest <code>outstanding</code> is 1, with RANK. <code>product</code>, <code>loan_id</code>, <code>outstanding</code>, <code>rank_in_product</code>, sorted by product, then rank.`,
        starter: `SELECT product, loan_id, outstanding,
  -- add rank_in_product here
FROM loans
WHERE collectibility >= 3
  AND status <> 'Written Off'
ORDER BY product, rank_in_product;`,
        solution: `SELECT product, loan_id, outstanding,
  RANK() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rank_in_product
FROM loans
WHERE collectibility >= 3
  AND status <> 'Written Off'
ORDER BY product, rank_in_product;`,
        ordered: 'rank_in_product',
        wrong: [
          `SELECT product, loan_id, outstanding, ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rank_in_product FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' ORDER BY product, rank_in_product;`,
          `SELECT product, loan_id, outstanding, RANK() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rank_in_product FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' ORDER BY loan_id;`,
          `SELECT product, loan_id, outstanding, RANK() OVER (ORDER BY outstanding DESC) AS rank_in_product FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' ORDER BY product, rank_in_product;`,
          `SELECT product, loan_id, outstanding, RANK() OVER (PARTITION BY product ORDER BY outstanding) AS rank_in_product FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' ORDER BY product, rank_in_product;`,
          `SELECT product, loan_id, outstanding, RANK() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rank_in_product FROM loans WHERE collectibility >= 3 ORDER BY product, rank_in_product;`
        ],
        traps: [
          { re: /PARTITION\s+BY\s+ORDER/i, msg: `<code>PARTITION BY</code> needs a column behind it. Here that's <code>product</code>.` },
          { re: /^(?![\s\S]*PARTITION\s+BY)/i, msg: 'This is one ranking for everything. Add <code>PARTITION BY product</code>, so each product starts at 1.' },
          { re: /OVER\s*\([^)]*ORDER\s+BY\s+outstanding\s*(ASC\s*)?\)/i, msg: 'The biggest loan should be number 1. Add <code>DESC</code> inside <code>OVER</code>.' },
          { re: /OVER\s*\(\s*ORDER\s+BY[^)]*PARTITION/i, msg: '<code>PARTITION BY</code> comes before <code>ORDER BY</code> inside the brackets.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: `Written-off loans aren't NPL here. Filter them out.` }
        ],
        requires: [
          { re: /PARTITION\s+BY/i, msg: 'The result is right. Now do it with <code>PARTITION BY</code> inside <code>OVER</code>.' },
          { re: /\bRANK\s*\(\s*\)\s*OVER/i, msg: 'Same numbers today, but two equal loans should share a rank. Use <code>RANK</code> for <code>rank_in_product</code>.' }
        ],
        hints: ['The rank has to start again for each product.', 'Inside <code>OVER</code>, <code>PARTITION BY product</code> comes first, then <code>ORDER BY outstanding DESC</code>.', '<code>RANK() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rank_in_product</code>'],
        win: 'Finally I can see the credit cards. They were always at the bottom.',
        pattern: { sql: `SELECT grp, col_a, amount,\n  RANK() OVER (PARTITION BY grp ORDER BY amount DESC) AS rnk\nFROM table_name;`, note: 'Rank inside each group' }
      },
      {
        id: '5.6',
        title: 'Top one per group',
        from: 'Citra, Head of Collection',
        teach: `<p><code>WHERE</code> runs before window functions, so it can't filter on them. Make the number in a [[CTE]] and filter in the query below it. <code>ROW_NUMBER</code> leaves exactly one row per group.</p>`,
        ex: [
          [`WITH ranked AS (`, `First build a step called ranked`],
          [`  SELECT channel, payment_id, amount,`, `holding each payment's channel, ID and amount,`],
          [`    ROW_NUMBER() OVER (PARTITION BY channel ORDER BY amount DESC, payment_id) AS rn`, `numbered inside each channel with the largest as 1 and the lower ID winning a tie,`],
          [`  FROM payments`, `from the payments table.`],
          [`)`, `With that ready,`],
          [`SELECT channel, payment_id, amount`, `show the channel, ID and amount`],
          [`FROM ranked`, `from that step,`],
          [`WHERE rn = 1;`, `keeping only the largest payment in each channel.`]
        ],
        task: 'I have one slide and room for four loans. The biggest NPL loan of each product, Kol 3 or worse, not written off. <code>product</code>, <code>loan_id</code>, <code>outstanding</code>.',
        starter: `WITH ranked AS (\n  SELECT product, loan_id, outstanding,\n    -- add rn here: one numbering per product, biggest first\n  FROM loans\n  WHERE collectibility >= 3\n    AND status <> 'Written Off'\n)\nSELECT product, loan_id, outstanding\nFROM ranked\n-- keep only the top row of each product\n;`,
        solution: `WITH ranked AS (
  SELECT product, loan_id, outstanding,
    ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rn
  FROM loans
  WHERE collectibility >= 3
    AND status <> 'Written Off'
)
SELECT product, loan_id, outstanding
FROM ranked
WHERE rn = 1;`,
        altSolutions: [
          `WITH ranked AS (
  SELECT product, loan_id, outstanding,
    RANK() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rnk
  FROM loans
  WHERE collectibility >= 3 AND status <> 'Written Off'
)
SELECT product, loan_id, outstanding
FROM ranked
WHERE rnk = 1;`,
          `SELECT product, loan_id, outstanding
FROM (
  SELECT product, loan_id, outstanding,
    ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rn
  FROM loans
  WHERE collectibility >= 3 AND status <> 'Written Off'
)
WHERE rn = 1;`
        ],
        wrong: [
          `SELECT product, loan_id, outstanding FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' AND ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding DESC) = 1;`,
          `SELECT product, loan_id, outstanding, ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rn FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' AND rn = 1;`,
          `SELECT product, loan_id, outstanding FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' ORDER BY outstanding DESC LIMIT 4;`,
          `WITH ranked AS (SELECT product, loan_id, outstanding, ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding) AS rn FROM loans WHERE collectibility >= 3 AND status <> 'Written Off') SELECT product, loan_id, outstanding FROM ranked WHERE rn = 1;`,
          `WITH ranked AS (SELECT product, loan_id, outstanding, ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rn FROM loans WHERE status <> 'Written Off') SELECT product, loan_id, outstanding FROM ranked WHERE rn = 1;`,
          `SELECT product, loan_id, MAX(outstanding) AS outstanding FROM loans WHERE collectibility >= 3 AND status <> 'Written Off' GROUP BY product;`
        ],
        traps: [
          { re: /\bWHERE\b[^;()]*\b(ROW_NUMBER|RANK|DENSE_RANK)\s*\(/i, msg: '<code>WHERE</code> runs before window functions. Make the number in a CTE and filter in the next step.' },
          { re: /LIMIT\s+\d/i, msg: '<code>LIMIT</code> keeps the biggest loans of all. You need the biggest of each product.' },
          { re: /OVER\s*\([^)]*ORDER\s+BY\s+outstanding\s*(ASC\s*)?\)/i, msg: 'This puts the smallest loan first. Add <code>DESC</code> inside <code>OVER</code>.' },
          { re: /\bAS\s+(\w+)\b[^()]*\bWHERE\b[^()]*\b\1\s*(=|<)/i, msg: `<code>WHERE</code> doesn't know that name yet. Make the number in a CTE and filter in the next step.` },
          { re: /^(?![\s\S]*(collectibility))/i, msg: 'NPL is Kol 3 or worse. Filter on <code>collectibility &gt;= 3</code> too.' }
        ],
        requires: [{ re: /\bOVER\b/i, msg: `The result is right. Now do it with <code>ROW_NUMBER() OVER (PARTITION BY ...)</code>. <code>MAX</code> can't give her the top 3 next month.` }],
        hints: ['In the first step, number the loans per product, biggest first.', '<code>ROW_NUMBER() OVER (PARTITION BY product ORDER BY outstanding DESC) AS rn</code>', 'The number goes in the first step. Then <code>WHERE rn = 1</code> after <code>FROM ranked</code>.'],
        win: 'Fits on the slide. Next month I want three per product.',
        pattern: { sql: `WITH ranked AS (\n  SELECT grp, col_a, amount,\n    ROW_NUMBER() OVER (PARTITION BY grp ORDER BY amount DESC) AS rn\n  FROM table_name\n)\nSELECT grp, col_a, amount\nFROM ranked\nWHERE rn = 1;`, note: 'Top row per group' },
      },
      {
        id: '5.7',
        title: 'Latest row per group',
        from: 'Budi, Field Collection lead',
        teach: '<p>Number the rows per loan, newest date first, and keep number 1. Sort by the ID as well, for when two rows share a date.</p>',
        ex: [
          ['WITH ranked AS (', 'First build a step called ranked'],
          ['  SELECT feed_name, run_date, rows_loaded, status,', 'holding each [[batch]] run, its feed (the data file loaded each night), date, rows and status,'],
          ['    ROW_NUMBER() OVER (PARTITION BY feed_name ORDER BY run_date DESC, run_id DESC) AS rn', 'numbered inside each feed with the newest run as 1, and the ID settling any tie,'],
          ['  FROM batch_runs', 'from the batch_runs table.'],
          [')', 'With that ready,'],
          ['SELECT feed_name, run_date, rows_loaded, status', 'show the feed, date, rows and status'],
          ['FROM ranked', 'from that step,'],
          ['WHERE rn = 1;', 'keeping only the latest run of each feed.']
        ],
        task: `Case review tomorrow. For each [[Kol 5]] loan that isn't written off, the last activity: <code>loan_id</code>, <code>activity_date</code>, <code>activity_type</code>, <code>result</code>. One row per loan. If two share a date, take the higher <code>activity_id</code>.`,
        solution: `WITH ranked AS (
  SELECT a.loan_id, a.activity_date, a.activity_type, a.result,
    ROW_NUMBER() OVER (
      PARTITION BY a.loan_id
      ORDER BY a.activity_date DESC, a.activity_id DESC
    ) AS rn
  FROM collection_activities a
  JOIN loans l
    ON l.loan_id = a.loan_id
  WHERE l.collectibility = 5
    AND l.status <> 'Written Off'
)
SELECT loan_id, activity_date, activity_type, result
FROM ranked
WHERE rn = 1;`,
        altSolutions: [
          `WITH ranked AS (
  SELECT a.loan_id, a.activity_date, a.activity_type, a.result,
    ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC) AS rn
  FROM collection_activities a
  JOIN loans l ON l.loan_id = a.loan_id
  WHERE l.collectibility = 5 AND l.status <> 'Written Off'
)
SELECT loan_id, activity_date, activity_type, result
FROM ranked
WHERE rn = 1;`,
          `WITH ranked AS (
  SELECT loan_id, activity_date, activity_type, result,
    RANK() OVER (PARTITION BY loan_id ORDER BY activity_date DESC) AS rnk
  FROM collection_activities
  WHERE loan_id IN (SELECT loan_id FROM loans WHERE collectibility = 5 AND status <> 'Written Off')
)
SELECT loan_id, activity_date, activity_type, result
FROM ranked
WHERE rnk = 1;`
        ],
        wrong: [
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, a.activity_type, a.result, ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS rn FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off') SELECT loan_id, activity_date, activity_type, result FROM ranked WHERE rn = 1;`,
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, a.activity_type, a.result, ROW_NUMBER() OVER (ORDER BY a.activity_date DESC) AS rn FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off') SELECT loan_id, activity_date, activity_type, result FROM ranked WHERE rn = 1;`,
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, a.activity_type, a.result, ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC) AS rn FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5) SELECT loan_id, activity_date, activity_type, result FROM ranked WHERE rn = 1;`,
          `SELECT a.loan_id, MAX(a.activity_date) AS activity_date, a.activity_type, a.result FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off' GROUP BY a.loan_id;`,
          `WITH ranked AS (SELECT a.loan_id, a.activity_date, a.activity_type, a.result, ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status = 'Active') SELECT loan_id, activity_date, activity_type, result FROM ranked WHERE rn = 1;`
        ],
        traps: [
          { re: /OVER\s*\([^)]*ORDER\s+BY\s+(a\.)?activity_date\s*(ASC\s*)?\)/i, msg: 'This makes the oldest activity number 1. Add <code>DESC</code> to the date.' },
          { re: /^(?![\s\S]*PARTITION\s+BY)/i, msg: 'Without <code>PARTITION BY</code> you get one row for the whole list. Number the rows per loan.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'No written-off loans. Filter on <code>status</code> as well as Kol.' }
        ],
        requires: [
          { re: /\bOVER\b/i, msg: 'The result is right. Now do it with <code>ROW_NUMBER() OVER (...)</code>. That also works when he wants the last 3.' },
          { re: /^(?![\s\S]*status\s*=\s*'Active')/i, msg: `Same rows today, but restructured loans count too. Write <code>status &lt;&gt; 'Written Off'</code>.` }
        ],
        hints: ['The same two steps as in 5.6. The first needs a <code>JOIN</code> to <code>loans</code> for Kol and status.', 'Number per loan, newest first: <code>PARTITION BY a.loan_id ORDER BY a.activity_date DESC, a.activity_id DESC</code>.', '<code>ROW_NUMBER() OVER (PARTITION BY a.loan_id ORDER BY a.activity_date DESC, a.activity_id DESC) AS rn</code> in the first step, <code>WHERE rn = 1</code> in the second.'],
        win: '13 rows, and we have 14 of those loans. Somebody forgot one.',
        pattern: { sql: `WITH ranked AS (\n  SELECT grp, event_date, col_a,\n    ROW_NUMBER() OVER (\n      PARTITION BY grp\n      ORDER BY event_date DESC, id DESC\n    ) AS rn\n  FROM table_name\n)\nSELECT grp, event_date, col_a\nFROM ranked\nWHERE rn = 1;`, note: 'Latest row per group' }
      },
      {
        id: '5.8',
        type: 'quiz',
        title: 'Which ranking do you need?',
        teach: '<p>Two people tie for the last place in your top 4.</p><ul><li><code>ROW_NUMBER</code> keeps 4 rows, and the database picks one of the two.</li><li><code>RANK</code> keeps both, so you get more than 4.</li></ul>',
        question: 'The PTP list starts with 34, 29, 27, 26, 26, 24. How many rows come back?',
        code: `WITH ptp_counts AS (
  SELECT collector_id, COUNT(*) AS ptps
  FROM collection_activities
  WHERE result = 'PTP'
  GROUP BY collector_id
),
ranked AS (
  SELECT collector_id, ptps,
    RANK() OVER (ORDER BY ptps DESC) AS ptp_rank
  FROM ptp_counts
)
SELECT collector_id, ptps, ptp_rank
FROM ranked
WHERE ptp_rank <= 4;`,
        check: { sql: `WITH ptp_counts AS (SELECT collector_id, COUNT(*) AS ptps FROM collection_activities WHERE result = 'PTP' GROUP BY collector_id), ranked AS (SELECT collector_id, ptps, RANK() OVER (ORDER BY ptps DESC) AS ptp_rank FROM ptp_counts) SELECT COUNT(*) FROM ranked WHERE ptp_rank <= 4;`, equals: 5 },
        choices: [
          { t: '4 rows', why: '<code>ROW_NUMBER</code> would give 4. With <code>RANK</code>, both people with 26 are number 4.' },
          { t: '5 rows', correct: true, why: 'The ranks are 1, 2, 3, 4, 4, and then 6. Both number 4s stay.' },
          { t: '6 rows', why: 'The one with 24 is number 6, because the tie used up number 5.' },
          { t: 'An error, because a window function cannot be filtered', why: `You can't use a window function in <code>WHERE</code>. But this rank was made in an earlier step, so it works.` }
        ],
        win: 'The top 4 has five people in it.'
      },
      {
        id: '5.9',
        title: 'Running total',
        from: 'Dian, Finance',
        teach: `<p>Put <code>ORDER BY</code> inside <code>OVER</code> and <code>SUM</code> adds up from the first row to this one. That's a [[running total]].</p><p>Rows with the same sort value are added in one go, so sort by something that doesn't repeat.</p>`,
        ex: [
          ['WITH by_date AS (', 'First build a step called by_date'],
          ['  SELECT write_off_date, SUM(outstanding) AS written_off', 'holding each write-off date and the balance written off,'],
          ['  FROM loans', 'from the loans table,'],
          ['  WHERE write_off_date IS NOT NULL', 'for loans that have a write-off date,'],
          ['  GROUP BY write_off_date', 'with one row per date.'],
          [')', 'With that ready,'],
          ['SELECT write_off_date, written_off,', 'show each date and its amount,'],
          ['  SUM(written_off) OVER (ORDER BY write_off_date) AS running_total', 'add everything up to and including that date,'],
          ['FROM by_date', 'read from that step,'],
          ['ORDER BY write_off_date;', 'with the earliest date first.']
        ],
        task: 'Cash received, added up through the year. One row per month: <code>pay_month</code> (like <code>2026-01</code>), <code>cash</code>, and <code>running_total</code>, everything up to that month. Every row in <code>payments</code>, January first.',
        starter: `WITH monthly AS (\n  SELECT strftime('%Y-%m', payment_date) AS pay_month,\n    SUM(amount) AS cash\n  FROM payments\n  GROUP BY pay_month\n)\nSELECT pay_month, cash,\n  SUM(cash) OVER (____ BY ____) AS running_total\nFROM monthly\nORDER BY pay_month;`,
        fill: ['ORDER', 'pay_month'],
        solution: `WITH monthly AS (
  SELECT strftime('%Y-%m', payment_date) AS pay_month,
    SUM(amount) AS cash
  FROM payments
  GROUP BY pay_month
)
SELECT pay_month, cash,
  SUM(cash) OVER (ORDER BY pay_month) AS running_total
FROM monthly
ORDER BY pay_month;`,
        ordered: 'pay_month',
        altSolutions: [
          `SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash,
  SUM(SUM(amount)) OVER (ORDER BY strftime('%Y-%m', payment_date)) AS running_total
FROM payments
GROUP BY pay_month
ORDER BY pay_month;`,
          `WITH monthly AS (
  SELECT substr(payment_date, 1, 7) AS pay_month, SUM(amount) AS cash
  FROM payments
  GROUP BY pay_month
)
SELECT pay_month, cash,
  SUM(cash) OVER (ORDER BY pay_month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
FROM monthly
ORDER BY pay_month;`
        ],
        wrong: [
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, SUM(cash) OVER () AS running_total FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, SUM(cash) OVER (ORDER BY pay_month DESC) AS running_total FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, SUM(cash) OVER (PARTITION BY pay_month) AS running_total FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments WHERE amount > 0 GROUP BY pay_month) SELECT pay_month, cash, SUM(cash) OVER (ORDER BY pay_month) AS running_total FROM monthly ORDER BY pay_month;`
        ],
        traps: [
          { re: /\bamount\s*(>|>=|<>|!=)/i, msg: 'Dian wants every row in <code>payments</code>. Take out the filter on <code>amount</code>.' },
          { re: /OVER\s*\(\s*\)/i, msg: 'Empty brackets give the full total on every row. Put <code>ORDER BY</code> inside.' },
          { re: /OVER\s*\(\s*ORDER\s+BY\s+[^)]*DESC/i, msg: '<code>DESC</code> starts adding from the last month. Take it out.' },
          { re: /OVER\s*\(\s*PARTITION\s+BY\s+pay_month/i, msg: '<code>PARTITION BY</code> starts again every month, so nothing adds up. Use <code>ORDER BY</code>.' }
        ],
        requires: [{ re: /\bOVER\b/i, msg: 'The numbers are right. Now do it with <code>SUM(...) OVER (ORDER BY ...)</code>.' }],
        hints: ['The sum has to grow month by month, so the window needs an order.', 'First blank: the word that comes before <code>BY</code> when you sort. Second blank: the month column.', '<code>SUM(cash) OVER (ORDER BY pay_month) AS running_total</code>'],
        win: `6.4 billion by the end of October. That's what I have too.`,
        pattern: { sql: `SELECT period, amount,\n  SUM(amount) OVER (ORDER BY period) AS running_total\nFROM table_name\nORDER BY period;`, note: 'Running total' },
      },
      {
        id: '5.10',
        title: 'Moving average',
        from: 'Dian, Finance',
        teach: `<p>A [[moving average]] takes this month and a few before it. The [[frame]] says how many: <code>ROWS BETWEEN 1 PRECEDING AND CURRENT ROW</code> is this row and the one above. The first rows average what's there.</p>`,
        ex: [
          ['WITH monthly AS (', 'First build a step called monthly'],
          [`  SELECT strftime('%Y-%m', activity_date) AS act_month,`, 'holding each month'],
          ['    COUNT(*) AS activities', 'and its number of activities'],
          ['  FROM collection_activities', 'from the collection_activities table,'],
          ['  GROUP BY act_month', 'with one row per month.'],
          [')', 'With that ready,'],
          ['SELECT act_month, activities,', 'show each month and its count,'],
          ['  AVG(activities) OVER (', 'add an average'],
          ['    ORDER BY act_month', 'going through the months in order,'],
          ['    ROWS BETWEEN 1 PRECEDING AND CURRENT ROW', 'covering the month before and this month,'],
          ['  ) AS moving_avg_2m', 'and name it moving_avg_2m,'],
          ['FROM monthly', 'read from that step,'],
          ['ORDER BY act_month;', 'with the earliest month first.']
        ],
        task: 'The cash goes up and down and my boss wants a calm line. <code>pay_month</code>, <code>cash</code> and <code>moving_avg_3m</code>, the average of this month and the two before, in whole rupiah. Every row in <code>payments</code>, January first.',
        starter: `WITH monthly AS (
  SELECT strftime('%Y-%m', payment_date) AS pay_month,
    SUM(amount) AS cash
  FROM payments
  GROUP BY pay_month
)
SELECT pay_month, cash,
  -- add moving_avg_3m here
FROM monthly
ORDER BY pay_month;`,
        solution: `WITH monthly AS (
  SELECT strftime('%Y-%m', payment_date) AS pay_month,
    SUM(amount) AS cash
  FROM payments
  GROUP BY pay_month
)
SELECT pay_month, cash,
  ROUND(AVG(cash) OVER (
    ORDER BY pay_month
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
  ), 0) AS moving_avg_3m
FROM monthly
ORDER BY pay_month;`,
        ordered: 'pay_month',
        altSolutions: [
          `WITH monthly AS (
  SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash
  FROM payments
  GROUP BY pay_month
)
SELECT pay_month, cash,
  ROUND(AVG(cash) OVER (ORDER BY pay_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3m
FROM monthly
ORDER BY pay_month;`,
          `WITH monthly AS (
  SELECT substr(payment_date, 1, 7) AS pay_month, SUM(amount) AS cash
  FROM payments
  GROUP BY pay_month
)
SELECT pay_month, cash,
  ROUND(AVG(cash) OVER (ORDER BY pay_month ROWS 2 PRECEDING), 0) AS moving_avg_3m
FROM monthly
ORDER BY pay_month;`
        ],
        wrong: [
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, ROUND(AVG(cash) OVER (ORDER BY pay_month ROWS BETWEEN 3 PRECEDING AND CURRENT ROW)) AS moving_avg_3m FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, ROUND(AVG(cash) OVER (ORDER BY pay_month)) AS moving_avg_3m FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, ROUND(AVG(cash) OVER (ORDER BY pay_month ROWS BETWEEN 1 PRECEDING AND CURRENT ROW)) AS moving_avg_3m FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, ROUND(SUM(cash) OVER (ORDER BY pay_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3m FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments GROUP BY pay_month) SELECT pay_month, cash, ROUND(AVG(cash) OVER (ORDER BY pay_month ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING), 0) AS moving_avg_3m FROM monthly ORDER BY pay_month;`,
          `WITH monthly AS (SELECT strftime('%Y-%m', payment_date) AS pay_month, SUM(amount) AS cash FROM payments WHERE amount > 0 GROUP BY pay_month) SELECT pay_month, cash, ROUND(AVG(cash) OVER (ORDER BY pay_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0) AS moving_avg_3m FROM monthly ORDER BY pay_month;`
        ],
        traps: [
          { re: /\bamount\s*(>|>=|<>|!=)/i, msg: 'Dian wants every row in <code>payments</code>. Take out the filter on <code>amount</code>.' },
          { re: /\bFOLLOWING\b/i, msg: '<code>FOLLOWING</code> takes months that come later. You need this month and the two before.' },
          { re: /ROUND\s*\(\s*AVG\s*\(\s*\w+\s*\)\s*(,\s*\d+\s*)?\)\s*OVER/i, msg: '<code>OVER</code> belongs to <code>AVG</code>, so it goes inside <code>ROUND</code>: <code>ROUND(AVG(cash) OVER (...), 0)</code>.' },
          { re: /\b3\s+PRECEDING/i, msg: 'Three before plus this one is 4 months. Write <code>2 PRECEDING</code>.' },
          { re: /\b1\s+PRECEDING\s+AND\s+CURRENT/i, msg: 'One before plus this one is 2 months. Write <code>2 PRECEDING</code>.' },
          { re: /AVG\s*\(\s*cash\s*\)\s*OVER\s*\(\s*ORDER\s+BY\s+pay_month\s*\)/i, msg: 'Without a frame this averages every month so far. Add <code>ROWS BETWEEN 2 PRECEDING AND CURRENT ROW</code>.' },
          { re: /\bSUM\s*\(\s*cash\s*\)\s*OVER/i, msg: 'This adds the three months up. Use <code>AVG</code>.' }
        ],
        hints: ['The frame covers three rows, and this row is one of them.', '<code>AVG(cash) OVER (...)</code>, with <code>ORDER BY pay_month</code> and the frame in the brackets, and <code>ROUND(..., 0)</code> around it all.', '<code>ROUND(AVG(cash) OVER (ORDER BY pay_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0) AS moving_avg_3m</code>'],
        win: 'Much calmer. Same money, but now nobody will ask questions.',
        pattern: { sql: `SELECT period, amount,\n  AVG(amount) OVER (\n    ORDER BY period\n    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW\n  ) AS moving_avg\nFROM table_name;`, note: 'Moving average over 3 rows' },
      },
      {
        id: '5.11',
        title: 'Compare with last month: LAG',
        from: 'Citra, Head of Collection',
        teach: '<p><code>LAG(column)</code> takes the value from the row before. The <code>ORDER BY</code> inside <code>OVER</code> decides which row that is. The first row has nothing before it, so it gets [[NULL]].</p>',
        ex: [
          ['WITH monthly AS (', 'First build a step called monthly'],
          [`  SELECT strftime('%Y-%m', payment_date) AS pay_month,`, 'holding each month'],
          ['    SUM(amount) AS collector_cash', 'and the cash received'],
          ['  FROM payments', 'from the payments table,'],
          [`  WHERE channel = 'Collector'`, 'through the Collector channel only,'],
          ['  GROUP BY pay_month', 'with one row per month.'],
          [')', 'With that ready,'],
          ['SELECT pay_month, collector_cash,', 'show each month and its cash,'],
          ['  collector_cash - LAG(collector_cash) OVER (ORDER BY pay_month) AS change', 'subtract the month before to get the change,'],
          ['FROM monthly', 'read from that step,'],
          ['ORDER BY pay_month;', 'with the earliest month first.']
        ],
        task: 'Is our NPL going up or down? Per <code>snapshot_month</code>, earliest first: <code>npl_balance</code>, the <code>outstanding</code> on Kol 3 or worse in that snapshot, and <code>change_from_prior</code>, this month minus last month. Leave out loans that are Written Off in <code>loans</code>. January is NULL.',
        starter: `WITH monthly AS (
  SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance
  FROM loan_snapshots s
  JOIN loans l
    ON l.loan_id = s.loan_id
  WHERE s.collectibility >= 3
    AND l.status <> 'Written Off'
  GROUP BY s.snapshot_month
)
SELECT snapshot_month, npl_balance,
  -- add change_from_prior here
FROM monthly
ORDER BY snapshot_month;`,
        solution: `WITH monthly AS (
  SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance
  FROM loan_snapshots s
  JOIN loans l
    ON l.loan_id = s.loan_id
  WHERE s.collectibility >= 3
    AND l.status <> 'Written Off'
  GROUP BY s.snapshot_month
)
SELECT snapshot_month, npl_balance,
  npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior
FROM monthly
ORDER BY snapshot_month;`,
        ordered: 'snapshot_month',
        altSolutions: [
          `SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance,
  SUM(s.outstanding) - LAG(SUM(s.outstanding)) OVER (ORDER BY s.snapshot_month) AS change_from_prior
FROM loan_snapshots s
JOIN loans l ON l.loan_id = s.loan_id
WHERE s.collectibility >= 3 AND l.status <> 'Written Off'
GROUP BY s.snapshot_month
ORDER BY s.snapshot_month;`,
          `WITH monthly AS (
  SELECT snapshot_month, SUM(outstanding) AS npl_balance
  FROM loan_snapshots
  WHERE collectibility IN (3, 4, 5)
    AND loan_id NOT IN (SELECT loan_id FROM loans WHERE status = 'Written Off')
  GROUP BY snapshot_month
)
SELECT snapshot_month, npl_balance,
  npl_balance - LAG(npl_balance, 1) OVER (ORDER BY snapshot_month) AS change_from_prior
FROM monthly
ORDER BY snapshot_month;`
        ],
        wrong: [
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, LAG(npl_balance) OVER (ORDER BY snapshot_month) - npl_balance AS change_from_prior FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month DESC) AS change_from_prior FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s WHERE s.collectibility >= 3 GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, COALESCE(npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month), 0) AS change_from_prior FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LEAD(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior FROM monthly ORDER BY snapshot_month;`
        ],
        traps: [
          { re: /LAG\s*\([^)]*\)\s*OVER\s*\([^)]*\)\s*-\s*\w*npl_balance/i, msg: `The wrong way round. It's this month minus last month, so a rise is a positive number.` },
          { re: /OVER\s*\(\s*ORDER\s+BY\s+[^)]*DESC/i, msg: 'With <code>DESC</code>, <code>LAG</code> reads the month after. Take it out.' },
          { re: /COALESCE/i, msg: 'January has no month before it, so NULL is right. A 0 would say nothing changed.' },
          { re: /\bLEAD\s*\(/i, msg: '<code>LEAD</code> reads the next month. For the one before, use <code>LAG</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'Snapshots have no status. Join to <code>loans</code> and leave out the written-off ones.' }
        ],
        requires: [{ re: /\bLAG\b/i, msg: 'The numbers are right. Now get the change with <code>LAG</code>.' }],
        hints: ['The function that looks one row back is <code>LAG</code>.', `This month's <code>npl_balance</code> minus the one from the row before, in order of <code>snapshot_month</code>.`, '<code>npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior</code>'],
        win: 'Minus 612 million in October? Nobody told me. Find out why.',
        pattern: { sql: `SELECT period, amount,\n  amount - LAG(amount) OVER (ORDER BY period) AS change\nFROM table_name\nORDER BY period;`, note: 'Change from the prior period' },
      },
      {
        id: '5.12',
        title: 'Look ahead: LEAD',
        from: 'Budi, Field Collection lead',
        teach: `<p><code>LEAD</code> takes the value from the next row. The last row has nothing after it, so it gets NULL.</p><p>Sort by the date, not by the ID. IDs don't always follow the dates.</p>`,
        ex: [
          ['SELECT payment_date, amount,', 'Show each payment\'s date and amount,'],
          ['  LEAD(payment_date) OVER (ORDER BY payment_date) AS next_payment_date', 'bring in the date of the next payment,'],
          ['FROM payments', 'from the payments table,'],
          ['WHERE loan_id = 1', 'for loan 1 only,'],
          ['ORDER BY payment_date;', 'with the earliest payment first.']
        ],
        task: 'What happened with loan 395? Every activity on it: <code>activity_date</code>, <code>activity_type</code> and <code>next_activity_date</code>, the date of the one after. Earliest first, NULL for the last.',
        starter: `SELECT activity_date, activity_type,\n  ____(activity_date) OVER (ORDER BY ____) AS next_activity_date\nFROM collection_activities\nWHERE loan_id = 395\nORDER BY activity_date;`,
        fill: ['LEAD', 'activity_date'],
        solution: `SELECT activity_date, activity_type,
  LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date
FROM collection_activities
WHERE loan_id = 395
ORDER BY activity_date;`,
        ordered: 'activity_date',
        altSolutions: [
          `SELECT activity_date, activity_type,
  LEAD(activity_date, 1) OVER (PARTITION BY loan_id ORDER BY activity_date) AS next_activity_date
FROM collection_activities
WHERE loan_id = 395
ORDER BY activity_date;`
        ],
        wrong: [
          `SELECT activity_date, activity_type, LAG(activity_date) OVER (ORDER BY activity_date) AS next_activity_date FROM collection_activities WHERE loan_id = 395 ORDER BY activity_date;`,
          `SELECT activity_date, activity_type, LEAD(activity_date) OVER (ORDER BY activity_id) AS next_activity_date FROM collection_activities WHERE loan_id = 395 ORDER BY activity_date;`,
          `SELECT activity_date, activity_type, LEAD(activity_date) OVER (ORDER BY activity_date DESC) AS next_activity_date FROM collection_activities WHERE loan_id = 395 ORDER BY activity_date;`,
          `SELECT activity_date, activity_type, LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date FROM collection_activities ORDER BY activity_date;`,
          `SELECT activity_date, activity_type, (SELECT MIN(x.activity_date) FROM collection_activities x WHERE x.loan_id = 395 AND x.activity_date > a.activity_date) AS next_activity_date FROM collection_activities a WHERE loan_id = 395 ORDER BY activity_date;`
        ],
        traps: [
          { re: /\bLAG\s*\(/i, msg: '<code>LAG</code> looks back. For the next activity, use <code>LEAD</code>.' },
          { re: /OVER\s*\(\s*(PARTITION\s+BY\s+\w+\s+)?ORDER\s+BY\s+activity_id/i, msg: `On this loan the IDs don't follow the dates. Order by <code>activity_date</code>.` },
          { re: /OVER\s*\([^)]*DESC/i, msg: 'With <code>DESC</code>, the next row is the earlier date. Take it out.' },
          { re: /^(?![\s\S]*\b395\b)/i, msg: 'Budi asked about one loan. Keep <code>WHERE loan_id = 395</code>.' }
        ],
        requires: [{ re: /\bLEAD\s*\(/i, msg: 'The dates are right. Now get <code>next_activity_date</code> with <code>LEAD</code>.' }],
        hints: ['First blank: the function that looks one row ahead.', 'Second blank: the rows have to be in order of the date.', '<code>LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date</code>'],
        win: 'Nothing between February and June. How long is that in days?',
        pattern: { sql: `SELECT event_date,\n  LEAD(event_date) OVER (ORDER BY event_date) AS next_date\nFROM table_name\nORDER BY event_date;`, note: 'Bring in the next row\'s value' }
      },
      {
        id: '5.13',
        title: 'Days between dates',
        from: 'Budi, Field Collection lead',
        teach: `<p>Dates are text here, so you can't subtract them. <code>julianday()</code> turns a date into a day number. Put the later date first and the result is positive.</p>`,
        other: 'PostgreSQL, Oracle: <code>later - earlier</code>. SQL Server: <code>DATEDIFF(day, earlier, later)</code>. MySQL: <code>DATEDIFF(later, earlier)</code>. BigQuery: <code>DATE_DIFF(later, earlier, DAY)</code>.',
        ex: [
          ['SELECT loan_id, disbursed_date,', 'Show each loan and the day its money went out,'],
          [`  julianday('2026-10-31') - julianday(disbursed_date) AS days_since_disbursed`, 'work out the days from then to 2026-10-31, the last day in this data,'],
          ['FROM loans', 'from the loans table,'],
          ['ORDER BY loan_id', 'in loan ID order,'],
          ['LIMIT 5;', 'and stop after 5 rows.']
        ],
        task: 'Same loan. <code>activity_date</code>, <code>next_activity_date</code> and <code>gap_days</code>, the days between the two. Earliest first, NULL for the last one.',
        starter: `WITH timeline AS (
  SELECT activity_date,
    LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date
  FROM collection_activities
  WHERE loan_id = 395
)
SELECT activity_date, next_activity_date,
  -- add gap_days here
FROM timeline
ORDER BY activity_date;`,
        solution: `WITH timeline AS (
  SELECT activity_date,
    LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date
  FROM collection_activities
  WHERE loan_id = 395
)
SELECT activity_date, next_activity_date,
  julianday(next_activity_date) - julianday(activity_date) AS gap_days
FROM timeline
ORDER BY activity_date;`,
        ordered: 'activity_date',
        altSolutions: [
          `SELECT activity_date,
  LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date,
  julianday(LEAD(activity_date) OVER (ORDER BY activity_date)) - julianday(activity_date) AS gap_days
FROM collection_activities
WHERE loan_id = 395
ORDER BY activity_date;`
        ],
        wrong: [
          `WITH timeline AS (SELECT activity_date, LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date FROM collection_activities WHERE loan_id = 395) SELECT activity_date, next_activity_date, next_activity_date - activity_date AS gap_days FROM timeline ORDER BY activity_date;`,
          `WITH timeline AS (SELECT activity_date, LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date FROM collection_activities WHERE loan_id = 395) SELECT activity_date, next_activity_date, julianday(activity_date) - julianday(next_activity_date) AS gap_days FROM timeline ORDER BY activity_date;`,
          `WITH timeline AS (SELECT activity_date, LEAD(activity_date) OVER (ORDER BY activity_date) AS next_activity_date FROM collection_activities WHERE loan_id = 395) SELECT activity_date, next_activity_date, strftime('%j', next_activity_date) - strftime('%j', activity_date) AS gap_days FROM timeline ORDER BY activity_date;`
        ],
        traps: [
          { re: /^(?![\s\S]*julianday)/i, msg: `Dates are text, so a minus between them doesn't give days. Put <code>julianday()</code> around each one.` },
          { re: /julianday\(\s*activity_date\s*\)\s*-\s*julianday\(\s*next_activity_date/i, msg: 'The later date goes first, or the days come out negative.' }
        ],
        requires: [{ re: /\bjulianday\s*\(/i, msg: 'The days are right. Now do it with <code>julianday()</code>.' }],
        hints: ['Turn both dates into day numbers first.', '<code>julianday</code> on each date, later one first, with a minus between them.', '<code>julianday(next_activity_date) - julianday(activity_date) AS gap_days</code>'],
        win: '97 days between an SMS and a letter. And nobody called.',
        pattern: { sql: `julianday(later_date) - julianday(earlier_date) AS days_between`, note: 'Days between two dates' },
      },
      {
        id: '5.14',
        title: 'Find the long gaps',
        from: 'Budi, Field Collection lead',
        teach: '<p><code>PARTITION BY</code> keeps <code>LEAD</code> inside one loan. Without it, the last activity of a loan takes the first date of the next loan.</p><p>Get the next date in a CTE. The gap and the filter come in the query below it.</p>',
        other: `SQLite accepts <code>WHERE gap_days &gt; 30</code>. Other databases don't know that name in <code>WHERE</code>, so repeat the subtraction there.`,
        ex: [
          ['SELECT loan_id, payment_date,', 'Show each payment\'s loan and date,'],
          ['  LEAD(payment_date) OVER (PARTITION BY loan_id ORDER BY payment_date) AS next_payment_date', 'bring in the next payment date on the same loan,'],
          ['FROM payments', 'from the payments table,'],
          ['WHERE loan_id IN (2, 13)', 'for these two loans only,'],
          ['ORDER BY loan_id, payment_date;', 'sorted by loan and then by date.']
        ],
        task: `Now all the bad ones. For Kol 5 loans that aren't written off, every gap of more than 30 days between one activity and the next on the same loan. <code>loan_id</code>, <code>activity_date</code>, <code>next_activity_date</code>, <code>gap_days</code>, biggest gap first.`,
        starter: `WITH timeline AS (\n  SELECT a.loan_id, a.activity_date,\n    -- add next_activity_date here, restarting for each loan\n  FROM collection_activities a\n  JOIN loans l ON l.loan_id = a.loan_id\n  WHERE l.collectibility = 5\n    AND l.status <> 'Written Off'\n)\nSELECT loan_id, activity_date, next_activity_date,\n  -- add gap_days here\nFROM timeline\n-- keep only gaps of more than 30 days\nORDER BY gap_days DESC;`,
        solution: `WITH timeline AS (
  SELECT a.loan_id, a.activity_date,
    LEAD(a.activity_date) OVER (
      PARTITION BY a.loan_id
      ORDER BY a.activity_date
    ) AS next_activity_date
  FROM collection_activities a
  JOIN loans l
    ON l.loan_id = a.loan_id
  WHERE l.collectibility = 5
    AND l.status <> 'Written Off'
)
SELECT loan_id, activity_date, next_activity_date,
  julianday(next_activity_date) - julianday(activity_date) AS gap_days
FROM timeline
WHERE julianday(next_activity_date) - julianday(activity_date) > 30
ORDER BY gap_days DESC;`,
        ordered: 'gap_days',
        altSolutions: [
          `WITH timeline AS (
  SELECT a.loan_id, a.activity_date,
    LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS next_activity_date
  FROM collection_activities a
  WHERE a.loan_id IN (SELECT loan_id FROM loans WHERE collectibility = 5 AND status <> 'Written Off')
),
gaps AS (
  SELECT loan_id, activity_date, next_activity_date,
    CAST(julianday(next_activity_date) - julianday(activity_date) AS INTEGER) AS gap_days
  FROM timeline
)
SELECT loan_id, activity_date, next_activity_date, gap_days
FROM gaps
WHERE gap_days > 30
ORDER BY gap_days DESC;`,
          `WITH timeline AS (
  SELECT a.loan_id, a.activity_date,
    LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS next_activity_date
  FROM collection_activities a
  JOIN loans l ON l.loan_id = a.loan_id
  WHERE l.collectibility = 5 AND l.status <> 'Written Off'
)
SELECT loan_id, activity_date, next_activity_date,
  julianday(next_activity_date) - julianday(activity_date) AS gap_days
FROM timeline
WHERE gap_days > 30
ORDER BY gap_days DESC;`
        ],
        wrong: [
          `WITH timeline AS (SELECT a.loan_id, a.activity_date, LEAD(a.activity_date) OVER (ORDER BY a.activity_date) AS next_activity_date FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off') SELECT loan_id, activity_date, next_activity_date, julianday(next_activity_date) - julianday(activity_date) AS gap_days FROM timeline WHERE julianday(next_activity_date) - julianday(activity_date) > 30 ORDER BY gap_days DESC;`,
          `WITH timeline AS (SELECT a.loan_id, a.activity_date, LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS next_activity_date FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off') SELECT loan_id, activity_date, next_activity_date, next_activity_date - activity_date AS gap_days FROM timeline WHERE next_activity_date - activity_date > 30 ORDER BY gap_days DESC;`,
          `WITH timeline AS (SELECT a.loan_id, a.activity_date, LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS next_activity_date FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off') SELECT loan_id, activity_date, next_activity_date, julianday(next_activity_date) - julianday(activity_date) AS gap_days FROM timeline WHERE julianday(next_activity_date) - julianday(activity_date) >= 30 ORDER BY gap_days DESC;`,
          `WITH timeline AS (SELECT a.loan_id, a.activity_date, LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS next_activity_date FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5) SELECT loan_id, activity_date, next_activity_date, julianday(next_activity_date) - julianday(activity_date) AS gap_days FROM timeline WHERE julianday(next_activity_date) - julianday(activity_date) > 30 ORDER BY gap_days DESC;`,
          `WITH timeline AS (SELECT a.loan_id, a.activity_date, LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS next_activity_date FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off') SELECT loan_id, activity_date, next_activity_date, julianday(activity_date) - julianday(next_activity_date) AS gap_days FROM timeline WHERE julianday(activity_date) - julianday(next_activity_date) < -30 ORDER BY gap_days DESC;`,
          `WITH timeline AS (SELECT a.loan_id, a.activity_date, LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS n FROM collection_activities a JOIN loans l ON l.loan_id = a.loan_id WHERE l.collectibility = 5 AND l.status <> 'Written Off') SELECT loan_id, n AS activity_date, activity_date AS next_activity_date, julianday(n) - julianday(activity_date) AS gap_days FROM timeline WHERE julianday(n) - julianday(activity_date) > 30 ORDER BY gap_days DESC;`
        ],
        traps: [
          { re: /AS\s+next_activity_date\s*,[^()]*julianday\s*\(\s*next_activity_date/i, msg: 'Make <code>next_activity_date</code> in the first step, and do the gap in the second.' },
          { re: /^(?![\s\S]*julianday)/i, msg: `Dates are text, so a minus between them doesn't give days. Put <code>julianday()</code> around each one.` },
          { re: /^(?![\s\S]*PARTITION\s+BY)/i, msg: 'Without <code>PARTITION BY</code>, the next row can be another loan. Start again for each loan.' },
          { re: />=\s*30\b/, msg: 'More than 30 days, so 30 itself stays out. Use <code>&gt; 30</code>.' },
          { re: /julianday\(\s*(a\.)?activity_date\s*\)\s*-\s*julianday\(\s*(a\.)?next_activity_date/i, msg: 'The later date goes first, or the days come out negative.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'No written-off loans. Filter on <code>status</code> as well as Kol.' }
        ],
        requires: [
          { re: /^(?![\s\S]*\bactivity_date\s+AS\s+next_activity_date\b)/i, msg: 'The dates are right, the names are swapped. <code>activity_date</code> is the earlier one, <code>next_activity_date</code> comes from <code>LEAD</code>.' }
        ],
        hints: ['The first step needs <code>LEAD</code>, starting again for each loan. The second needs the subtraction from 5.13.', '<code>LEAD(a.activity_date) OVER (PARTITION BY a.loan_id ORDER BY a.activity_date) AS next_activity_date</code>', '<code>julianday(next_activity_date) - julianday(activity_date) AS gap_days</code>, and the same subtraction again in <code>WHERE</code>, with <code>&gt; 30</code>.'],
        win: 'Loan 360 heard nothing from us for 54 days. I need coffee.',
        pattern: { sql: `WITH timeline AS (\n  SELECT id, event_date,\n    LEAD(event_date) OVER (\n      PARTITION BY id\n      ORDER BY event_date\n    ) AS next_date\n  FROM table_name\n)\nSELECT id, event_date, next_date,\n  julianday(next_date) - julianday(event_date) AS gap_days\nFROM timeline\nWHERE julianday(next_date) - julianday(event_date) > 30;`, note: 'Find long gaps between events, per group' },
      },
      {
        id: '5.15',
        title: 'Equal-sized groups: NTILE',
        from: 'Dimas, Portfolio Analyst',
        teach: '<p><code>NTILE(4)</code> sorts the rows and cuts them into 4 groups with the same number of rows, give or take one. Each group is a [[quartile]]. The money in them can be very different.</p>',
        ex: [
          [`SELECT payment_id, amount,`, `Show each payment's ID and amount,`],
          [`  NTILE(3) OVER (ORDER BY amount DESC) AS size_group`, `and cut them into 3 groups, largest payments in group 1,`],
          [`FROM payments`, `from the payments table,`],
          [`WHERE channel = 'Collector'`, `for the Collector channel only,`],
          [`  AND payment_date BETWEEN '2026-10-01' AND '2026-10-31'`, `in October,`],
          [`ORDER BY amount DESC;`, `with the largest payment first.`]
        ],
        task: 'How much of the late money is in the biggest loans? <code>dpd</code> above 0, not written off, cut into 4 groups by <code>outstanding</code>, biggest in group 1. One row per group, 1 to 4: <code>size_group</code>, <code>loan_count</code>, <code>smallest</code>, <code>largest</code>, <code>total_outstanding</code>.',
        starter: `WITH sized AS (
  SELECT outstanding,
    -- add size_group here
  FROM loans
  WHERE dpd > 0
    AND status <> 'Written Off'
)
SELECT size_group,
  COUNT(*) AS loan_count,
  MIN(outstanding) AS smallest,
  MAX(outstanding) AS largest,
  SUM(outstanding) AS total_outstanding
FROM sized
GROUP BY size_group
ORDER BY size_group;`,
        solution: `WITH sized AS (
  SELECT outstanding,
    NTILE(4) OVER (ORDER BY outstanding DESC) AS size_group
  FROM loans
  WHERE dpd > 0
    AND status <> 'Written Off'
)
SELECT size_group,
  COUNT(*) AS loan_count,
  MIN(outstanding) AS smallest,
  MAX(outstanding) AS largest,
  SUM(outstanding) AS total_outstanding
FROM sized
GROUP BY size_group
ORDER BY size_group;`,
        ordered: 'size_group',
        wrong: [
          `WITH sized AS (SELECT outstanding, NTILE(4) OVER (ORDER BY outstanding) AS size_group FROM loans WHERE dpd > 0 AND status <> 'Written Off') SELECT size_group, COUNT(*) AS loan_count, MIN(outstanding) AS smallest, MAX(outstanding) AS largest, SUM(outstanding) AS total_outstanding FROM sized GROUP BY size_group ORDER BY size_group;`,
          `WITH sized AS (SELECT outstanding, NTILE(4) OVER (ORDER BY outstanding DESC) AS size_group FROM loans WHERE dpd > 0) SELECT size_group, COUNT(*) AS loan_count, MIN(outstanding) AS smallest, MAX(outstanding) AS largest, SUM(outstanding) AS total_outstanding FROM sized GROUP BY size_group ORDER BY size_group;`,
          `WITH sized AS (SELECT outstanding, NTILE(5) OVER (ORDER BY outstanding DESC) AS size_group FROM loans WHERE dpd > 0 AND status <> 'Written Off') SELECT size_group, COUNT(*) AS loan_count, MIN(outstanding) AS smallest, MAX(outstanding) AS largest, SUM(outstanding) AS total_outstanding FROM sized GROUP BY size_group ORDER BY size_group;`,
          `WITH sized AS (SELECT outstanding, NTILE(4) OVER (ORDER BY dpd DESC) AS size_group FROM loans WHERE dpd > 0 AND status <> 'Written Off') SELECT size_group, COUNT(*) AS loan_count, MIN(outstanding) AS smallest, MAX(outstanding) AS largest, SUM(outstanding) AS total_outstanding FROM sized GROUP BY size_group ORDER BY size_group;`,
          `WITH sized AS (SELECT outstanding, NTILE(4) OVER (ORDER BY outstanding DESC) AS size_group FROM loans WHERE dpd > 0 AND status <> 'Written Off') SELECT size_group, COUNT(*) AS loan_count, MAX(outstanding) AS smallest, MIN(outstanding) AS largest, SUM(outstanding) AS total_outstanding FROM sized GROUP BY size_group ORDER BY size_group;`
        ],
        traps: [
          { re: /NTILE\s*\(\s*4\s*\)\s*OVER\s*\(\s*ORDER\s+BY\s+outstanding\s*(ASC\s*)?\)/i, msg: 'This puts the smallest loans in group 1. Add <code>DESC</code>.' },
          { re: /NTILE\s*\(\s*[^4\s]/i, msg: 'Dimas wants 4 groups. Write <code>NTILE(4)</code>.' },
          { re: /OVER\s*\(\s*ORDER\s+BY\s+dpd/i, msg: 'The groups are by balance, so sort on <code>outstanding</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'No written-off loans. Keep that filter in the first step.' }
        ],
        requires: [
          { re: /\bMIN\s*\(\s*(\w+\.)?outstanding\s*\)\s*(AS\s+)?smallest\b/i, msg: 'The numbers are right, the names are swapped. <code>smallest</code> is <code>MIN(outstanding)</code>.' },
          { re: /\bMAX\s*\(\s*(\w+\.)?outstanding\s*\)\s*(AS\s+)?largest\b/i, msg: 'The numbers are right, the names are swapped. <code>largest</code> is <code>MAX(outstanding)</code>.' }
        ],
        hints: ['<code>NTILE</code> takes the number of groups.', 'Sort by <code>outstanding</code>, biggest first, so group 1 has the biggest loans.', '<code>NTILE(4) OVER (ORDER BY outstanding DESC) AS size_group</code>'],
        win: 'So a quarter of the loans has 70% of the money. Thanks.',
        pattern: { sql: `SELECT col_a, amount,\n  NTILE(4) OVER (ORDER BY amount DESC) AS size_group\nFROM table_name;`, note: 'Split rows into 4 equal-sized groups' }
      },
      {
        id: '5.16',
        title: 'Cut a number out of text',
        from: 'Dimas, Portfolio Analyst',
        teach: `<p><code>substr(snapshot_month, 6, 2)</code> takes 2 characters from position 6, so <code>2026-10</code> gives <code>10</code>. That's still text. <code>CAST(... AS INTEGER)</code> makes it a number.</p>`,
        other: 'SQL Server calls it <code>SUBSTRING</code>. MySQL wants <code>CAST(... AS SIGNED)</code>.',
        ex: [
          [`SELECT DISTINCT substr(disbursed_date, 1, 4) AS year_text,`, `Show each disbursement year as text,`],
          [`  CAST(substr(disbursed_date, 1, 4) AS INTEGER) AS year_no`, `and the same year as a number,`],
          [`FROM loans`, `from the loans table,`],
          [`ORDER BY year_no;`, `oldest first.`]
        ],
        task: 'For my next list I need the month as a number. Every <code>snapshot_month</code> once, with <code>month_no</code>, its last two characters as a whole number. Earliest first.',
        solution: `SELECT DISTINCT snapshot_month,
  CAST(substr(snapshot_month, 6, 2) AS INTEGER) AS month_no
FROM loan_snapshots
ORDER BY snapshot_month;`,
        ordered: 'snapshot_month',
        altSolutions: [
          `SELECT snapshot_month, CAST(substr(snapshot_month, 6, 2) AS INTEGER) AS month_no FROM loan_snapshots GROUP BY snapshot_month ORDER BY snapshot_month;`,
          `SELECT DISTINCT snapshot_month, CAST(substr(snapshot_month, -2) AS INTEGER) AS month_no FROM loan_snapshots ORDER BY snapshot_month;`
        ],
        wrong: [
          `SELECT snapshot_month, CAST(substr(snapshot_month, 6, 2) AS INTEGER) AS month_no FROM loan_snapshots ORDER BY snapshot_month;`,
          `SELECT DISTINCT snapshot_month, CAST(substr(snapshot_month, 5, 2) AS INTEGER) AS month_no FROM loan_snapshots ORDER BY snapshot_month;`,
          `SELECT DISTINCT snapshot_month, substr(snapshot_month, 6, 2) AS month_no FROM loan_snapshots ORDER BY snapshot_month;`
        ],
        traps: [
          { re: /substr\s*\(\s*\w*\.?snapshot_month\s*,\s*5\b/i, msg: 'Position 5 is the dash. The month starts at 6.' },
          { re: /^(?![\s\S]*\b(DISTINCT|GROUP\s+BY)\b)/i, msg: 'Every month has about 500 rows. Add <code>DISTINCT</code> to get it once.' },
          { re: /^(?![\s\S]*\bCAST\b)/i, msg: 'This is still text. Put <code>CAST(... AS INTEGER)</code> around it.' }
        ],
        hints: ['Count the characters in <code>2026-10</code>. The month starts at position 6.', '<code>substr(snapshot_month, 6, 2)</code> cuts it out, <code>CAST(... AS INTEGER)</code> goes around it.', '<code>SELECT DISTINCT snapshot_month, CAST(substr(snapshot_month, 6, 2) AS INTEGER) AS month_no FROM loan_snapshots ORDER BY snapshot_month</code>'],
        win: `1 to 10. Doesn't look like much, but I need it.`,
        pattern: { sql: `SELECT CAST(substr(col_a, 6, 2) AS INTEGER) AS part_no\nFROM table_name;`, note: 'Cut part of a text value and make it a number' }
      },
      {
        id: '5.17',
        type: 'quiz',
        title: 'Spot the run',
        teach: '<p>A loan was late in months 2, 3, 4, 7 and 8. Number those rows 1 to 5 and subtract: 1, 1, 1, 3, 3. Months in a row give the same result. This is called [[gaps and islands]].</p>',
        question: 'This is loan 75, only the months it was late. Look at <code>run_id</code>. How many runs without a break?',
        code: `WITH overdue_months AS (
  SELECT snapshot_month, dpd,
    CAST(substr(snapshot_month, 6, 2) AS INTEGER) AS month_no,
    ROW_NUMBER() OVER (ORDER BY snapshot_month) AS rn
  FROM loan_snapshots
  WHERE loan_id = 75
    AND dpd > 0
)
SELECT snapshot_month, dpd, month_no, rn,
  month_no - rn AS run_id
FROM overdue_months
ORDER BY snapshot_month;`,
        showCodeResult: true,
        check: { sql: `WITH overdue_months AS (SELECT CAST(substr(snapshot_month, 6, 2) AS INTEGER) AS month_no, ROW_NUMBER() OVER (ORDER BY snapshot_month) AS rn FROM loan_snapshots WHERE loan_id = 75 AND dpd > 0) SELECT COUNT(DISTINCT month_no - rn) FROM overdue_months;`, equals: 2 },
        choices: [
          { t: 'One run of 8 months', why: 'There are 8 late months, but June is missing. It was on time then.' },
          { t: 'Two runs of 4 months each', correct: true, why: '<code>run_id</code> is 1 from February to May and 2 from July to October. June is the break.' },
          { t: 'Two runs, one of 5 months and one of 3', why: `Count the rows per <code>run_id</code>. It's four and four.` },
          { t: 'Eight runs, one per month', why: '<code>run_id</code> only changes after a break, so several months share one.' }
        ],
        win: 'Late until May, on time in June, late again since July.'
      },
      {
        id: '5.18',
        title: 'Gaps and islands',
        from: 'Dimas, Portfolio Analyst',
        teach: '<p>The trick from 5.17, for every loan.</p><ul><li>Step 1 numbers the late months per loan.</li><li>Step 2 groups by <code>month_no - rn</code> and counts each run.</li><li>Step 3 takes the longest one.</li></ul><p>For more than one year, use year times 12 plus month.</p>',
        ex: [
          ['WITH overdue_months AS (', 'First build a step called overdue_months'],
          ['  SELECT snapshot_month,', 'holding each month,'],
          ['    CAST(substr(snapshot_month, 6, 2) AS INTEGER) AS month_no,', 'its month as a number,'],
          ['    ROW_NUMBER() OVER (ORDER BY snapshot_month) AS rn', 'and a number 1, 2, 3 for the overdue months,'],
          ['  FROM loan_snapshots', 'from the snapshots table,'],
          ['  WHERE loan_id = 343', 'for loan 343 only,'],
          ['    AND dpd > 0', 'keeping overdue months.'],
          [')', 'With that ready,'],
          ['SELECT month_no - rn AS run_id,', 'label each run,'],
          ['  COUNT(*) AS run_months,', 'count its months,'],
          ['  MIN(snapshot_month) AS first_month,', 'find where it starts'],
          ['  MAX(snapshot_month) AS last_month', 'and where it ends,'],
          ['FROM overdue_months', 'read from that step,'],
          ['GROUP BY month_no - rn;', 'with one row per run.']
        ],
        task: 'Which loans have been late for half a year without a break? Per loan, not written off, the longest run of months with <code>dpd</code> above 0. Only 6 months or more. <code>loan_id</code> and <code>longest_run</code>, longest first.',
        starter: `-- Step 1: overdue months, numbered per loan\nWITH overdue_months AS (\n  SELECT s.loan_id,\n    CAST(substr(s.snapshot_month, 6, 2) AS INTEGER) AS month_no,\n    ROW_NUMBER() OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS rn\n  FROM loan_snapshots s\n  JOIN loans l ON l.loan_id = s.loan_id\n  WHERE s.dpd > 0\n    AND l.status <> 'Written Off'\n),\n-- Step 2: one row per unbroken run\nruns AS (\n  SELECT loan_id, COUNT(*) AS run_months\n  FROM overdue_months\n  GROUP BY loan_id, ____\n)\n-- Step 3: the longest run per loan\nSELECT loan_id, ____(run_months) AS longest_run\nFROM runs\nGROUP BY loan_id\nHAVING ____ >= 6\nORDER BY longest_run DESC;`,
        fill: ['month_no - rn', 'MAX', 'MAX(run_months)'],
        solution: `WITH overdue_months AS (
  SELECT s.loan_id,
    CAST(substr(s.snapshot_month, 6, 2) AS INTEGER) AS month_no,
    ROW_NUMBER() OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS rn
  FROM loan_snapshots s
  JOIN loans l
    ON l.loan_id = s.loan_id
  WHERE s.dpd > 0
    AND l.status <> 'Written Off'
),
runs AS (
  SELECT loan_id, COUNT(*) AS run_months
  FROM overdue_months
  GROUP BY loan_id, month_no - rn
)
SELECT loan_id, MAX(run_months) AS longest_run
FROM runs
GROUP BY loan_id
HAVING MAX(run_months) >= 6
ORDER BY longest_run DESC;`,
        ordered: 'longest_run',
        altSolutions: [
          `WITH numbered AS (
  SELECT s.loan_id, s.dpd,
    ROW_NUMBER() OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS r1,
    ROW_NUMBER() OVER (PARTITION BY s.loan_id, s.dpd > 0 ORDER BY s.snapshot_month) AS r2
  FROM loan_snapshots s
  JOIN loans l ON l.loan_id = s.loan_id
  WHERE l.status <> 'Written Off'
),
runs AS (
  SELECT loan_id, COUNT(*) AS run_months
  FROM numbered
  WHERE dpd > 0
  GROUP BY loan_id, r1 - r2
)
SELECT loan_id, MAX(run_months) AS longest_run
FROM runs
GROUP BY loan_id
HAVING MAX(run_months) >= 6
ORDER BY longest_run DESC;`
        ],
        wrong: [
          `SELECT s.loan_id, COUNT(*) AS longest_run FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.dpd > 0 AND l.status <> 'Written Off' GROUP BY s.loan_id HAVING COUNT(*) >= 6 ORDER BY longest_run DESC;`,
          `WITH overdue_months AS (SELECT s.loan_id, CAST(substr(s.snapshot_month, 6, 2) AS INTEGER) AS month_no, ROW_NUMBER() OVER (ORDER BY s.snapshot_month) AS rn FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.dpd > 0 AND l.status <> 'Written Off'), runs AS (SELECT loan_id, COUNT(*) AS run_months FROM overdue_months GROUP BY loan_id, month_no - rn) SELECT loan_id, MAX(run_months) AS longest_run FROM runs GROUP BY loan_id HAVING MAX(run_months) >= 6 ORDER BY longest_run DESC;`,
          `WITH overdue_months AS (SELECT s.loan_id, CAST(substr(s.snapshot_month, 6, 2) AS INTEGER) AS month_no, ROW_NUMBER() OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS rn FROM loan_snapshots s WHERE s.dpd > 0), runs AS (SELECT loan_id, COUNT(*) AS run_months FROM overdue_months GROUP BY loan_id, month_no - rn) SELECT loan_id, MAX(run_months) AS longest_run FROM runs GROUP BY loan_id HAVING MAX(run_months) >= 6 ORDER BY longest_run DESC;`,
          `WITH overdue_months AS (SELECT s.loan_id, CAST(substr(s.snapshot_month, 6, 2) AS INTEGER) AS month_no, ROW_NUMBER() OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS rn FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.dpd > 0 AND l.status <> 'Written Off'), runs AS (SELECT loan_id, COUNT(*) AS run_months FROM overdue_months GROUP BY loan_id) SELECT loan_id, MAX(run_months) AS longest_run FROM runs GROUP BY loan_id HAVING MAX(run_months) >= 6 ORDER BY longest_run DESC;`,
          `WITH overdue_months AS (SELECT s.loan_id, CAST(substr(s.snapshot_month, 6, 2) AS INTEGER) AS month_no, ROW_NUMBER() OVER (PARTITION BY s.loan_id ORDER BY s.snapshot_month) AS rn FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.dpd > 0 AND l.status <> 'Written Off'), runs AS (SELECT loan_id, COUNT(*) AS run_months FROM overdue_months GROUP BY loan_id, month_no - rn) SELECT loan_id, SUM(run_months) AS longest_run FROM runs GROUP BY loan_id HAVING SUM(run_months) >= 6 ORDER BY longest_run DESC;`
        ],
        traps: [
          { re: /GROUP\s+BY\s+loan_id\s*,\s*run_id/i, msg: `There's no <code>run_id</code> in this query. Write <code>month_no - rn</code>.` },
          { re: /^(?![\s\S]*(month_no\s*-\s*rn|r1\s*-\s*r2))/i, msg: 'This counts all late months together. Group by <code>month_no - rn</code> too, so each run stays separate.' },
          { re: /SUM\s*\(\s*run_months\s*\)/i, msg: '<code>SUM</code> adds the runs together. For the longest one, use <code>MAX</code>.' },
          { re: /ROW_NUMBER\s*\(\s*\)\s*OVER\s*\(\s*ORDER/i, msg: 'The numbers have to start again for each loan. Add <code>PARTITION BY s.loan_id</code> inside <code>OVER</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'No written-off loans. Keep the join to <code>loans</code> and its filter.' }
        ],
        hints: [`The first blank is the subtraction from 5.17. There's no <code>run_id</code> here, so write it out.`, 'Step 3 wants the longest run, and <code>HAVING</code> tests that same value.', '<code>month_no - rn</code>, <code>MAX</code> and <code>MAX(run_months)</code>'],
        win: '43. And eleven of them were late every month so far.',
        pattern: { sql: `WITH numbered AS (\n  SELECT id, period_no,\n    ROW_NUMBER() OVER (PARTITION BY id ORDER BY period_no) AS rn\n  FROM table_name\n  WHERE flag = 1\n)\nSELECT id, period_no - rn AS run_id, COUNT(*) AS run_length\nFROM numbered\nGROUP BY id, period_no - rn;`, note: 'Gaps and islands: measure unbroken runs' },
      },
      {
        id: '5.19',
        title: 'Checkpoint: monthly NPL trend',
        from: 'Citra, Head of Collection',
        checkpoint: true,
        teach: '<p>Empty editor. First one row per month with the balance. Then add one column at a time and run it after each.</p>',
        task: 'NPL per month. Kol 3 or worse in the snapshot, not Written Off in <code>loans</code>, earliest first:<ul><li><code>snapshot_month</code></li><li><code>npl_balance</code>, as in 5.11</li><li><code>change_from_prior</code>, January NULL</li><li><code>moving_avg_3m</code>, this month and two before, whole rupiah</li><li><code>balance_rank</code> (RANK), highest is 1</li></ul>',
        solution: `WITH monthly AS (
  SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance
  FROM loan_snapshots s
  JOIN loans l
    ON l.loan_id = s.loan_id
  WHERE s.collectibility >= 3
    AND l.status <> 'Written Off'
  GROUP BY s.snapshot_month
)
SELECT snapshot_month, npl_balance,
  npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior,
  ROUND(AVG(npl_balance) OVER (
    ORDER BY snapshot_month
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
  ), 0) AS moving_avg_3m,
  RANK() OVER (ORDER BY npl_balance DESC) AS balance_rank
FROM monthly
ORDER BY snapshot_month;`,
        ordered: 'snapshot_month',
        altSolutions: [
          `SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance,
  SUM(s.outstanding) - LAG(SUM(s.outstanding)) OVER (ORDER BY s.snapshot_month) AS change_from_prior,
  ROUND(AVG(SUM(s.outstanding)) OVER (ORDER BY s.snapshot_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0) AS moving_avg_3m,
  RANK() OVER (ORDER BY SUM(s.outstanding) DESC) AS balance_rank
FROM loan_snapshots s
JOIN loans l ON l.loan_id = s.loan_id
WHERE s.collectibility >= 3 AND l.status <> 'Written Off'
GROUP BY s.snapshot_month
ORDER BY s.snapshot_month;`,
          `WITH monthly AS (
  SELECT snapshot_month, SUM(outstanding) AS npl_balance
  FROM loan_snapshots
  WHERE collectibility IN (3, 4, 5)
    AND loan_id NOT IN (SELECT loan_id FROM loans WHERE status = 'Written Off')
  GROUP BY snapshot_month
),
with_prior AS (
  SELECT snapshot_month, npl_balance,
    LAG(npl_balance) OVER (ORDER BY snapshot_month) AS prior_balance
  FROM monthly
)
SELECT snapshot_month, npl_balance,
  npl_balance - prior_balance AS change_from_prior,
  ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month ROWS 2 PRECEDING)) AS moving_avg_3m,
  RANK() OVER (ORDER BY npl_balance DESC) AS balance_rank
FROM with_prior
ORDER BY snapshot_month;`
        ],
        wrong: [
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s WHERE s.collectibility >= 3 GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior, ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3m, RANK() OVER (ORDER BY npl_balance DESC) AS balance_rank FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior, ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month)) AS moving_avg_3m, RANK() OVER (ORDER BY npl_balance DESC) AS balance_rank FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, COALESCE(npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month), 0) AS change_from_prior, ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3m, RANK() OVER (ORDER BY npl_balance DESC) AS balance_rank FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior, ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3m, RANK() OVER (ORDER BY npl_balance) AS balance_rank FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior, ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3m, RANK() OVER (ORDER BY npl_balance DESC) AS balance_rank FROM monthly ORDER BY balance_rank;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT snapshot_month, npl_balance, npl_balance - LAG(npl_balance) OVER (ORDER BY snapshot_month) AS change_from_prior, ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0) AS moving_avg_3m, ROW_NUMBER() OVER (ORDER BY npl_balance DESC) AS balance_rank FROM monthly ORDER BY snapshot_month;`,
          `WITH monthly AS (SELECT s.snapshot_month, SUM(s.outstanding) AS npl_balance FROM loan_snapshots s JOIN loans l ON l.loan_id = s.loan_id WHERE s.collectibility >= 3 AND l.status <> 'Written Off' GROUP BY s.snapshot_month) SELECT m.snapshot_month, m.npl_balance, m.npl_balance - (SELECT x.npl_balance FROM monthly x WHERE x.snapshot_month < m.snapshot_month ORDER BY x.snapshot_month DESC LIMIT 1) AS change_from_prior, (SELECT ROUND(AVG(y.npl_balance), 0) FROM (SELECT x.npl_balance FROM monthly x WHERE x.snapshot_month <= m.snapshot_month ORDER BY x.snapshot_month DESC LIMIT 3) y) AS moving_avg_3m, (SELECT COUNT(*) + 1 FROM monthly x WHERE x.npl_balance > m.npl_balance) AS balance_rank FROM monthly m ORDER BY m.snapshot_month;`
        ],
        traps: [
          { re: /ROUND\s*\(\s*AVG\s*\(\s*\w+\s*\)\s*(,\s*\d+\s*)?\)\s*OVER/i, msg: '<code>OVER</code> belongs to <code>AVG</code>, so it goes inside <code>ROUND</code>: <code>ROUND(AVG(npl_balance) OVER (...), 0)</code>.' },
          { re: /^(?![\s\S]*Written Off)/i, msg: 'Snapshots still have the written-off loans, on Kol 5. Join to <code>loans</code> and leave them out.' },
          { re: /^(?![\s\S]*(PRECEDING))/i, msg: 'The 3-month average needs a frame: <code>ROWS BETWEEN 2 PRECEDING AND CURRENT ROW</code>.' },
          { re: /COALESCE/i, msg: 'January has no month before it, so NULL is right. A 0 would say nothing changed.' },
          { re: /RANK\s*\(\s*\)\s*OVER\s*\(\s*ORDER\s+BY\s+\w*npl_balance\s*(ASC\s*)?\)/i, msg: `The highest balance should be number 1. Add <code>DESC</code> inside the rank's <code>OVER</code>.` }
        ],
        requires: [
          { re: /\bLAG\s*\(/i, msg: 'The numbers are right. Now get <code>change_from_prior</code> with <code>LAG</code>.' },
          { re: /\bPRECEDING\b/i, msg: 'The numbers are right. Now build <code>moving_avg_3m</code> with <code>ROWS BETWEEN 2 PRECEDING AND CURRENT ROW</code>.' },
          { re: /\bRANK\s*\(\s*\)\s*OVER/i, msg: 'Same numbers today, but two equal months should share a rank. Use <code>RANK</code> for <code>balance_rank</code>.' }
        ],
        hints: [`A CTE with one row per month and its NPL balance. That's 10 rows.`, '<code>LAG</code> for the change, <code>AVG</code> with a frame for the average, <code>RANK</code> with <code>npl_balance DESC</code> for the rank.', '<code>ROUND(AVG(npl_balance) OVER (ORDER BY snapshot_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 0)</code> and <code>RANK() OVER (ORDER BY npl_balance DESC)</code>. The change is the one from 5.11.'],
        win: `So October is five restructured loans, not cash. I'll tell the board.`,
        pattern: { sql: `SELECT period, amount,\n  amount - LAG(amount) OVER (ORDER BY period) AS change,\n  AVG(amount) OVER (\n    ORDER BY period\n    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW\n  ) AS moving_avg\nFROM monthly\nORDER BY period;`, note: 'A monthly trend report' }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
