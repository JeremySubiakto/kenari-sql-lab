/* Level 2: Summarize. Turn thousands of rows into the numbers a manager asks for. */
(function (root) {
  const BUCKET_CASE = `CASE\n    WHEN dpd = 0 THEN 'Current'\n    WHEN dpd <= 30 THEN '1-30'\n    WHEN dpd <= 60 THEN '31-60'\n    WHEN dpd <= 90 THEN '61-90'\n    ELSE '90+'\n  END`;
  const NPL_SUM = `SUM(CASE WHEN collectibility >= 3 THEN outstanding ELSE 0 END)`;
  const BUCKET_TABLE = `<table class="plain"><tr><th>dpd</th><th>Label</th></tr><tr><td>0</td><td><code>Current</code></td></tr><tr><td>1 to 30</td><td><code>1-30</code></td></tr><tr><td>31 to 60</td><td><code>31-60</code></td></tr><tr><td>61 to 90</td><td><code>61-90</code></td></tr><tr><td>above 90</td><td><code>90+</code></td></tr></table>`;
  /* No loan sits on a bucket edge, so the data cannot catch a wrong edge. This guard does. */
  const BUCKET_EDGES = {
    re: /^(?![\s\S]*(dpd\s*(<|>=)\s*(30|60|90)\b|dpd\s*(<=|>)\s*(29|59|89|31|61|91)\b|BETWEEN\s+\d+\s+AND\s+(29|59|89|31|61|91)\b|BETWEEN\s+(30|60|90)\s+AND\b))/i,
    msg: 'Right today, because no loan is right at an edge. 30 days belongs in <code>1-30</code>, so write <code>dpd &lt;= 30</code>, and the same for 60 and 90.'
  };
  /* The checker matches columns by their values, so swapped names would otherwise pass. */
  const swappedLabels = (swap) => ({
    re: new RegExp('^(?![\\s\\S]*(?:' + swap.source + '))', 'i'),
    msg: 'The numbers are right, but the column names are swapped. Put each name on the right column.'
  });
  /* A bare column in a grouped ORDER BY takes its value from one row in each group. */
  const bareSort = (fix) => ({
    re: /^(?![\s\S]*ORDER\s+BY\s+(\w+\.)?(loan_id|customer_id|branch_id|product|disbursed_date|principal|outstanding|installment|interest_rate|dpd|collectibility|status|write_off_date)\s*(ASC|DESC)?\s*(,|;|$))/i,
    msg: `SQLite takes this value from one row in each group, and most databases stop with an error. Use <code>${fix}</code>.`
  });

  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 2,
    title: 'Summarize',
    rank: 'Report Builder',
    tagline: 'Now they want a number instead of a list.',
    goal: 'Count, add up and group, then build the monthly bucket report.',
    terms: {
      'book': `All loans still on the balance sheet, so every loan that isn't Written Off.`,
      'control total': 'A sum you compare with a source you trust. Both must cover the same rows.',
      'measure': 'A number in a report, such as a count, a total or an average.',
      'on-book': `Still on the balance sheet, so the status isn't Written Off.`,
      'NPL ratio': 'NPL balance as a percent of the total loan balance.',
      'whole-number division': 'In SQLite, a whole number divided by a whole number loses its decimals, so 1 / 4 gives 0.'
    },
    lessons: [
      {
        id: '2.1',
        title: 'Count the rows',
        from: 'Citra, Head of Collection',
        teach: '<p><code>COUNT(*)</code> counts the rows and gives back one number. A function that turns many rows into one value is called an [[aggregate]].</p>',
        ex: [['SELECT COUNT(*) AS branch_count', 'Count the rows, call the answer branch_count,'], ['FROM branches;', 'and look in the branches table.']],
        task: 'How many loans do we have? Count every row in <code>loans</code>, written-off ones too, and call it <code>loan_count</code>.',
        starter: `SELECT ____(*) AS loan_count\nFROM ____;`,
        fill: ['COUNT', 'loans'],
        solution: `SELECT COUNT(*) AS loan_count\nFROM loans;`,
        altSolutions: [`SELECT COUNT(loan_id) AS loan_count\nFROM loans;`, `SELECT COUNT(1) AS loan_count\nFROM loans;`],
        wrong: [`SELECT COUNT(*) AS loan_count\nFROM customers;`, `SELECT *\nFROM loans;`, `SELECT COUNT(*) AS loan_count\nFROM loans\nWHERE dpd > 0;`],
        traps: [
          { re: /\bWHERE\b/i, msg: 'Every loan counts here. Take out the <code>WHERE</code>.' },
          { re: /FROM\s+customers/i, msg: 'That counts customers. The loans are in <code>loans</code>.' },
          { re: /^\s*SELECT\s+(?!.*COUNT)/i, msg: 'This lists the rows. Put <code>COUNT(*)</code> after <code>SELECT</code> to get one number.' }
        ],
        hints: ['<code>COUNT</code> counts rows, and one row in <code>loans</code> is one loan.', 'The query is <code>SELECT COUNT(*) AS loan_count FROM loans;</code>'],
        win: `502. That's line one of my review.`,
        pattern: { sql: `SELECT COUNT(*) AS row_count\nFROM table_name;`, note: 'Count the rows in a table' }
      },
      {
        id: '2.2',
        title: 'Add up a column',
        from: 'Dimas, Portfolio Analyst',
        teach: '<p><code>SUM(column)</code> adds up a column. A [[control total]] is a sum you compare with one you trust, such as the source file. If the two differ, something went wrong on the way.</p>',
        ex: [['SELECT SUM(amount) AS total_received', 'Add up every amount, call it total_received,'], ['FROM payments;', 'and look in the payments table.']],
        task: `I loaded <code>loans</code> last night and want to check it against the source file. What's the sum of <code>outstanding</code> over every row, written-off loans too? Call it <code>total_outstanding</code>.`,
        starter: `SELECT ____(____) AS total_outstanding\nFROM loans;`,
        fill: ['SUM', 'outstanding'],
        solution: `SELECT SUM(outstanding) AS total_outstanding\nFROM loans;`,
        wrong: [`SELECT SUM(principal) AS total_outstanding\nFROM loans;`, `SELECT COUNT(outstanding) AS total_outstanding\nFROM loans;`, `SELECT SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off';`],
        traps: [
          { re: /COUNT\s*\(/i, msg: '<code>COUNT</code> gives the number of rows. <code>SUM</code> adds up the balances.' },
          { re: /SUM\s*\(\s*principal/i, msg: `<code>principal</code> is the amount first lent. What's still owed is <code>outstanding</code>.` },
          { re: /Written Off/i, msg: 'Written-off loans are in the file, so they stay in the total. Take out that filter.' }
        ],
        hints: ['Use <code>SUM</code>, with the balance column in the brackets.', 'The first line is <code>SELECT SUM(outstanding) AS total_outstanding</code>'],
        win: 'Same as the file, to the rupiah. Thanks.',
        pattern: { sql: `SELECT SUM(amount_column) AS total_amount\nFROM table_name;`, note: 'Add up a column, then compare it with a trusted total' }
      },
      {
        id: '2.3',
        title: 'Smallest, largest, average',
        from: 'Bu Ratna, Portfolio Manager',
        teach: '<p><code>MIN</code>, <code>MAX</code> and <code>AVG</code> work like <code>SUM</code>. Put several in one <code>SELECT</code>, with commas. You still get one row.</p>',
        ex: [['SELECT MIN(principal) AS smallest_loan,', 'Show the smallest amount lent,'], ['  MAX(principal) AS largest_loan,', 'the largest amount lent,'], ['  AVG(principal) AS average_loan', 'and the average amount lent,'], ['FROM loans;', 'across every row of the loans table.']],
        task: `What are our lowest, highest and average interest rates? One row from <code>loans</code>, with <code>min_rate</code>, <code>max_rate</code> and <code>avg_rate</code>. Don't round.`,
        starter: `SELECT ____(interest_rate) AS min_rate,\n  ____(interest_rate) AS max_rate,\n  ____(interest_rate) AS avg_rate\nFROM loans;`,
        fill: ['MIN', 'MAX', 'AVG'],
        solution: `SELECT MIN(interest_rate) AS min_rate,\n  MAX(interest_rate) AS max_rate,\n  AVG(interest_rate) AS avg_rate\nFROM loans;`,
        requires: [swappedLabels(/MAX\s*\([^)]*\)\s*AS\s+min_rate|MIN\s*\([^)]*\)\s*AS\s+max_rate/)],
        wrong: [`SELECT MAX(interest_rate) AS min_rate,\n  MIN(interest_rate) AS max_rate,\n  AVG(interest_rate) AS avg_rate\nFROM loans;`, `SELECT MIN(interest_rate) AS min_rate,\n  MAX(interest_rate) AS max_rate,\n  SUM(interest_rate) AS avg_rate\nFROM loans;`, `SELECT MIN(interest_rate) AS min_rate,\n  MAX(interest_rate) AS max_rate,\n  AVG(outstanding) AS avg_rate\nFROM loans;`],
        traps: [{ re: /AVERAGE\s*\(/i, msg: `In SQL it's called <code>AVG</code>.` }, { re: /(MIN|MAX|AVG)\s*\(\s*(?!interest_rate)/i, msg: 'All three columns are about <code>interest_rate</code>.' }, { re: /SUM\s*\(\s*interest_rate/i, msg: 'Interest rates added together mean nothing. Use <code>AVG</code>.' }],
        hints: ['The column names tell you which one goes where.', 'The blanks are <code>MIN</code>, <code>MAX</code> and <code>AVG</code>.'],
        win: 'Careful with that average. A small card counts as much as a house.',
        pattern: { sql: `SELECT MIN(x) AS smallest,\n  MAX(x) AS largest,\n  AVG(x) AS average\nFROM table_name;`, note: 'See the range of a column' }
      },
      {
        id: '2.4',
        title: 'Filter first, then count',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>WHERE</code> runs first. <code>COUNT</code> and <code>SUM</code> only see the rows that pass.</p>',
        ex: [['SELECT COUNT(*) AS collector_payments,', 'Count the payments,'], ['  SUM(amount) AS collector_cash', 'add up their amounts,'], ['FROM payments', 'from the payments table,'], [`WHERE channel = 'Collector';`, 'using only money received through a collector.']],
        task: 'How bad is it this month? For loans with <code>dpd</code> above 0, any status, I need how many there are as <code>overdue_loans</code> and their total <code>outstanding</code> as <code>overdue_balance</code>.',
        starter: `SELECT COUNT(*) AS overdue_loans,\n  SUM(____) AS overdue_balance\nFROM loans\nWHERE ____ > ____;`,
        fill: ['outstanding', 'dpd', '0'],
        solution: `SELECT COUNT(*) AS overdue_loans,\n  SUM(outstanding) AS overdue_balance\nFROM loans\nWHERE dpd > 0;`,
        altSolutions: [`SELECT COUNT(*) AS overdue_loans,\n  SUM(outstanding) AS overdue_balance\nFROM loans\nWHERE dpd >= 1;`],
        requires: [swappedLabels(/COUNT\s*\([^)]*\)\s*AS\s+overdue_balance|SUM\s*\([^)]*\)\s*AS\s+overdue_loans/)],
        wrong: [`SELECT SUM(outstanding) AS overdue_loans,\n  COUNT(*) AS overdue_balance\nFROM loans\nWHERE dpd > 0;`, `SELECT COUNT(*) AS overdue_loans,\n  SUM(outstanding) AS overdue_balance\nFROM loans;`, `SELECT COUNT(*) AS overdue_loans,\n  SUM(outstanding) AS overdue_balance\nFROM loans\nWHERE dpd >= 0;`, `SELECT COUNT(*) AS overdue_loans,\n  SUM(outstanding) AS overdue_balance\nFROM loans\nWHERE dpd > 0\n  AND status <> 'Written Off';`],
        traps: [
          { re: /^(?![\s\S]*\bWHERE\b)/i, msg: 'No filter yet, so this is every loan. Add <code>WHERE dpd &gt; 0</code>.' },
          { re: /dpd\s*>=\s*0/i, msg: 'A loan with <code>dpd</code> 0 is on time. Use <code>dpd &gt; 0</code>.' },
          { re: /Written Off/i, msg: 'Any status counts here, so written-off loans stay in.' }
        ],
        hints: ['The sum needs the balance, the filter needs the days.', 'The sum is <code>SUM(outstanding)</code> and the last line is <code>WHERE dpd &gt; 0;</code>'],
        win: 'Rp 6.3 billion. I need more callers.',
        pattern: { sql: `SELECT COUNT(*) AS row_count,\n  SUM(amount_column) AS total_amount\nFROM table_name\nWHERE some_test;`, note: 'Count and total only the rows that pass a filter' }
      },
      {
        id: '2.5',
        title: 'Loans versus customers',
        from: 'Fitri, Desk Call lead',
        teach: '<p>One customer can have several loans. <code>COUNT(DISTINCT customer_id)</code> counts each customer once.</p>',
        ex: [['SELECT COUNT(*) AS visits,', 'Count every visit,'], ['  COUNT(DISTINCT loan_id) AS loans_visited', 'count each visited loan once,'], ['FROM collection_activities', 'from the activities table,'], [`WHERE activity_type = 'Visit';`, 'using only rows that are visits.']],
        task: 'And how many people is that? Same loans, <code>dpd</code> above 0, any status. The number of loans as <code>overdue_loans</code>, the number of different customers as <code>overdue_customers</code>.',
        starter: `SELECT COUNT(*) AS overdue_loans,\n  COUNT(____ ____) AS overdue_customers\nFROM loans\nWHERE dpd > 0;`,
        fill: ['DISTINCT', 'customer_id'],
        solution: `SELECT COUNT(*) AS overdue_loans,\n  COUNT(DISTINCT customer_id) AS overdue_customers\nFROM loans\nWHERE dpd > 0;`,
        altSolutions: [`SELECT COUNT(DISTINCT loan_id) AS overdue_loans,\n  COUNT(DISTINCT customer_id) AS overdue_customers\nFROM loans\nWHERE dpd > 0;`],
        requires: [swappedLabels(/COUNT\s*\(\s*DISTINCT\s+customer_id\s*\)\s*AS\s+overdue_loans|COUNT\s*\(\s*(\*|loan_id|DISTINCT\s+loan_id)\s*\)\s*AS\s+overdue_customers/)],
        wrong: [`SELECT COUNT(DISTINCT customer_id) AS overdue_loans,\n  COUNT(*) AS overdue_customers\nFROM loans\nWHERE dpd > 0;`, `SELECT COUNT(*) AS overdue_loans,\n  COUNT(DISTINCT customer_id) AS overdue_customers\nFROM loans\nWHERE dpd > 0\n  AND status <> 'Written Off';`, `SELECT COUNT(*) AS overdue_loans,\n  COUNT(customer_id) AS overdue_customers\nFROM loans\nWHERE dpd > 0;`, `SELECT COUNT(*) AS overdue_loans,\n  COUNT(DISTINCT customer_id) AS overdue_customers\nFROM loans;`],
        traps: [{ re: /^(?![\s\S]*\bWHERE\b)/i, msg: 'No filter yet, so this is every loan. Add <code>WHERE dpd &gt; 0</code>.' }, { re: /COUNT\s*\(\s*customer_id\s*\)/i, msg: 'Without <code>DISTINCT</code>, somebody with two late loans counts twice. Write <code>COUNT(DISTINCT customer_id)</code>.' }, { re: /Written Off/i, msg: 'Any status counts here, so written-off loans stay in.' }],
        hints: ['The word that removes repeats, from Level 1.', 'It goes inside the brackets, before the column name.', 'The second line is <code>COUNT(DISTINCT customer_id) AS overdue_customers</code>'],
        win: `That's five fewer than I feared. Thanks.`,
        pattern: { sql: `SELECT COUNT(*) AS row_count,\n  COUNT(DISTINCT some_id) AS different_ids\nFROM table_name;`, note: 'Count rows and count different values, side by side' }
      },
      {
        id: '2.6',
        title: 'One row per group',
        from: 'Citra, Head of Collection',
        teach: `<p><code>GROUP BY</code> makes one pile per value and counts each pile, like a PivotTable.</p>[[demo:group]]<p>Put the same column in <code>SELECT</code>, or you can't tell which number belongs to what.</p>`,
        ex: [['SELECT team, COUNT(*) AS people', 'Show each team and how many people it has,'], ['FROM collectors', 'from the collectors table,'], ['GROUP BY team;', 'with one row per team.']],
        task: 'How many loans are in each [[Kol]]? <code>collectibility</code> and <code>loan_count</code>, all loans, one row per grade.',
        starter: `SELECT ____, COUNT(*) AS loan_count\nFROM loans\nGROUP BY ____;`,
        fill: ['collectibility', 'collectibility'],
        solution: `SELECT collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY collectibility;`,
        altSolutions: [`SELECT collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY 1;`, `SELECT collectibility, COUNT(loan_id) AS loan_count\nFROM loans\nGROUP BY collectibility;`],
        wrong: [`SELECT collectibility, COUNT(*) AS loan_count\nFROM loans;`, `SELECT collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY status;`, `SELECT collectibility, COUNT(DISTINCT customer_id) AS loan_count\nFROM loans\nGROUP BY collectibility;`],
        traps: [
          { re: /COUNT\s*\(\s*DISTINCT/i, msg: 'This counts different values. You want the number of loans, so use <code>COUNT(*)</code>.' },
          { re: /^(?![\s\S]*GROUP\s+BY)/i, msg: 'Without <code>GROUP BY</code> everything is one pile, and you get one row. Add <code>GROUP BY collectibility</code>.' },
          { re: /GROUP\s+BY\s+(?!collectibility|1\b)/i, msg: 'You get one row per value of the column after <code>GROUP BY</code>. Here that has to be <code>collectibility</code>.' }
        ],
        hints: ['One row per grade, so group by the column with the grade.', 'The same column goes in both blanks.', 'The last line is <code>GROUP BY collectibility;</code>'],
        win: '388 in Kol 1. The other 114 are my problem.',
        pattern: { sql: `SELECT col_a, COUNT(*) AS row_count\nFROM table_name\nGROUP BY col_a;`, note: 'One row per value, like a PivotTable' }
      },
      {
        id: '2.7',
        title: 'Several measures per group',
        from: 'Bu Ratna, Portfolio Manager',
        teach: '<p>A report can show several [[measures|measure]] per group. Put them all in <code>SELECT</code>, with commas between them.</p>',
        ex: [['SELECT channel,', 'Show each payment channel,'], ['  COUNT(*) AS payment_count,', 'how many payments came through it,'], ['  SUM(amount) AS total_cash', 'and the total cash,'], ['FROM payments', 'from the payments table,'], ['GROUP BY channel;', 'with one row per channel.']],
        task: 'Product review is at two. One row per <code>product</code>, with the number of loans as <code>loan_count</code> and the total <code>outstanding</code> as <code>total_outstanding</code>. All loans.',
        starter: `SELECT product,\n  ____ AS loan_count,\n  ____ AS total_outstanding\nFROM loans\nGROUP BY ____;`,
        fill: ['COUNT(*)', 'SUM(outstanding)', 'product'],
        solution: `SELECT product,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nGROUP BY product;`,
        wrong: [`SELECT product,\n  COUNT(*) AS loan_count,\n  SUM(principal) AS total_outstanding\nFROM loans\nGROUP BY product;`, `SELECT product,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans;`, `SELECT product,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE dpd > 0\nGROUP BY product;`],
        traps: [{ re: /\bWHERE\b/i, msg: 'All loans count here. Take out the <code>WHERE</code>.' }, { re: /SUM\s*\(\s*principal/i, msg: `<code>principal</code> is the amount first lent. What's still owed is <code>outstanding</code>.` }],
        hints: ['The first blank counts, the second adds up the balance.', 'The last blank is the column that makes the groups.', 'The blanks are <code>COUNT(*)</code>, <code>SUM(outstanding)</code> and <code>product</code>.'],
        win: 'Cards: the most loans, the least money.',
        pattern: { sql: `SELECT col_a,\n  COUNT(*) AS row_count,\n  SUM(amount_column) AS total_amount\nFROM table_name\nGROUP BY col_a;`, note: 'Several measures per group' }
      },
      {
        id: '2.8',
        title: 'Round the numbers',
        from: 'Bu Ratna, Portfolio Manager',
        teach: '<p><code>ROUND(value, 1)</code> keeps 1 decimal. Put it around the <code>AVG</code>, so the average comes first and the rounding last.</p>',
        other: 'SQL Server cuts <code>AVG</code> of whole numbers to a whole number. Write <code>AVG(dpd * 1.0)</code> there.',
        ex: [['SELECT channel,', 'Show each payment channel'], ['  ROUND(AVG(amount), 0) AS avg_payment', 'and its average payment with no decimals,'], ['FROM payments', 'from the payments table,'], ['GROUP BY channel;', 'with one row per channel.']],
        task: 'Which product pays the latest? One row per <code>product</code>, with the average <code>dpd</code> as <code>avg_dpd</code>, 1 decimal. All loans.',
        starter: `SELECT product,\n  ____(AVG(____), ____) AS avg_dpd\nFROM loans\nGROUP BY product;`,
        fill: ['ROUND', 'dpd', '1'],
        solution: `SELECT product,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nGROUP BY product;`,
        wrong: [`SELECT product,\n  AVG(dpd) AS avg_dpd\nFROM loans\nGROUP BY product;`, `SELECT product,\n  ROUND(AVG(dpd), 0) AS avg_dpd\nFROM loans\nGROUP BY product;`, `SELECT product,\n  ROUND(AVG(dpd), 2) AS avg_dpd\nFROM loans\nGROUP BY product;`],
        traps: [{ re: /ROUND\s*\(\s*AVG\s*\(\s*dpd\s*\)\s*,\s*[02-9]/i, msg: 'The second number in <code>ROUND</code> is the decimals. It should be 1.' }],
        hints: ['The function that rounds goes around <code>AVG</code>.', 'The middle blank is the column, the last one is the number of decimals.', 'The line is <code>ROUND(AVG(dpd), 1) AS avg_dpd</code>'],
        win: 'That looks far too high. Are the write-offs in there?',
        pattern: { sql: `SELECT col_a,\n  ROUND(AVG(number_column), 1) AS avg_value\nFROM table_name\nGROUP BY col_a;`, note: 'Round an average to 1 decimal' }
      },
      {
        id: '2.9',
        title: 'Sort by a measure',
        from: 'Bu Ratna, Portfolio Manager',
        teach: `<p><code>ORDER BY</code> can use the name you gave a column with <code>AS</code>.</p><p>[[On-book]] loans are still on the balance sheet. That's every loan that isn't [[written off|write-off]].</p>`,
        ex: [['SELECT channel, SUM(amount) AS total_cash', 'Show each channel and its total cash,'], ['FROM payments', 'from the payments table,'], ['GROUP BY channel', 'with one row per channel,'], ['ORDER BY total_cash DESC;', 'biggest total first.']],
        task: `Again, but only on-book loans, so <code>status</code> is not <code>'Written Off'</code>. One row per <code>product</code>: the number of loans as <code>loan_count</code>, the average <code>dpd</code> as <code>avg_dpd</code>, 1 decimal, highest average first.`,
        starter: `SELECT product,\n  COUNT(*) AS loan_count,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nWHERE status <> ____\nGROUP BY product\nORDER BY ____ ____;`,
        fill: [`'Written Off'`, 'avg_dpd', 'DESC'],
        solution: `SELECT product,\n  COUNT(*) AS loan_count,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY product\nORDER BY avg_dpd DESC;`,
        ordered: 'avg_dpd',
        altSolutions: [`SELECT product,\n  COUNT(*) AS loan_count,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY product\nORDER BY AVG(dpd) DESC;`, `SELECT product,\n  COUNT(*) AS loan_count,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nWHERE status IN ('Active', 'Restructured')\nGROUP BY product\nORDER BY 3 DESC;`],
        wrong: [`SELECT product,\n  COUNT(*) AS loan_count,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY product\nORDER BY avg_dpd;`, `SELECT product,\n  COUNT(*) AS loan_count,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nGROUP BY product\nORDER BY avg_dpd DESC;`, `SELECT product,\n  COUNT(*) AS loan_count,\n  ROUND(AVG(dpd), 1) AS avg_dpd\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY product\nORDER BY loan_count DESC;`],
        traps: [
          { re: /<>\s*Written/i, msg: `This is text, so it needs single quotes: <code>'Written Off'</code>.` },
          { re: /^(?![\s\S]*(Written Off|'Active'))/i, msg: `Written-off loans are still in there. Add <code>WHERE status &lt;&gt; 'Written Off'</code>.` },
          { re: /ORDER\s+BY\s+avg_dpd\s*(ASC)?\s*;?\s*$/i, msg: '<code>ORDER BY</code> alone puts the smallest first. Add <code>DESC</code>.' },
          { re: /ORDER\s+BY\s+loan_count/i, msg: 'The sort is by the average, so use <code>avg_dpd</code>.' }
        ],
        hints: ['Sort on the name of the average.', 'The last line is <code>ORDER BY avg_dpd DESC;</code>'],
        win: `That's more like it. KPR at 8 days I can explain.`,
        pattern: { sql: `SELECT col_a,\n  SUM(amount_column) AS total_amount\nFROM table_name\nGROUP BY col_a\nORDER BY total_amount DESC;`, note: 'Biggest group first' }
      },
      {
        id: '2.10',
        title: 'Group by two columns',
        from: 'Bu Ratna, Portfolio Manager',
        teach: `<p>Two columns in <code>GROUP BY</code> give one row per pair. Pairs without rows don't appear, so you never see a 0. Every column in <code>SELECT</code> without a <code>COUNT</code> or <code>SUM</code> belongs in <code>GROUP BY</code>.</p>`,
        ex: [['SELECT team, branch_id, COUNT(*) AS people', 'Show each team, each branch and the number of people,'], ['FROM collectors', 'from the collectors table,'], ['GROUP BY team, branch_id;', 'with one row per team and branch pair.']],
        task: 'Now I want the grades inside each product. One row per <code>product</code> and <code>collectibility</code>, with the number of loans as <code>loan_count</code>. All loans.',
        starter: `SELECT product, collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY ____, ____;`,
        fill: ['product', 'collectibility'],
        solution: `SELECT product, collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY product, collectibility;`,
        altSolutions: [`SELECT collectibility, product, COUNT(*) AS loan_count\nFROM loans\nGROUP BY collectibility, product;`, `SELECT product, collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY 1, 2;`],
        wrong: [`SELECT product, collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY product AND collectibility;`, `SELECT product, collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY product;`, `SELECT product, collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY collectibility;`, `SELECT product, collectibility, COUNT(*) AS loan_count\nFROM loans\nGROUP BY product, status;`],
        traps: [{ re: /GROUP\s+BY[^;]*\bAND\b/i, msg: 'Use a comma between the columns. <code>AND</code> joins tests.' }, { re: /GROUP\s+BY[^;]*\bstatus\b/i, msg: 'This one is by product and grade. Leave <code>status</code> out.' }, { re: /GROUP\s+BY\s+(product|collectibility)\s*;?\s*$/i, msg: 'You grouped by one column, so the other shows the value of one row in the group. Put both in <code>GROUP BY</code>.' }],
        hints: ['Two columns in <code>SELECT</code> have no <code>COUNT</code> around them. Both go after <code>GROUP BY</code>.', 'The last line is <code>GROUP BY product, collectibility;</code>'],
        win: `No Kol 3 at all in KPR and KKB. Odd. I'll look into it.`,
        pattern: { sql: `SELECT col_a, col_b, COUNT(*) AS row_count\nFROM table_name\nGROUP BY col_a, col_b;`, note: 'One row per combination' }
      },
      {
        id: '2.11',
        title: 'Filter the groups',
        from: 'Budi, Field Collection lead',
        teach: '<p><code>WHERE</code> tests rows, before anything is counted. <code>HAVING</code> comes after <code>GROUP BY</code> and tests the number of each group.</p>',
        ex: [['SELECT customer_id, COUNT(*) AS loan_count', 'Show each customer and their number of loans,'], ['FROM loans', 'from the loans table,'], ['GROUP BY customer_id', 'with one row per customer,'], ['HAVING COUNT(*) >= 3;', 'keeping only customers with 3 or more.']],
        task: 'Which loans do we contact again and again? One row in <code>collection_activities</code> is one attempt. Show <code>loan_id</code> and <code>activity_count</code>, only loans with 25 or more.',
        starter: `SELECT loan_id, COUNT(*) AS activity_count\nFROM collection_activities\nGROUP BY ____\n____ COUNT(*) >= ____;`,
        fill: ['loan_id', 'HAVING', '25'],
        solution: `SELECT loan_id, COUNT(*) AS activity_count\nFROM collection_activities\nGROUP BY loan_id\nHAVING COUNT(*) >= 25;`,
        altSolutions: [`SELECT loan_id, COUNT(*) AS activity_count\nFROM collection_activities\nGROUP BY loan_id\nHAVING activity_count >= 25;`, `SELECT loan_id, COUNT(*) AS activity_count\nFROM collection_activities\nGROUP BY loan_id\nHAVING COUNT(*) > 24\nORDER BY activity_count DESC;`],
        wrong: [`SELECT loan_id, COUNT(*) AS activity_count\nFROM collection_activities\nWHERE COUNT(*) >= 25\nGROUP BY loan_id;`, `SELECT loan_id, COUNT(*) AS activity_count\nFROM collection_activities\nGROUP BY loan_id\nHAVING COUNT(*) > 25;`, `SELECT loan_id, COUNT(*) AS activity_count\nFROM collection_activities\nGROUP BY loan_id;`],
        traps: [
          { re: /^(?![\s\S]*\bHAVING\b)/i, msg: 'Every loan is still in there. Add <code>HAVING</code> to keep the ones with 25 or more.' },
          { re: /WHERE\s+COUNT/i, msg: '<code>WHERE</code> runs before the counting, so there is no count yet. Use <code>HAVING</code>, after <code>GROUP BY</code>.' },
          { re: /HAVING\s+COUNT\s*\(\s*\*\s*\)\s*>\s*25/i, msg: '25 or more includes 25, so use <code>&gt;=</code>.' }
        ],
        hints: ['One row per loan, so group by the ID of the loan.', 'The test is on the count, so it needs the word that tests groups.', 'The last two lines are <code>GROUP BY loan_id</code> and <code>HAVING COUNT(*) &gt;= 25;</code>'],
        win: `31 times for loan 332, and it's still 280 days late.`,
        pattern: { sql: `SELECT col_a, COUNT(*) AS row_count\nFROM table_name\nGROUP BY col_a\nHAVING COUNT(*) >= 5;`, note: 'Keep only the groups that pass a test' }
      },
      {
        id: '2.12',
        title: 'The order clauses run',
        from: 'Budi, Field Collection lead',
        teach: '<p>You type a query in the order on the left. The database works in the order on the right.</p><table class="plain"><tr><th>You write</th><th>The database runs</th></tr><tr><td>SELECT</td><td>FROM</td></tr><tr><td>FROM</td><td>WHERE</td></tr><tr><td>WHERE</td><td>GROUP BY</td></tr><tr><td>GROUP BY</td><td>HAVING</td></tr><tr><td>HAVING</td><td>SELECT</td></tr><tr><td>ORDER BY</td><td>ORDER BY</td></tr><tr><td>LIMIT</td><td>LIMIT</td></tr></table>[[demo:order]]<p><code>WHERE</code> takes out rows, then the groups form, then <code>HAVING</code> takes out groups. <code>SELECT</code> runs before <code>ORDER BY</code>, so the sort knows your <code>AS</code> names.</p>',
        ex: [['SELECT loan_id, COUNT(*) AS ptp_count', 'Show each loan and its number of promises,'], ['FROM collection_activities', 'from the activities table,'], [`WHERE result = 'PTP'`, 'using only rows where the result was a promise to pay,'], ['GROUP BY loan_id', 'with one row per loan,'], ['HAVING COUNT(*) >= 8;', 'keeping only loans with 8 or more.']],
        task: `Customers complain that we phone too much. From <code>collection_activities</code>, only rows with <code>activity_type</code> <code>'Call'</code>: <code>loan_id</code> and <code>call_count</code>, for loans with 10 or more calls.`,
        starter: `SELECT loan_id, COUNT(*) AS call_count\nFROM collection_activities\n____ activity_type = 'Call'\nGROUP BY loan_id\n____ COUNT(*) >= 10;`,
        fill: ['WHERE', 'HAVING'],
        solution: `SELECT loan_id, COUNT(*) AS call_count\nFROM collection_activities\nWHERE activity_type = 'Call'\nGROUP BY loan_id\nHAVING COUNT(*) >= 10;`,
        wrong: [`SELECT loan_id, COUNT(*) AS call_count\nFROM collection_activities\nGROUP BY loan_id\nHAVING COUNT(*) >= 10;`, `SELECT loan_id, COUNT(*) AS call_count\nFROM collection_activities\nGROUP BY loan_id\nHAVING COUNT(*) >= 10\n  AND activity_type = 'Call';`, `SELECT loan_id, COUNT(*) AS call_count\nFROM collection_activities\nWHERE activity_type = 'Call'\nGROUP BY loan_id;`],
        traps: [
          { re: /^(?![\s\S]*\bWHERE\b)(?![\s\S]*HAVING[\s\S]*activity_type)/i, msg: 'This counts visits and messages too. Add <code>WHERE</code> so only calls count.' },
          { re: /^(?![\s\S]*\bHAVING\b)/i, msg: 'Every loan with a call is still in there. Add <code>HAVING</code> to keep the ones with 10 or more.' },
          { re: /HAVING[\s\S]*activity_type/i, msg: '<code>activity_type</code> is a fact about one row. Test it in <code>WHERE</code>, before the grouping.' },
          { re: /GROUP\s+BY[\s\S]*WHERE/i, msg: '<code>WHERE</code> has to come before <code>GROUP BY</code>.' }
        ],
        hints: ['Rows are tested before <code>GROUP BY</code>, groups after it.', 'The blanks are <code>WHERE</code> and <code>HAVING</code>.'],
        win: `Then the customers have a point. I'll talk to Fitri and Eko.`,
        pattern: { sql: `SELECT col_a, COUNT(*) AS row_count\nFROM table_name\nWHERE row_test\nGROUP BY col_a\nHAVING COUNT(*) >= 5;`, note: 'WHERE tests rows first, HAVING tests groups after' }
      },
      {
        id: '2.13',
        type: 'quiz',
        title: 'WHERE or HAVING?',
        teach: '<p>A fact about one row, such as product or <code>dpd</code>, goes in <code>WHERE</code>. A number about a group, such as a count or a total, goes in <code>HAVING</code>.</p>',
        question: 'Four requests came in this morning. Which one needs <code>HAVING</code>?',
        choices: [
          { t: 'KTA loans only, with a count per branch', why: `The product is a fact about each row, so that's <code>WHERE</code>.` },
          { t: 'Loans over 30 days past due, with total outstanding per product', why: 'Days past due is a fact about each row. The total comes later, and nobody tests it.' },
          { t: 'Branches whose total outstanding is above Rp 3 billion', correct: true, why: 'The total exists only after grouping, so the test on it goes in <code>HAVING</code>.' },
          { t: 'October payments, counted per channel', why: `The date is a fact about each row, so that's <code>WHERE</code>.` }
        ],
        win: 'Three of the four only need a <code>WHERE</code>.'
      },
      {
        id: '2.14',
        type: 'quiz',
        title: 'Both filters in one request',
        teach: '<p>Some requests hold two tests. Split them before you type: tests on rows go in <code>WHERE</code>, tests on groups in <code>HAVING</code>.</p>',
        question: 'Bu Ratna asks: "On-book loans only. Which products have an average DPD above 20?" Where does each test go?',
        check: { sql: `SELECT COUNT(*) FROM (SELECT product FROM loans WHERE status <> 'Written Off' GROUP BY product HAVING AVG(dpd) > 20)`, equals: 2 },
        choices: [
          { t: 'WHERE for the status, HAVING for the average', correct: true, why: 'The status is on each row. The average exists only after grouping. You get two products, KTA and Kartu Kredit.' },
          { t: 'WHERE for both', why: '<code>WHERE</code> runs before the average exists, so the database stops with an error.' },
          { t: 'HAVING for both', why: `A group has many loans, so it has no single status. SQLite takes one loan's status, and write-offs stay in the average. Most databases give an error.` },
          { t: 'WHERE for the status, ORDER BY for the average', why: '<code>ORDER BY</code> only sorts. The products with a low average would still be there.' }
        ],
        win: 'KTA is at 27.8, Kartu Kredit at 26.1. The other two are below 20.'
      },
      {
        id: '2.15',
        title: 'Group by month',
        from: 'Budi, Field Collection lead',
        teach: `<p><code>strftime('%Y-%m', payment_date)</code> turns <code>2026-10-31</code> into <code>2026-10</code>, so a whole month lands in one group. <code>%m</code> is the month, <code>%M</code> is minutes.</p><p><code>GROUP BY</code> runs before <code>SELECT</code>, but [[SQLite]] still accepts the <code>AS</code> name there. SQL Server and older Oracle don't: repeat the calculation.</p>`,
        other: `PostgreSQL, Oracle: <code>TO_CHAR(d, 'YYYY-MM')</code>. SQL Server: <code>FORMAT(d, 'yyyy-MM')</code>. BigQuery: <code>FORMAT_DATE('%Y-%m', d)</code>. MySQL: <code>DATE_FORMAT(d, '%Y-%m')</code>.`,
        ex: [[`SELECT strftime('%Y-%m', activity_date) AS activity_month,`, 'Show each year and month'], ['  COUNT(*) AS visit_count', 'and the number of visits,'], ['FROM collection_activities', 'from the activities table,'], [`WHERE activity_type = 'Visit'`, 'using only rows that are visits,'], ['GROUP BY activity_month', 'with one row per month,'], ['ORDER BY activity_month;', 'oldest month first.']],
        task: `How much cash do my collectors bring in per month? From <code>payments</code> with <code>channel</code> <code>'Collector'</code>: the month as <code>pay_month</code> (like 2026-10) and the total <code>amount</code> as <code>collector_cash</code>, oldest month first.`,
        starter: `SELECT strftime('____', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = ____\nGROUP BY ____\nORDER BY pay_month;`,
        fill: ['%Y-%m', `'Collector'`, 'pay_month'],
        solution: `SELECT strftime('%Y-%m', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY pay_month\nORDER BY pay_month;`,
        ordered: 'pay_month',
        requires: [{ re: /\bORDER\s+BY\b/i, msg: 'Right today, but without <code>ORDER BY</code> the order can change. Add <code>ORDER BY pay_month</code>.' }],
        altSolutions: [`SELECT substr(payment_date, 1, 7) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY pay_month\nORDER BY pay_month;`, `SELECT strftime('%Y-%m', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY strftime('%Y-%m', payment_date)\nORDER BY 1;`],
        wrong: [`SELECT strftime('%Y-%m', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY pay_month;`, `SELECT strftime('yyyy-mm', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY pay_month\nORDER BY pay_month;`, `SELECT strftime('%Y-%m', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nGROUP BY pay_month\nORDER BY pay_month;`, `SELECT payment_date AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY payment_date\nORDER BY pay_month;`, `SELECT strftime('%Y-%M', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY pay_month\nORDER BY pay_month;`, `SELECT strftime('%m', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY pay_month\nORDER BY pay_month;`, `SELECT strftime('%Y-%m', payment_date) AS pay_month,\n  SUM(amount) AS collector_cash\nFROM payments\nWHERE channel = 'Collector'\nGROUP BY pay_month\nORDER BY pay_month DESC;`],
        traps: [
          { re: /^(?![\s\S]*'Collector')/i, msg: `This is every channel. Add <code>WHERE channel = 'Collector'</code>.` },
          { re: /strftime\s*\(\s*'(%y|[yY])/, msg: 'SQLite wants <code>%Y-%m</code>, with a big Y and a small m.' },
          { re: /%M/, msg: '<code>%M</code> is minutes. The month is <code>%m</code>.' },
          { re: /'%m'/, msg: 'Keep the year too: <code>%Y-%m</code>. Otherwise January of two years ends up in one group.' },
          { re: /GROUP\s+BY\s+payment_date/i, msg: 'This makes one row per day. Group by the month.' }
        ],
        hints: ['The first blank is the code for year and month.', 'The second is text in single quotes. The third is the name of the month column.', `The blanks are <code>%Y-%m</code>, <code>'Collector'</code> and <code>pay_month</code>.`],
        win: 'September was the worst. I remember September.',
        pattern: { sql: `SELECT strftime('%Y-%m', date_column) AS month,\n  SUM(amount_column) AS total_amount\nFROM table_name\nGROUP BY month\nORDER BY month;`, note: 'A total per month, oldest first' }
      },
      {
        id: '2.16',
        title: 'Label rows with CASE',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>CASE</code> checks each <code>WHEN</code> from the top and stops at the first true one, so the smallest range goes first. <code>ELSE</code> takes the rest and <code>END</code> closes it.</p><p>A range of days past due is called a [[bucket]].</p>',
        ex: [['SELECT loan_id, interest_rate,', `Show each loan's ID and rate,`], ['  CASE', 'then a label that starts checking,'], [`    WHEN interest_rate >= 20 THEN 'High'`, 'High for 20 or more,'], [`    WHEN interest_rate >= 10 THEN 'Medium'`, 'otherwise Medium for 10 or more,'], [`    ELSE 'Low'`, 'and Low for anything else,'], ['  END AS rate_label', 'in a column called rate_label,'], ['FROM loans', 'from the loans table,'], ['ORDER BY loan_id', 'in loan order,'], ['LIMIT 5;', 'stopping after 5 rows.']],
        task: `My callers share the card loans of branch 7. For Kartu Kredit with <code>branch_id</code> 7: <code>loan_id</code>, <code>dpd</code> and <code>dpd_bucket</code>, with these labels. ${BUCKET_TABLE}`,
        starter: `SELECT loan_id, dpd,\n  CASE\n    WHEN dpd = 0 THEN 'Current'\n    WHEN dpd <= 30 THEN '____'\n    WHEN ____ <= 60 THEN '31-60'\n    WHEN dpd <= ____ THEN '61-90'\n    ____ '90+'\n  ____ AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`,
        fill: ['1-30', 'dpd', '90', 'ELSE', 'END'],
        solution: `SELECT loan_id, dpd,\n  ${BUCKET_CASE} AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`,
        requires: [BUCKET_EDGES],
        altSolutions: [`SELECT loan_id, dpd,\n  CASE\n    WHEN dpd > 90 THEN '90+'\n    WHEN dpd > 60 THEN '61-90'\n    WHEN dpd > 30 THEN '31-60'\n    WHEN dpd > 0 THEN '1-30'\n    ELSE 'Current'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`, `SELECT loan_id, dpd,\n  CASE\n    WHEN dpd = 0 THEN 'Current'\n    WHEN dpd BETWEEN 1 AND 30 THEN '1-30'\n    WHEN dpd BETWEEN 31 AND 60 THEN '31-60'\n    WHEN dpd BETWEEN 61 AND 90 THEN '61-90'\n    ELSE '90+'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`],
        wrong: [`SELECT loan_id, dpd,\n  CASE\n    WHEN dpd = 0 THEN 'Current'\n    WHEN dpd BETWEEN 1 AND 29 THEN '1-30'\n    WHEN dpd BETWEEN 30 AND 59 THEN '31-60'\n    WHEN dpd BETWEEN 60 AND 89 THEN '61-90'\n    ELSE '90+'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`, `SELECT loan_id, dpd,\n  CASE\n    WHEN dpd = 0 THEN 'Current'\n    WHEN dpd <= 29 THEN '1-30'\n    WHEN dpd <= 59 THEN '31-60'\n    WHEN dpd <= 89 THEN '61-90'\n    ELSE '90+'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`, `SELECT loan_id, dpd,\n  CASE\n    WHEN dpd = 0 THEN 'Current'\n    WHEN dpd < 30 THEN '1-30'\n    WHEN dpd < 60 THEN '31-60'\n    WHEN dpd < 90 THEN '61-90'\n    ELSE '90+'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`, `SELECT loan_id, dpd,\n  CASE\n    WHEN dpd <= 90 THEN '61-90'\n    WHEN dpd <= 60 THEN '31-60'\n    WHEN dpd <= 30 THEN '1-30'\n    WHEN dpd = 0 THEN 'Current'\n    ELSE '90+'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`, `SELECT loan_id, dpd,\n  CASE\n    WHEN dpd <= 30 THEN '1-30'\n    WHEN dpd <= 60 THEN '31-60'\n    WHEN dpd <= 90 THEN '61-90'\n    ELSE '90+'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`, `SELECT loan_id, dpd,\n  CASE\n    WHEN dpd = 0 THEN 'Current'\n    WHEN dpd <= 30 THEN '1-30'\n    WHEN dpd <= 60 THEN '31-60'\n    WHEN dpd <= 90 THEN '61-90'\n  END AS dpd_bucket\nFROM loans\nWHERE product = 'Kartu Kredit'\n  AND branch_id = 7;`],
        traps: [
          { re: /^(?![\s\S]*'Current')/i, msg: `<code>dpd</code> 0 doesn't belong in <code>1-30</code>. Start with <code>WHEN dpd = 0 THEN 'Current'</code>.` },
          { re: /dpd\s*<=?\s*90[\s\S]*dpd\s*<=?\s*30/i, msg: 'The first true <code>WHEN</code> wins, so a loan at 10 days stops at the 90 line. Put the smallest range first.' },
          { re: /^(?![\s\S]*\bELSE\b)/i, msg: 'Without <code>ELSE</code>, the rows that are left get NULL. Add it for the last label.' }
        ],
        hints: ['Each blank finishes one line of the table in the task.', 'At the end there is one word for everything left over, and one word to close.', 'The blanks are <code>1-30</code>, <code>dpd</code>, <code>90</code>, <code>ELSE</code> and <code>END</code>.'],
        win: 'Thanks. The ones in 90+ go to Budi.',
        pattern: { sql: `SELECT some_id,\n  CASE\n    WHEN x <= 30 THEN 'Low'\n    WHEN x <= 60 THEN 'Mid'\n    ELSE 'High'\n  END AS label\nFROM table_name;`, note: 'Turn a rule into a label. The first true WHEN wins.' }
      },
      {
        id: '2.17',
        title: 'Count by label',
        from: 'Citra, Head of Collection',
        teach: '<p>You can group by a <code>CASE</code> label. Write its <code>AS</code> name after <code>GROUP BY</code>. Every loan gets one label, so the counts must add up to the number of loans.</p>',
        other: `SQL Server and older Oracle don't accept an <code>AS</code> name in <code>GROUP BY</code>. Repeat the whole <code>CASE</code> there.`,
        ex: [['SELECT', 'Show'], ['  CASE', 'a label for each payment,'], [`    WHEN channel IN ('Teller', 'Collector') THEN 'Staff'`, 'Staff when a person handled the money,'], [`    ELSE 'Self-service'`, 'and Self-service for the rest,'], ['  END AS handled_by,', 'in a column called handled_by,'], ['  COUNT(*) AS payment_count', 'along with the number of payments,'], ['FROM payments', 'from the payments table,'], ['GROUP BY handled_by;', 'with one row per label.']],
        task: `How many loans are in each bucket? All loans, any status: <code>dpd_bucket</code> and <code>loan_count</code>, in any order, with these labels. ${BUCKET_TABLE}`,
        starter: `SELECT\n  CASE\n    -- one WHEN line per label, then ELSE\n  END AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans\nGROUP BY dpd_bucket;`,
        solution: `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans\nGROUP BY dpd_bucket;`,
        requires: [BUCKET_EDGES],
        altSolutions: [`SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans\nGROUP BY ${BUCKET_CASE};`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans\nGROUP BY 1;`],
        wrong: [`SELECT\n  CASE\n    WHEN dpd > 89 THEN '90+'\n    WHEN dpd > 59 THEN '61-90'\n    WHEN dpd > 29 THEN '31-60'\n    WHEN dpd > 0 THEN '1-30'\n    ELSE 'Current'\n  END AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans\nGROUP BY dpd_bucket;`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans;`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans\nGROUP BY dpd;`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket;`],
        traps: [
          { re: /GROUP\s+BY\s+dpd\s*;?\s*$/i, msg: 'This makes one row per number of days. Group by the label, <code>dpd_bucket</code>.' },
          { re: /Written Off/i, msg: 'All loans count here, so written-off loans stay in.' }
        ],
        hints: [`It's the same <code>CASE</code> as in the last mission.`, `Replace the comment with five lines, from <code>WHEN dpd = 0 THEN 'Current'</code> to <code>ELSE '90+'</code>.`, `In between: <code>WHEN dpd &lt;= 30 THEN '1-30'</code>, <code>WHEN dpd &lt;= 60 THEN '31-60'</code>, <code>WHEN dpd &lt;= 90 THEN '61-90'</code>.`],
        win: 'Adds up to 502. Then I can use it.',
        pattern: { sql: `SELECT\n  CASE\n    WHEN x <= 30 THEN 'Low'\n    ELSE 'High'\n  END AS label,\n  COUNT(*) AS row_count\nFROM table_name\nGROUP BY label;`, note: 'Count rows per label' }
      },
      {
        id: '2.18',
        title: 'Sort labels in business order',
        from: 'Budi, Field Collection lead',
        teach: '<p>Labels sort like text, so <code>Over 100 million</code> lands before <code>Under 10 million</code>. Sort by the number behind the label instead: <code>ORDER BY MIN(outstanding)</code> starts with the group that has the smallest balance.</p>',
        ex: [['SELECT', 'Show'], ['  CASE', 'a label for each loan,'], [`    WHEN interest_rate >= 20 THEN 'High'`, 'High for 20 or more,'], [`    WHEN interest_rate >= 10 THEN 'Medium'`, 'otherwise Medium for 10 or more,'], [`    ELSE 'Low'`, 'and Low for anything else,'], ['  END AS rate_band,', 'in a column called rate_band,'], ['  COUNT(*) AS loan_count', 'along with the number of loans,'], ['FROM loans', 'from the loans table,'], ['GROUP BY rate_band', 'with one row per band,'], ['ORDER BY MIN(interest_rate);', 'starting with the band that holds the lowest rate.']],
        task: 'Which late loans are worth a visit? On-book, <code>dpd</code> above 0: <code>size_band</code> (by <code>outstanding</code>), <code>loan_count</code>, <code>total_outstanding</code>, smallest band first. <code>10 to 100 million</code> includes both ends, below it is <code>Under 10 million</code>, above it <code>Over 100 million</code>.',
        starter: `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY ____(____);`,
        fill: ['MIN', 'outstanding'],
        solution: `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY MIN(outstanding);`,
        ordered: 'size_band',
        requires: [{ re: /^(?![\s\S]*ORDER\s+BY\s+(total_outstanding|SUM\s*\([^)]*\)|3)\s*(ASC|DESC)?\s*(,|;|$))/i, msg: 'Right today, but by luck. Next month the totals can change places, so sort with <code>ORDER BY MIN(outstanding)</code>.' }, bareSort('MIN(outstanding)')],
        altSolutions: [`SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY MAX(outstanding);`, `SELECT\n  CASE\n    WHEN outstanding > 100000000 THEN 'Over 100 million'\n    WHEN outstanding >= 10000000 THEN '10 to 100 million'\n    ELSE 'Under 10 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY AVG(outstanding);`, `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY SUM(outstanding) / COUNT(*);`],
        wrong: [`SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY outstanding;`, `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY MIN(size_band);`, `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY size_band;`, `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE dpd > 0\nGROUP BY size_band\nORDER BY MIN(outstanding);`, `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY MIN(outstanding) DESC;`, `SELECT\n  CASE\n    WHEN outstanding < 10000000 THEN 'Under 10 million'\n    WHEN outstanding <= 100000000 THEN '10 to 100 million'\n    ELSE 'Over 100 million'\n  END AS size_band,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\n  AND dpd > 0\nGROUP BY size_band\nORDER BY total_outstanding;`],
        traps: [
          { re: /^(?![\s\S]*(Written Off|'Active'))/i, msg: `Written-off loans are still in there. On-book means <code>status &lt;&gt; 'Written Off'</code>.` },
          { re: /ORDER\s+BY\s+MIN\s*\(\s*size_band/i, msg: 'The <code>MIN</code> of a label is still text. Use the number behind it: <code>MIN(outstanding)</code>.' },
          { re: /ORDER\s+BY\s+size_band/i, msg: 'This sorts by the alphabet. Use <code>MIN(outstanding)</code>.' },
          { re: /ORDER\s+BY\s+MIN\s*\(\s*outstanding\s*\)\s*DESC/i, msg: 'The smallest band goes first, so leave out <code>DESC</code>.' }
        ],
        hints: ['The <code>CASE</code> is already there. Only the sort is missing.', 'Sort on the number behind the label, with an aggregate on <code>outstanding</code>.', 'The last line is <code>ORDER BY MIN(outstanding);</code>'],
        win: `We visit everything over 100 million. That's only eleven.`,
        pattern: { sql: `SELECT\n  CASE\n    WHEN x < 10 THEN 'Small'\n    ELSE 'Large'\n  END AS band,\n  COUNT(*) AS row_count\nFROM table_name\nGROUP BY band\nORDER BY MIN(x);`, note: 'Sort labels by what they mean' }
      },
      {
        id: '2.19',
        title: 'SUMIF in SQL',
        from: 'Bu Ratna, Portfolio Manager',
        teach: '<p>You need a filtered total next to the full one. <code>WHERE</code> would filter both. A <code>CASE</code> inside <code>SUM</code> filters one: rows that pass add their value, the others add 0. Excel calls it SUMIF.</p><p>An [[NPL]] is a loan in Kol 3, 4 or 5.</p>',
        ex: [[`SELECT SUM(CASE WHEN channel = 'Collector'`, 'Add up the amounts received through a collector,'], ['    THEN amount ELSE 0 END) AS collector_cash,', 'adding 0 for every other row,'], ['  SUM(amount) AS all_cash', 'then add up all the amounts,'], ['FROM payments;', 'from the payments table.']],
        task: 'For the risk report, on-book loans only, in one row: <code>npl_balance</code>, the total <code>outstanding</code> where <code>collectibility</code> is 3 or higher, and <code>book_balance</code>, the total <code>outstanding</code> of the whole [[book]].',
        starter: `SELECT SUM(CASE WHEN ____ THEN ____ ELSE 0 END) AS npl_balance,\n  SUM(____) AS book_balance\nFROM loans\nWHERE status <> 'Written Off';`,
        fill: ['collectibility >= 3', 'outstanding', 'outstanding'],
        requires: [swappedLabels(/SUM\s*\(\s*outstanding\s*\)\s*AS\s+npl_balance|collectibility(?:(?!\bAS\b)[\s\S])*\bAS\s+book_balance/)],
        solution: `SELECT ${NPL_SUM} AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans\nWHERE status <> 'Written Off';`,
        altSolutions: [`SELECT SUM(CASE WHEN collectibility IN (3, 4, 5) THEN outstanding ELSE 0 END) AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT SUM(CASE WHEN status <> 'Written Off' AND collectibility >= 3 THEN outstanding ELSE 0 END) AS npl_balance,\n  SUM(CASE WHEN status <> 'Written Off' THEN outstanding ELSE 0 END) AS book_balance\nFROM loans;`, `SELECT SUM(CASE WHEN collectibility >= 3 THEN outstanding END) AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans\nWHERE status <> 'Written Off';`],
        wrong: [`SELECT SUM(outstanding) AS npl_balance,\n  ${NPL_SUM} AS book_balance\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT ${NPL_SUM} AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans\nWHERE status = 'Active';`, `SELECT SUM(outstanding) AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans\nWHERE collectibility >= 3\n  AND status <> 'Written Off';`, `SELECT ${NPL_SUM} AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans;`, `SELECT SUM(CASE WHEN collectibility >= 3 THEN 1 ELSE 0 END) AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT SUM(CASE WHEN collectibility > 3 THEN outstanding ELSE 0 END) AS npl_balance,\n  SUM(outstanding) AS book_balance\nFROM loans\nWHERE status <> 'Written Off';`],
        traps: [
          { re: /SUMIF\s*\(/i, msg: 'SQL has no SUMIF. Write <code>SUM(CASE WHEN ... THEN ... ELSE 0 END)</code>.' },
          { re: /status\s*=\s*'Active'/i, msg: `Restructured loans are on-book too. Use <code>status &lt;&gt; 'Written Off'</code>.` },
          { re: /^(?![\s\S]*(Written Off|'Active'))/i, msg: `Written-off loans are still in both totals. Keep <code>WHERE status &lt;&gt; 'Written Off'</code>.` },
          { re: /WHERE[^;]*collectibility/i, msg: 'In <code>WHERE</code>, the Kol test takes the healthy loans out of both totals. Put it inside the <code>CASE</code>.' },
          { re: /THEN\s+1\b/i, msg: '<code>THEN 1</code> counts the loans. You want their balance, so <code>THEN outstanding</code>.' },
          { re: /collectibility\s*>\s*3/i, msg: 'NPL starts at Kol 3, so use <code>&gt;= 3</code>.' }
        ],
        hints: ['The test on the Kol goes inside the <code>CASE</code>.', 'The value to add is <code>outstanding</code>, and the second sum adds up the same column.', 'The blanks are <code>collectibility &gt;= 3</code>, <code>outstanding</code> and <code>outstanding</code>.'],
        win: 'Thanks. Citra will want that as a percent.',
        pattern: { sql: `SELECT SUM(CASE WHEN some_test THEN amount_column ELSE 0 END) AS part,\n  SUM(amount_column) AS whole\nFROM table_name;`, note: 'SUMIF in SQL: part and whole in one row' }
      },
      {
        id: '2.20',
        title: 'A ratio that keeps its decimals',
        from: 'Citra, Head of Collection',
        teach: `<p>A whole number divided by a whole number loses its decimals here. That's [[whole-number division]]. Put <code>100.0</code> first and they stay.</p><table class="plain"><tr><td><code>100 * 3 / 7</code></td><td>42</td></tr><tr><td><code>3 / 7 * 100.0</code></td><td>0</td></tr><tr><td><code>100.0 * 3 / 7</code></td><td>42.857</td></tr></table>`,
        ex: [['SELECT', 'Show'], ['  100 * SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END)', 'the share of customers with no phone using 100,'], ['    / COUNT(*) AS whole_pct,', 'which loses the decimals,'], ['  ROUND(100.0 * SUM(CASE WHEN phone IS NULL THEN 1 ELSE 0 END)', 'then the same share using 100.0,'], ['    / COUNT(*), 2) AS real_pct', 'rounded to 2 decimals,'], ['FROM customers;', 'from the customers table.']],
        task: `What's our [[NPL ratio]]? On-book loans only: the <code>outstanding</code> of <code>collectibility</code> 3 or higher as a percent of all <code>outstanding</code>, 2 decimals, as <code>npl_ratio_pct</code>.`,
        starter: `SELECT\n  -- ROUND(100.0 * your NPL sum / your total sum, 2) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`,
        solution: `SELECT ROUND(100.0 * ${NPL_SUM} / SUM(outstanding), 2) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`,
        precision: 4,
        altSolutions: [`SELECT ROUND(${NPL_SUM} * 100.0 / SUM(outstanding), 2) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT ROUND(100.0 * SUM(CASE WHEN collectibility IN (3, 4, 5) THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`],
        wrong: [`SELECT ROUND(${NPL_SUM} / SUM(outstanding) * 100.0, 2) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT 100.0 * ${NPL_SUM} / SUM(outstanding) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT ROUND(100.0 * ${NPL_SUM} / SUM(outstanding), 3) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT ROUND(100.0 * ${NPL_SUM} / SUM(outstanding), 2) AS npl_ratio_pct\nFROM loans\nWHERE status = 'Active';`, `SELECT 100 * ${NPL_SUM} / SUM(outstanding) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT ${NPL_SUM} / SUM(outstanding) * 100 AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`, `SELECT ROUND(100.0 * ${NPL_SUM} / SUM(outstanding), 2) AS npl_ratio_pct\nFROM loans;`, `SELECT ROUND(100.0 * ${NPL_SUM} / SUM(outstanding), 0) AS npl_ratio_pct\nFROM loans\nWHERE status <> 'Written Off';`],
        traps: [
          { re: /status\s*=\s*'Active'/i, msg: `Restructured loans are on-book too. Use <code>status &lt;&gt; 'Written Off'</code>.` },
          { re: /^(?![\s\S]*(Written Off|'Active'))/i, msg: `Keep <code>WHERE status &lt;&gt; 'Written Off'</code>. With the write-offs in, the ratio is far too high.` },
          { re: /\/\s*(SUM|COUNT)\s*\([\s\S]*\)\s*\*\s*100/i, msg: 'This divides first, and that gives 0. Put <code>100.0 *</code> in front.' },
          { re: /\b100\s*\*[\s\S]*\//i, msg: '<code>100</code> is a whole number, so the decimals are lost. Write <code>100.0</code>.' },
          { re: /^(?![\s\S]*\bROUND\b)/i, msg: 'Put <code>ROUND(..., 2)</code> around the whole calculation.' },
          { re: /,\s*[013-9]\s*\)\s*AS/i, msg: 'The last number in <code>ROUND</code> is the decimals. It should be 2.' }
        ],
        hints: ['Take the two sums from the last mission.', 'Divide the first by the second, with <code>100.0 *</code> in front, all inside <code>ROUND(..., 2)</code>.', `It's <code>ROUND(100.0 * SUM(CASE WHEN collectibility &gt;= 3 THEN outstanding ELSE 0 END) / SUM(outstanding), 2) AS npl_ratio_pct</code>`],
        win: '3.92. Fine, that goes on page one.',
        pattern: { sql: `SELECT ROUND(100.0 * SUM(CASE WHEN some_test THEN amount_column ELSE 0 END)\n  / SUM(amount_column), 2) AS pct\nFROM table_name;`, note: 'A percent of a total. Put 100.0 before the division.' }
      },
      {
        id: '2.21',
        title: 'COUNT(*) versus COUNT(column)',
        from: 'Wulan, Internal Audit',
        teach: `<p><code>COUNT(*)</code> counts every row. <code>COUNT(column)</code> skips the rows where that column is [[NULL]]. The difference is what's missing.</p>`,
        ex: [['SELECT COUNT(*) AS customer_count,', 'Count every customer,'], ['  COUNT(email) AS with_email', 'then count those with an email,'], ['FROM customers;', 'from the customers table.']],
        task: `A [[PTP]] needs an amount and a date. Are they all filled in? From <code>collection_activities</code> with <code>result</code> <code>'PTP'</code>: all rows as <code>ptp_rows</code>, rows with a <code>ptp_amount</code> as <code>with_amount</code>, rows with a <code>ptp_date</code> as <code>with_date</code>.`,
        starter: `SELECT COUNT(*) AS ptp_rows,\n  -- with_amount\n  -- with_date\nFROM collection_activities\nWHERE result = 'PTP';`,
        solution: `SELECT COUNT(*) AS ptp_rows,\n  COUNT(ptp_amount) AS with_amount,\n  COUNT(ptp_date) AS with_date\nFROM collection_activities\nWHERE result = 'PTP';`,
        altSolutions: [`SELECT COUNT(*) AS ptp_rows,\n  SUM(CASE WHEN ptp_amount IS NOT NULL THEN 1 ELSE 0 END) AS with_amount,\n  SUM(CASE WHEN ptp_date IS NOT NULL THEN 1 ELSE 0 END) AS with_date\nFROM collection_activities\nWHERE result = 'PTP';`],
        requires: [swappedLabels(/ptp_date[^,]*\bAS\s+with_amount|ptp_amount[^,]*\bAS\s+with_date/)],
        wrong: [`SELECT COUNT(*) AS ptp_rows,\n  COUNT(ptp_date) AS with_amount,\n  COUNT(ptp_amount) AS with_date\nFROM collection_activities\nWHERE result = 'PTP';`, `SELECT COUNT(*) AS ptp_rows,\n  COUNT(*) AS with_amount,\n  COUNT(*) AS with_date\nFROM collection_activities\nWHERE result = 'PTP';`, `SELECT COUNT(*) AS ptp_rows,\n  COUNT(ptp_amount) AS with_amount,\n  COUNT(ptp_date) AS with_date\nFROM collection_activities;`, `SELECT COUNT(*) AS ptp_rows,\n  COUNT(DISTINCT ptp_amount) AS with_amount,\n  COUNT(DISTINCT ptp_date) AS with_date\nFROM collection_activities\nWHERE result = 'PTP';`],
        traps: [
          { re: /COUNT\s*\(\s*\*\s*\)[\s\S]*COUNT\s*\(\s*\*\s*\)/i, msg: '<code>COUNT(*)</code> counts every row, filled or not. Put the column in the brackets: <code>COUNT(ptp_amount)</code>.' },
          { re: /COUNT\s*\(\s*DISTINCT/i, msg: '<code>DISTINCT</code> counts each amount once, and two promises can be for the same amount. Write <code>COUNT(ptp_amount)</code>.' },
          { re: /^(?![\s\S]*\bWHERE\b)/i, msg: 'This counts every activity, also the ones without a promise. Keep the filter on <code>result</code>.' }
        ],
        hints: ['One <code>COUNT</code> for each comment, with a comma between them.', 'A column name in the brackets skips the NULLs.', 'The two lines are <code>COUNT(ptp_amount) AS with_amount,</code> and <code>COUNT(ptp_date) AS with_date</code>.'],
        win: `Two have no amount, three have no date. I'm writing that down.`,
        pattern: { sql: `SELECT COUNT(*) AS row_count,\n  COUNT(col_a) AS filled_rows\nFROM table_name;`, note: 'Find missing values by comparing two counts' }
      },
      {
        id: '2.22',
        title: 'NULL in math and in SUM',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>NULL + 1</code> is NULL, because unknown plus 1 is still unknown. <code>SUM</code> skips the NULLs and adds the rest. If a group has only NULLs, its total is NULL too.</p>',
        ex: [['SELECT activity_id, ptp_amount,', 'Show each promise and its amount,'], ['  ptp_amount / 1000000.0 AS rp_million', 'then the amount in millions, which stays NULL when the amount is NULL,'], ['FROM collection_activities', 'from the activities table,'], [`WHERE result = 'PTP'`, 'using only rows that are promises,'], ['  AND ptp_amount IS NULL;', 'with no amount recorded.']],
        task: 'What gets us promises, calls or visits? One row per <code>activity_type</code> in <code>collection_activities</code>, with the total <code>ptp_amount</code> as <code>promised_total</code>. Leave empty totals empty.',
        starter: `SELECT activity_type,\n  ____(ptp_amount) AS promised_total\nFROM collection_activities\nGROUP BY ____;`,
        fill: ['SUM', 'activity_type'],
        solution: `SELECT activity_type,\n  SUM(ptp_amount) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`,
        wrong: [`SELECT activity_type,\n  COUNT(ptp_amount) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`, `SELECT activity_type,\n  ptp_amount AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`, `SELECT activity_type,\n  SUM(ptp_amount) AS promised_total\nFROM collection_activities\nWHERE result = 'PTP'\nGROUP BY activity_type;`],
        traps: [
          { re: /COUNT\s*\(/i, msg: '<code>COUNT</code> gives the number of amounts. You want the money, so use <code>SUM</code>.' },
          { re: /^(?![\s\S]*\bSUM\b)/i, msg: 'This shows the amount of one row per type. You want the total, so use <code>SUM(ptp_amount)</code>.' },
          { re: /\bWHERE\b/i, msg: 'A <code>WHERE</code> on PTP drops the types without promises. All of them should be there.' }
        ],
        hints: ['The second blank is the column that makes one row per type.', 'The blanks are <code>SUM</code> and <code>activity_type</code>.'],
        win: 'Visits, then. But why do two types have no total?',
        pattern: { sql: `SELECT col_a,\n  SUM(amount_column) AS total_amount\nFROM table_name\nGROUP BY col_a;`, note: 'SUM skips NULL. A group with only NULLs totals NULL.' }
      },
      {
        id: '2.23',
        title: 'Swap NULL with COALESCE',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>COALESCE(x, 0)</code> gives <code>x</code>, or 0 when <code>x</code> is NULL. Use it where 0 is true. An amount nobody typed in is not 0.</p>',
        ex: [['SELECT result,', 'Show each result'], ['  COALESCE(SUM(ptp_amount), 0) AS promised_total', 'and its total promised amount, with 0 when that total is NULL,'], ['FROM collection_activities', 'from the activities table,'], ['GROUP BY result;', 'with one row per result.']],
        task: 'Same list for my dashboard, but no empty cells. One row per <code>activity_type</code>, with the total <code>ptp_amount</code> as <code>promised_total</code>, and 0 for the types without promises.',
        starter: `SELECT activity_type,\n  -- promised_total\nFROM collection_activities\nGROUP BY activity_type;`,
        solution: `SELECT activity_type,\n  COALESCE(SUM(ptp_amount), 0) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`,
        altSolutions: [`SELECT activity_type,\n  SUM(COALESCE(ptp_amount, 0)) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`, `SELECT activity_type,\n  IFNULL(SUM(ptp_amount), 0) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`],
        wrong: [`SELECT activity_type,\n  SUM(ptp_amount) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`, `SELECT activity_type,\n  COALESCE(ptp_amount, 0) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`, `SELECT activity_type,\n  COALESCE(COUNT(ptp_amount), 0) AS promised_total\nFROM collection_activities\nGROUP BY activity_type;`, `SELECT activity_type,\n  COALESCE(SUM(ptp_amount), 0) AS promised_total\nFROM collection_activities\nWHERE result = 'PTP'\nGROUP BY activity_type;`],
        traps: [
          { re: /COALESCE\s*\(\s*ptp_amount\s*,\s*0\s*\)\s*AS/i, msg: 'This shows the amount of one row per type. Put <code>SUM</code> around <code>ptp_amount</code>.' },
          { re: /^(?![\s\S]*(COALESCE|IFNULL))/i, msg: 'Auto SMS and SP Letter have no promises, so they are still NULL. Put the sum inside <code>COALESCE(..., 0)</code>.' },
          { re: /COALESCE\s*\(\s*COUNT/i, msg: 'You want the money, so use <code>SUM(ptp_amount)</code>. A <code>COUNT</code> is never NULL.' },
          { re: /\bWHERE\b/i, msg: 'A <code>WHERE</code> on PTP drops the types without promises. They should show 0.' }
        ],
        hints: ['Run <code>SUM(ptp_amount)</code> first and see which types are empty.', 'Put that sum inside the function that replaces NULL.', 'The line is <code>COALESCE(SUM(ptp_amount), 0) AS promised_total</code>'],
        win: 'Better. Now nobody asks me about the gaps.',
        pattern: { sql: `SELECT col_a,\n  COALESCE(SUM(amount_column), 0) AS total_amount\nFROM table_name\nGROUP BY col_a;`, note: 'Show 0 for a total with nothing in it' }
      },
      {
        id: '2.24',
        type: 'quiz',
        title: 'Predict the row count',
        teach: `<p>You get one row per group. Count the groups after <code>WHERE</code>, then take away the ones that fail <code>HAVING</code>. More counts and sums in <code>SELECT</code> don't add rows.</p>`,
        question: 'There are 78 Active, 6 Restructured and 2 Written Off KPR loans. How many rows does this query return?',
        code: `SELECT status,\n  COUNT(*) AS loan_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE product = 'KPR'\nGROUP BY status\nHAVING COUNT(*) >= 5;`,
        check: { sql: `SELECT COUNT(*) FROM (SELECT status FROM loans WHERE product = 'KPR' GROUP BY status HAVING COUNT(*) >= 5)`, equals: 2 },
        choices: [
          { t: '86', why: `That's the number of KPR loans before grouping. You get one row per status.` },
          { t: '3', why: 'There are three statuses, but Written Off has only 2 loans and <code>HAVING</code> wants 5.' },
          { t: '2', correct: true, why: 'Active and Restructured are left. Written Off has only 2 loans.' },
          { t: '1', why: 'Restructured has 6 loans, so it passes as well.' }
        ],
        win: 'Two rows: Active with 78 loans, Restructured with 6.'
      },
      {
        id: '2.25',
        checkpoint: true,
        title: 'Checkpoint: DPD bucket report',
        from: 'Citra, Head of Collection',
        teach: `<p>Build it in steps. <code>SELECT COUNT(*) FROM loans WHERE status &lt;&gt; 'Written Off';</code> gives 479. Then replace <code>COUNT(*)</code> with your columns, one at a time. In the end your <code>loan_count</code> has to add up to 479 again.</p>`,
        task: `The bucket report, on-book loans only: <code>dpd_bucket</code>, <code>loan_count</code>, <code>customer_count</code> (different customers), <code>total_outstanding</code>. Current first, then the later buckets. ${BUCKET_TABLE}`,
        solution: `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket\nORDER BY MIN(dpd);`,
        ordered: 'dpd_bucket',
        requires: [
          BUCKET_EDGES,
          bareSort('MIN(dpd)'),
          { re: /^(?![\s\S]*ORDER\s+BY\s+(MIN|MAX|AVG)\s*\(\s*(\w+\.)?collectibility)/i, msg: 'Right today, but by luck. Two buckets can share a Kol, so sort by the days: <code>ORDER BY MIN(dpd)</code>.' },
          swappedLabels(/COUNT\s*\(\s*DISTINCT\s+customer_id\s*\)\s*AS\s+loan_count|COUNT\s*\(\s*(\*|loan_id)\s*\)\s*AS\s+customer_count/)
        ],
        altSolutions: [`SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket\nORDER BY MAX(dpd);`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status IN ('Active', 'Restructured')\nGROUP BY 1\nORDER BY AVG(dpd);`],
        wrong: [`SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(DISTINCT customer_id) AS loan_count,\n  COUNT(*) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket\nORDER BY MIN(dpd);`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket\nORDER BY dpd;`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket\nORDER BY MIN(collectibility);`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status = 'Active'\nGROUP BY dpd_bucket\nORDER BY MIN(dpd);`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nGROUP BY dpd_bucket\nORDER BY MIN(dpd);`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket;`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket\nORDER BY MIN(dpd);`, `SELECT\n  ${BUCKET_CASE} AS dpd_bucket,\n  COUNT(*) AS loan_count,\n  COUNT(DISTINCT customer_id) AS customer_count,\n  SUM(outstanding) AS total_outstanding\nFROM loans\nWHERE status <> 'Written Off'\nGROUP BY dpd_bucket\nORDER BY dpd_bucket;`],
        traps: [
          { re: /status\s*=\s*'Active'/i, msg: `Restructured loans are on-book too. Use <code>status &lt;&gt; 'Written Off'</code>.` },
          { re: /^(?![\s\S]*Written Off)(?![\s\S]*'Active')/i, msg: 'This is for on-book loans, so take out the written-off ones with <code>WHERE</code>.' },
          { re: /ORDER\s+BY\s+dpd_bucket/i, msg: 'This puts <code>Current</code> last, because digits come before letters. Use <code>ORDER BY MIN(dpd)</code>.' },
          { re: /^(?![\s\S]*ORDER\s+BY)/i, msg: 'Without a sort the order can change. <code>ORDER BY MIN(dpd)</code> puts Current first.' },
          { re: /COUNT\s*\(\s*customer_id\s*\)/i, msg: 'A customer with two loans in a bucket counts twice here. Use <code>COUNT(DISTINCT customer_id)</code>.' }
        ],
        hints: ['Use the <code>CASE</code> from the bucket missions, name it <code>dpd_bucket</code> and group by that name.', 'The three numbers are <code>COUNT(*)</code>, <code>COUNT(DISTINCT customer_id)</code> and <code>SUM(outstanding)</code>.', 'The last line is <code>ORDER BY MIN(dpd);</code>'],
        win: `479 loans, Rp 32.3 billion. I'm taking this upstairs.`,
        pattern: { sql: `SELECT\n  CASE\n    WHEN x = 0 THEN 'None'\n    WHEN x <= 30 THEN 'Low'\n    ELSE 'High'\n  END AS label,\n  COUNT(*) AS row_count,\n  SUM(amount_column) AS total_amount\nFROM table_name\nWHERE some_test\nGROUP BY label\nORDER BY MIN(x);`, note: 'A labeled report, in business order' }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
