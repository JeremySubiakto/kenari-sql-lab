/* Level 3: pull one answer out of several tables. The hardest step for most beginners, so it goes slowly. */
(function (root) {
  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 3,
    title: 'Combine Tables',
    rank: 'Table Connector',
    tagline: 'The names are in one table, the money is in another.',
    goal: 'Join tables, find what has no match, stack two lists.',
    terms: {
      'JOIN': 'Puts two tables side by side, paired by the ON rule. Rows with no match drop out.',
      'LEFT JOIN': 'A JOIN that keeps every row of the first table, with NULL where the second has no match.',
      'alias': 'A short name for a column or a table, valid inside one query.',
      'UNION ALL': 'Puts the rows of one query under the rows of another and keeps them all.',
      'cross join': 'Every row of one table paired with every row of another.',
      'snapshot': 'A saved copy of a loan at the end of a month.'
    },
    lessons: [
      {
        id: '3.1',
        type: 'quiz',
        title: 'Why the bank splits its data',
        teach: '<p>A customer can have several loans, so the name is stored once, in <code>customers</code>. A loan only carries an ID, a [[key]].</p><p><code>branch_id</code> is the [[primary key]] of <code>branches</code>, one row per branch. In <code>loans</code> it is a [[foreign key]] that points there.</p>',
        question: 'Three rows of <code>loans</code>. Which column leads to the customer?',
        code: `SELECT loan_id, customer_id, branch_id, product, outstanding\nFROM loans\nLIMIT 3;`,
        showCodeResult: true,
        check: { sql: `SELECT COUNT(*) FROM loans WHERE customer_id IN (SELECT customer_id FROM customers)`, equals: 502 },
        choices: [
          { t: '<code>customer_id</code>', correct: true, why: `The same ID is in both tables. It's the primary key of <code>customers</code> and a foreign key in <code>loans</code>.` },
          { t: '<code>loan_id</code>', why: `That's the loan's own ID. <code>customers</code> has no such column.` },
          { t: '<code>branch_id</code>', why: 'That one leads to <code>branches</code>. It says where the loan is, not whose it is.' },
          { t: '<code>full_name</code>', why: '<code>loans</code> has no names. And two people can have the same one.' }
        ],
        win: 'Loans 1 and 2 have the same <code>customer_id</code>. One person, two loans.'
      },
      {
        id: '3.2',
        title: 'Your first JOIN',
        from: 'Citra, Head of Collection',
        teach: '<p>[[JOIN]] adds a second table. <code>ON</code> says which rows belong together, usually the ones with the same key. Both tables have that column, so put the table name in front, like <code>loans.customer_id</code>.</p><p><code>INNER JOIN</code> does the same.</p>[[demo:join]]',
        ex: [
          ['SELECT collector_name, city', 'Show each collector\'s name and their branch\'s city,'],
          ['FROM collectors', 'starting from the collectors table,'],
          ['JOIN branches', 'bringing in the branches table,'],
          ['  ON collectors.branch_id = branches.branch_id', 'pairing rows where the two branch IDs are equal,'],
          [`WHERE team = 'Agency';`, 'and keeping only the Agency team.']
        ],
        task: 'I have the Kol 5 loans, but no names and no phone numbers. <code>loan_id</code>, <code>full_name</code>, <code>phone</code> and <code>outstanding</code>, for every loan with <code>collectibility = 5</code>.',
        starter: `SELECT loan_id, full_name, phone, outstanding\nFROM loans\nJOIN customers\n  ON ____ = ____\nWHERE collectibility = 5;`,
        fill: [`loans.customer_id`, `customers.customer_id`],
        solution: `SELECT loan_id, full_name, phone, outstanding\nFROM loans\nJOIN customers\n  ON loans.customer_id = customers.customer_id\nWHERE collectibility = 5;`,
        altSolutions: [
          `SELECT loan_id, full_name, phone, outstanding\nFROM customers\nJOIN loans\n  ON customers.customer_id = loans.customer_id\nWHERE collectibility = 5;`,
          `SELECT loan_id, full_name, phone, outstanding\nFROM loans\nINNER JOIN customers\n  ON customers.customer_id = loans.customer_id\nWHERE collectibility = 5;`
        ],
        wrong: [
          `SELECT loan_id, full_name, phone, outstanding\nFROM loans\nJOIN customers\n  ON loans.loan_id = customers.customer_id\nWHERE collectibility = 5;`,
          `SELECT loan_id, full_name, phone, outstanding\nFROM loans\nJOIN customers\nWHERE collectibility = 5;`,
          `SELECT loan_id, full_name, phone, outstanding\nFROM loans\nJOIN customers\n  ON loans.customer_id = customers.customer_id;`
        ],
        traps: [
          { re: /loans\.loan_id\s*=\s*customers\.customer_id|customers\.customer_id\s*=\s*loans\.loan_id/i, msg: `This gives loan 5 to customer 5, and it isn't theirs. Match <code>customer_id</code> to <code>customer_id</code>.` }
        ],
        hints: ['Which column is in both tables? It was the answer in 3.1.', 'Both blanks are <code>customer_id</code>, each with a different table name in front.', '<code>ON loans.customer_id = customers.customer_id</code>'],
        win: 'Six of them have no phone number. Wonderful.',
        pattern: { sql: `SELECT col_a, col_b\nFROM table_a\nJOIN table_b\n  ON table_a.key = table_b.key;`, note: 'Join two tables on a shared key' }
      },
      {
        id: '3.3',
        type: 'fix',
        title: 'Short names for tables',
        from: 'Yusuf, Field team lead',
        teach: `<p>When both tables have a column, the database doesn't know which one you mean. That's the <b>ambiguous column</b> error. Give each table a short name, an [[alias]], and write it in front: <code>l.branch_id</code>. After that, <code>loans.branch_id</code> no longer works.</p>`,
        other: `Oracle doesn't accept <code>AS</code> before a table's short name. Write <code>FROM loans l</code>, that works everywhere.`,
        ex: [
          ['SELECT l.loan_id, l.customer_id, c.full_name', 'Show the loan ID and customer ID from loans, and the name from customers,'],
          ['FROM loans l', 'starting from loans, which we call l,'],
          ['JOIN customers c', 'bringing in customers, which we call c,'],
          ['  ON l.customer_id = c.customer_id', 'pairing rows where the customer IDs are equal,'],
          ['WHERE l.collectibility = 3;', 'and keeping only Kol 3 loans.']
        ],
        task: 'My [[Kol 4]] list gives an error, run it and see. Call <code>loans</code> <code>l</code> and <code>branches</code> <code>b</code>, and put the short name in front of every column. Same four columns.',
        starter: `SELECT loan_id, branch_id, branch_name, outstanding\nFROM loans\nJOIN branches\n  ON loans.branch_id = branches.branch_id\nWHERE collectibility = 4;`,
        starterErrors: true,
        solution: `SELECT l.loan_id, l.branch_id, b.branch_name, l.outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.collectibility = 4;`,
        altSolutions: [
          `SELECT l.loan_id, b.branch_id, b.branch_name, l.outstanding\nFROM loans AS l\nJOIN branches AS b\n  ON b.branch_id = l.branch_id\nWHERE l.collectibility = 4;`
        ],
        wrong: [
          `SELECT l.loan_id, b.branch_name, l.outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.collectibility = 4;`,
          `SELECT l.loan_id, l.branch_id, b.branch_name, l.outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id;`,
          `SELECT loans.loan_id, loans.branch_id, branches.branch_name, loans.outstanding\nFROM loans\nJOIN branches\n  ON loans.branch_id = branches.branch_id\nWHERE collectibility = 4;`
        ],
        requires: [
          { re: /\bloans\s+(AS\s+)?(?!JOIN\b|LEFT\b|RIGHT\b|INNER\b|CROSS\b|ON\b|USING\b|WHERE\b|GROUP\b|ORDER\b|LIMIT\b)[a-z_]\w*/i, msg: 'The result is right. Now give the tables short names, like <code>FROM loans l</code> and <code>JOIN branches b</code>.' },
          { re: /\bbranches\s+(AS\s+)?(?!JOIN\b|LEFT\b|RIGHT\b|INNER\b|CROSS\b|ON\b|USING\b|WHERE\b|GROUP\b|ORDER\b|LIMIT\b)[a-z_]\w*/i, msg: 'The result is right, and <code>loans</code> has its short name. <code>branches</code> needs one too: <code>JOIN branches b</code>.' },
          { re: /\bSELECT\s+(?:\w+\.\w+(?:\s+(?:AS\s+)?\w+)?\s*,\s*){3}\w+\.\w+/i, msg: 'The result is right. Put a short name in front of all four columns in <code>SELECT</code>.' },
          { re: /\b\w+\.collectibility\b/i, msg: 'The result is right. One column is left, in <code>WHERE</code>. Write <code>l.collectibility</code>.' }
        ],
        traps: [
          { re: /(?=[\s\S]*\bloans\s+(AS\s+)?l\b)(?=[\s\S]*\bloans\.)/i, msg: '<code>loans</code> is called <code>l</code> now, so the long name stops working. Write <code>l.branch_id</code>.' },
          { re: /(?=[\s\S]*\bbranches\s+(AS\s+)?b\b)(?=[\s\S]*\bbranches\.)/i, msg: '<code>branches</code> is called <code>b</code> now, so the long name stops working. Write <code>b.branch_name</code>.' }
        ],
        hints: ['The error names the column that is in both tables.', '<code>FROM loans l</code> and <code>JOIN branches b</code>. Then use <code>l</code> and <code>b</code> in <code>ON</code>, <code>WHERE</code> and the columns.', '<code>SELECT l.loan_id, l.branch_id, b.branch_name, l.outstanding</code>. For the branch ID, <code>b.branch_id</code> is fine too.'],
        win: `It runs. I'm printing it before somebody touches it again.`,
        pattern: { sql: `SELECT l.col_a, b.col_b\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id;`, note: 'Short table names, in front of every column' }
      },
      {
        id: '3.4',
        title: 'Join first, then group',
        from: 'Bu Ratna, Portfolio Manager',
        teach: '<p>A join gives you one wide table. <code>WHERE</code>, <code>GROUP BY</code> and <code>SUM</code> work on it as usual, so you can group by a name from one table and add up money from the other.</p>',
        ex: [
          ['SELECT b.branch_name, COUNT(*) AS collector_count', 'For each branch name, count the collectors,'],
          ['FROM collectors k', 'starting from collectors, which we call k because c is taken by customers,'],
          ['JOIN branches b', 'bringing in branches, which we call b,'],
          ['  ON k.branch_id = b.branch_id', 'pairing rows on the branch ID,'],
          ['GROUP BY b.branch_name', 'with one row per branch name,'],
          ['ORDER BY collector_count DESC;', 'and the biggest team first.']
        ],
        task: `How much does each branch still have out? <code>branch_name</code> and <code>total_outstanding</code>, the sum of <code>outstanding</code>, biggest first. Leave out loans with status <code>'Written Off'</code>.`,
        starter: `-- Add the total, then WHERE, GROUP BY and ORDER BY.\nSELECT b.branch_name\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id`,
        solution: `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.status <> 'Written Off'\nGROUP BY b.branch_name\nORDER BY total_outstanding DESC;`,
        ordered: 'total_outstanding',
        altSolutions: [
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding\nFROM branches b\nJOIN loans l\n  ON b.branch_id = l.branch_id\nWHERE l.status IN ('Active', 'Restructured')\nGROUP BY b.branch_id, b.branch_name\nORDER BY SUM(l.outstanding) DESC;`
        ],
        wrong: [
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nGROUP BY b.branch_name\nORDER BY total_outstanding DESC;`,
          `SELECT b.city, SUM(l.outstanding) AS total_outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.status <> 'Written Off'\nGROUP BY b.city\nORDER BY total_outstanding DESC;`,
          `SELECT b.branch_name, COUNT(*) AS total_outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.status <> 'Written Off'\nGROUP BY b.branch_name\nORDER BY total_outstanding DESC;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.status <> 'Written Off'\nGROUP BY b.branch_name\nORDER BY total_outstanding;`,
          `SELECT b.branch_name, SUM(l.outstanding) AS total_outstanding\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.status = 'Active'\nGROUP BY b.branch_name\nORDER BY total_outstanding DESC;`
        ],
        traps: [
          { re: /^(?![\s\S]*\b(status|write_off_date)\b)[\s\S]*$/i, msg: `Written-off loans are still in your total. Add <code>WHERE l.status &lt;&gt; 'Written Off'</code>.` },
          { re: /\bstatus\s*(=\s*'Active'|IN\s*\(\s*'Active'\s*\))/i, msg: `This drops the restructured loans too, and those still count. Leave out only Written Off: <code>l.status &lt;&gt; 'Written Off'</code>.` },
          { re: /GROUP\s+BY\s+(b\.)?city/i, msg: 'Jakarta has two branches, and grouping by city adds them together. Group by <code>branch_name</code>.' }
        ],
        hints: ['<code>WHERE</code>, <code>GROUP BY</code> and <code>ORDER BY</code> come after the <code>ON</code> line, in that order.', 'Add <code>SUM(l.outstanding) AS total_outstanding</code> to the <code>SELECT</code> and group by <code>b.branch_name</code>.', `<code>WHERE l.status &lt;&gt; 'Written Off'</code>, then <code>GROUP BY b.branch_name</code>, then <code>ORDER BY total_outstanding DESC;</code>`],
        win: `Bekasi Timur, as always. It adds up to Rp 32.3 billion, so it's right.`,
        pattern: { sql: `SELECT b.branch_name, SUM(l.outstanding) AS total\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nGROUP BY b.branch_name;`, note: 'Join, then group by a name from the other table' }
      },
      {
        id: '3.5',
        title: 'Walk through three tables',
        from: 'Dian, Finance',
        teach: '<p>A payment knows its loan. A loan knows its branch. So you go from table to table, one <code>JOIN</code> at a time. Each has its own <code>ON</code>, which ties the new table to one you already have.</p>',
        ex: [
          ['SELECT b.region, COUNT(*) AS activity_count', 'For each region, count the activities,'],
          ['FROM collection_activities a', 'starting from activities, which we call a,'],
          ['JOIN collectors k', 'bringing in the collector who did each one,'],
          ['  ON a.collector_id = k.collector_id', 'matched on collector ID,'],
          ['JOIN branches b', 'then bringing in that collector\'s branch,'],
          ['  ON k.branch_id = b.branch_id', 'matched on branch ID,'],
          ['GROUP BY b.region;', 'with one row per region.']
        ],
        task: 'Cash received per region, please. <code>payments</code> has no region, so you have to go through <code>loans</code> and <code>branches</code>. <code>region</code> and <code>total_received</code>, the sum of <code>amount</code>, biggest first.',
        starter: `SELECT b.region, SUM(p.amount) AS total_received\nFROM payments p\nJOIN loans l\n  ON ____ = ____\nJOIN branches b\n  ON ____ = ____\nGROUP BY b.region\nORDER BY total_received DESC;`,
        fill: [`p.loan_id`, `l.loan_id`, `l.branch_id`, `b.branch_id`],
        solution: `SELECT b.region, SUM(p.amount) AS total_received\nFROM payments p\nJOIN loans l\n  ON p.loan_id = l.loan_id\nJOIN branches b\n  ON l.branch_id = b.branch_id\nGROUP BY b.region\nORDER BY total_received DESC;`,
        ordered: 'total_received',
        altSolutions: [
          `SELECT b.region, SUM(p.amount) AS total_received\nFROM branches b\nJOIN loans l\n  ON l.branch_id = b.branch_id\nJOIN payments p\n  ON p.loan_id = l.loan_id\nGROUP BY b.region\nORDER BY 2 DESC;`
        ],
        wrong: [
          `SELECT b.region, SUM(p.amount) AS total_received\nFROM payments p\nJOIN branches b\n  ON p.loan_id = b.branch_id\nGROUP BY b.region\nORDER BY total_received DESC;`,
          `SELECT b.region, COUNT(p.amount) AS total_received\nFROM payments p\nJOIN loans l\n  ON p.loan_id = l.loan_id\nJOIN branches b\n  ON l.branch_id = b.branch_id\nGROUP BY b.region\nORDER BY total_received DESC;`,
          `SELECT b.branch_name, SUM(p.amount) AS total_received\nFROM payments p\nJOIN loans l\n  ON p.loan_id = l.loan_id\nJOIN branches b\n  ON l.branch_id = b.branch_id\nGROUP BY b.branch_name\nORDER BY total_received DESC;`,
          `SELECT b.region, SUM(p.amount) AS total_received\nFROM payments p\nJOIN loans l\n  ON p.loan_id = l.branch_id\nJOIN branches b\n  ON l.branch_id = b.branch_id\nGROUP BY b.region\nORDER BY total_received DESC;`,
          `SELECT b.region, SUM(p.amount) AS total_received\nFROM payments p\nJOIN loans l\n  ON p.loan_id = l.loan_id\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE p.amount > 0\nGROUP BY b.region\nORDER BY total_received DESC;`
        ],
        traps: [
          { re: /p\.loan_id\s*=\s*(b\.branch_id|l\.branch_id)|(b\.branch_id|l\.branch_id)\s*=\s*p\.loan_id/i, msg: `That's a loan ID against a branch ID. Use <code>loan_id</code> for <code>payments</code> and <code>loans</code>, <code>branch_id</code> for <code>loans</code> and <code>branches</code>.` },
          { re: /\bamount\s*(>|>=|<>|!=)|[<>]=?\s*(p\.)?amount\b/i, msg: 'Dian wants every payment. Take out the filter on <code>amount</code>.' }
        ],
        hints: ['Each <code>ON</code> needs a column that both tables have.', 'The first <code>ON</code> uses <code>loan_id</code>, the second <code>branch_id</code>.', '<code>ON p.loan_id = l.loan_id</code> and <code>ON l.branch_id = b.branch_id</code>'],
        win: 'Jabodetabek 1.6 billion, Bali Nusra 455 million. Got it, thanks.',
        pattern: { sql: `SELECT b.region, SUM(p.amount) AS total\nFROM payments p\nJOIN loans l\n  ON p.loan_id = l.loan_id\nJOIN branches b\n  ON l.branch_id = b.branch_id\nGROUP BY b.region;`, note: 'Walk through three tables, one JOIN per link' }
      },
      {
        id: '3.6',
        type: 'quiz',
        title: 'How many rows will this return?',
        teach: '<p>A JOIN gives one row per match. Loan 18 has 4 activities, so it comes back 4 times with the same balance. Add that up and the money counts 4 times. This is called [[fan-out]].</p>',
        ex: [
          ['SELECT l.loan_id, l.outstanding, a.activity_date', 'Show the loan, its balance and each activity date,'],
          ['FROM loans l', 'starting from loans,'],
          ['JOIN collection_activities a', 'bringing in the activities,'],
          ['  ON a.loan_id = l.loan_id', 'matched on loan ID,'],
          ['WHERE l.loan_id = 18;', 'for loan 18 only.']
        ],
        question: 'Loan 2 has 1 row in <code>loans</code> and 24 rows in <code>collection_activities</code>. How many rows come back?',
        code: `SELECT l.loan_id, l.outstanding, a.activity_date\nFROM loans l\nJOIN collection_activities a\n  ON a.loan_id = l.loan_id\nWHERE l.loan_id = 2;`,
        check: { sql: `SELECT COUNT(*) FROM loans l JOIN collection_activities a ON a.loan_id = l.loan_id WHERE l.loan_id = 2`, equals: 24 },
        choices: [
          { t: '1', why: `For one row you'd need <code>GROUP BY</code>. A JOIN gives every match its own row.` },
          { t: '24', correct: true, why: 'Each of the 24 activities finds loan 2, and the balance is repeated on all of them.' },
          { t: '25', why: 'That would be stacking, 1 on top of 24. A JOIN puts rows side by side.' },
          { t: '48', why: `There's only one loan row to pair with, so nothing doubles.` }
        ],
        win: 'One row is now one activity, not one loan.'
      },
      {
        id: '3.7',
        title: 'Keep the rows with no match',
        from: 'Dimas, Portfolio Analyst',
        teach: '<p>A plain <code>JOIN</code> drops rows with no match. [[LEFT JOIN]] keeps every row of the table after <code>FROM</code>. Where nothing matches, the columns of the other table are [[NULL]].</p>[[demo:join-left]]',
        ex: [
          ['SELECT b.branch_name, k.collector_name', 'Show each branch and its collectors,'],
          ['FROM branches b', 'keeping every row of branches,'],
          ['LEFT JOIN collectors k', 'bringing in collectors where they exist,'],
          ['  ON k.branch_id = b.branch_id', 'matched on branch ID,'],
          [`WHERE b.region = 'Jawa Barat';`, 'for the Jawa Barat region only.']
        ],
        task: 'I want to see customers next to their loans, also the ones who have none. Only <code>customer_id</code> 400 and up. <code>customer_id</code>, <code>full_name</code>, <code>loan_id</code>. Two loans, two rows. No loan, NULL.',
        starter: `SELECT c.customer_id, c.full_name, l.loan_id\nFROM ____ c\n____ loans l\n  ON l.customer_id = c.customer_id\nWHERE c.customer_id >= 400;`,
        fill: [`customers`, `LEFT JOIN`],
        solution: `SELECT c.customer_id, c.full_name, l.loan_id\nFROM customers c\nLEFT JOIN loans l\n  ON l.customer_id = c.customer_id\nWHERE c.customer_id >= 400;`,
        altSolutions: [
          `SELECT c.customer_id, c.full_name, l.loan_id\nFROM loans l\nRIGHT JOIN customers c\n  ON l.customer_id = c.customer_id\nWHERE c.customer_id >= 400;`,
          `SELECT c.customer_id, c.full_name, l.loan_id\nFROM customers c\nLEFT OUTER JOIN loans l\n  ON c.customer_id = l.customer_id\nWHERE c.customer_id > 399\nORDER BY c.customer_id;`
        ],
        wrong: [
          `SELECT c.customer_id, c.full_name, l.loan_id\nFROM customers c\nJOIN loans l\n  ON l.customer_id = c.customer_id\nWHERE c.customer_id >= 400;`,
          `SELECT c.customer_id, c.full_name, l.loan_id\nFROM loans l\nLEFT JOIN customers c\n  ON l.customer_id = c.customer_id\nWHERE c.customer_id >= 400;`,
          `SELECT c.customer_id, c.full_name, l.loan_id\nFROM customers c\nLEFT JOIN loans l\n  ON l.customer_id = c.customer_id;`
        ],
        traps: [
          { re: /\bFROM\s+loans\b[\s\S]*\bLEFT\s+(OUTER\s+)?JOIN\s+customers\b/i, msg: 'The table after <code>FROM</code> keeps all its rows, and that has to be <code>customers</code>.' },
          { re: /^(?![\s\S]*\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b)[\s\S]*\bJOIN\b/i, msg: 'A plain <code>JOIN</code> drops the customers with no loan, and Dimas asked for them. Use <code>LEFT JOIN</code>.' }
        ],
        hints: ['The table that keeps all its rows goes after <code>FROM</code>.', 'He wants every customer, so <code>customers</code> is the first blank. The second is the kind of join.', '<code>FROM customers c</code> and <code>LEFT JOIN loans l</code>'],
        win: '15 of them have no loan. Savings customers, maybe.',
        pattern: { sql: `SELECT a.col_a, b.col_a\nFROM keep_all_of_this a\nLEFT JOIN maybe_match b\n  ON b.key = a.key;`, note: 'Keep every left row, with NULL if no match' }
      },
      {
        id: '3.8',
        title: 'Find what is missing',
        from: 'Budi, Field Collection lead',
        teach: '<p>After a <code>LEFT JOIN</code>, rows with no match have NULL on the right. Keep only those and you have an [[anti-join]].</p><p>Test the ID of the right table, here <code>activity_id</code>. <code>collector_id</code> is no good, an Auto SMS has no collector either.</p>',
        ex: [
          ['SELECT b.branch_name, b.region', 'Show each branch and its region,'],
          ['FROM branches b', 'starting from every branch,'],
          ['LEFT JOIN collectors k', 'bringing in any collectors,'],
          ['  ON k.branch_id = b.branch_id', 'matched on branch ID,'],
          ['WHERE k.collector_id IS NULL;', 'and keeping only branches where no collector was found.']
        ],
        task: 'Who did we forget? Every loan with <code>dpd</code> above 0 that has no row at all in <code>collection_activities</code>. <code>loan_id</code>, <code>product</code>, <code>dpd</code> and <code>outstanding</code>, longest overdue first.',
        starter: `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nLEFT JOIN collection_activities a\n  ON a.loan_id = l.loan_id\n-- Add WHERE and ORDER BY here`,
        solution: `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nLEFT JOIN collection_activities a\n  ON a.loan_id = l.loan_id\nWHERE l.dpd > 0\n  AND a.activity_id IS NULL\nORDER BY l.dpd DESC;`,
        ordered: 'dpd',
        altSolutions: [
          `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nLEFT JOIN collection_activities a\n  ON a.loan_id = l.loan_id\nWHERE a.loan_id IS NULL\n  AND l.dpd > 0\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nWHERE l.dpd > 0\n  AND l.loan_id NOT IN (SELECT loan_id FROM collection_activities)\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nWHERE l.dpd > 0\n  AND NOT EXISTS (SELECT 1 FROM collection_activities a WHERE a.loan_id = l.loan_id)\nORDER BY l.dpd DESC;`
        ],
        wrong: [
          `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nLEFT JOIN collection_activities a\n  ON a.loan_id = l.loan_id\nWHERE l.dpd > 0\n  AND a.collector_id IS NULL\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nLEFT JOIN collection_activities a\n  ON a.loan_id = l.loan_id\nWHERE a.activity_id IS NULL\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nJOIN collection_activities a\n  ON a.loan_id = l.loan_id\nWHERE l.dpd > 0\n  AND a.activity_id IS NULL\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, l.product, l.dpd, l.outstanding\nFROM loans l\nLEFT JOIN collection_activities a\n  ON a.loan_id = l.loan_id\nWHERE l.dpd > 0\n  AND a.activity_id IS NULL\nORDER BY l.dpd;`
        ],
        traps: [
          { re: /^(?![\s\S]*\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b)[\s\S]*\bJOIN\b/i, msg: 'A plain <code>JOIN</code> keeps only loans that have an activity, so nothing is NULL. Use <code>LEFT JOIN</code>.' },
          { re: /a\.collector_id\s+IS\s+NULL/i, msg: '<code>collector_id</code> is also NULL on every Auto SMS, so you get loans that were contacted. Test <code>a.activity_id</code>.' },
          { re: /IS\s+NOT\s+NULL/i, msg: '<code>IS NOT NULL</code> keeps the loans that have an activity. You want the others.' },
          { re: /^(?![\s\S]*(dpd\s*(>|>=|<>|!=|BETWEEN)|[<>]=?\s*(l\.)?dpd\b|collectibility))[\s\S]*$/i, msg: 'Many loans that are paid on time have no activity either. Add <code>l.dpd &gt; 0</code>.' }
        ],
        hints: ['Two tests in <code>WHERE</code>: the loan is late, and no activity was found.', 'No activity means <code>a.activity_id</code> is NULL.', '<code>WHERE l.dpd &gt; 0 AND a.activity_id IS NULL</code>, then <code>ORDER BY l.dpd DESC;</code>'],
        win: `Nobody went to loan 140 in 579 days. I'll go myself.`,
        pattern: { sql: `SELECT a.col_a, a.col_b\nFROM table_a a
\nLEFT JOIN table_b b\n  ON b.key = a.key\nWHERE b.id IS NULL;`, note: 'Anti-join: rows in A with no match in B' }
      },
      {
        id: '3.9',
        title: 'Counting zeros',
        from: 'Fitri, Desk Call lead',
        teach: '<p>Hendra is new and has done nothing yet. After a <code>LEFT JOIN</code> he still has one row, with NULL on the right. <code>COUNT(*)</code> counts that row and says 1. <code>COUNT(a.activity_id)</code> skips NULL and says 0.</p>',
        ex: [
          ['SELECT b.branch_name, COUNT(k.collector_id) AS collector_count', 'For each branch, count the collectors found,'],
          ['FROM branches b', 'keeping every branch,'],
          ['LEFT JOIN collectors k', 'bringing in collectors where they exist,'],
          ['  ON k.branch_id = b.branch_id', 'matched on branch ID,'],
          ['GROUP BY b.branch_name', 'with one row per branch,'],
          ['ORDER BY collector_count;', 'and the fewest first.']
        ],
        task: 'How many activities did each of us log? All 33 people, also the zeros. <code>collector_name</code>, <code>team</code> and <code>activity_count</code>, lowest first.',
        starter: `SELECT k.collector_name, k.team, COUNT(____) AS activity_count\nFROM collectors k\n-- Write the LEFT JOIN and its ON in place of the blank below.\n____\nGROUP BY k.collector_name, k.team\nORDER BY activity_count;`,
        fill: [`a.activity_id`, `LEFT JOIN collection_activities a\n  ON a.collector_id = k.collector_id`],
        solution: `SELECT k.collector_name, k.team, COUNT(a.activity_id) AS activity_count\nFROM collectors k\nLEFT JOIN collection_activities a\n  ON a.collector_id = k.collector_id\nGROUP BY k.collector_name, k.team\nORDER BY activity_count;`,
        ordered: 'activity_count',
        altSolutions: [
          `SELECT k.collector_name, k.team, COUNT(a.collector_id) AS activity_count\nFROM collectors k\nLEFT JOIN collection_activities a\n  ON k.collector_id = a.collector_id\nGROUP BY k.collector_id, k.collector_name, k.team\nORDER BY COUNT(a.collector_id);`
        ],
        wrong: [
          `SELECT k.collector_name, k.team, COUNT(*) AS activity_count\nFROM collectors k\nLEFT JOIN collection_activities a\n  ON a.collector_id = k.collector_id\nGROUP BY k.collector_name, k.team\nORDER BY activity_count;`,
          `SELECT k.collector_name, k.team, COUNT(k.collector_id) AS activity_count\nFROM collectors k\nLEFT JOIN collection_activities a\n  ON a.collector_id = k.collector_id\nGROUP BY k.collector_name, k.team\nORDER BY activity_count;`,
          `SELECT k.collector_name, k.team, COUNT(a.activity_id) AS activity_count\nFROM collectors k\nJOIN collection_activities a\n  ON a.collector_id = k.collector_id\nGROUP BY k.collector_name, k.team\nORDER BY activity_count;`,
          `SELECT k.collector_name, k.team, COUNT(a.activity_id) AS activity_count\nFROM collectors k\nLEFT JOIN collection_activities a\n  ON a.collector_id = k.collector_id\nGROUP BY k.collector_name, k.team\nORDER BY activity_count DESC;`
        ],
        traps: [
          { re: /COUNT\s*\(\s*k\./i, msg: 'Columns from <code>k</code> are never NULL here, so everybody counts at least 1. Count a column from <code>a</code>.' },
          { re: /^(?![\s\S]*\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b)[\s\S]*\bJOIN\b/i, msg: 'A plain <code>JOIN</code> loses the zeros. Use <code>LEFT JOIN</code>.' }
        ],
        hints: ['Count a column that is NULL when there is no activity.', 'Then bring in <code>collection_activities a</code> with a join that keeps everybody, on <code>collector_id</code>.', '<code>COUNT(a.activity_id)</code>, and below it <code>LEFT JOIN collection_activities a ON a.collector_id = k.collector_id</code>'],
        win: 'I have a zero. So do the other leads.',
        pattern: { sql: `SELECT a.name, COUNT(b.id) AS n\nFROM table_a a\nLEFT JOIN table_b b\n  ON b.a_id = a.id\nGROUP BY a.name;`, note: 'Count matches, keeping the zeros' }
      },
      {
        id: '3.10',
        title: 'ON with two conditions',
        from: 'Pak Wayan, Branch Manager Denpasar',
        teach: '<p>A loan has one [[snapshot]] per month, so <code>loan_id</code> alone finds up to ten rows. Add the month to <code>ON</code> with <code>AND</code>.</p><p>Not to <code>WHERE</code>. There it throws out the loans that have no snapshot for that month.</p>',
        ex: [
          ['SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_sep', 'Show each loan\'s DPD today and at September month end,'],
          ['FROM loans l', 'starting from loans,'],
          ['JOIN loan_snapshots s', 'bringing in the snapshots, which we call s,'],
          ['  ON s.loan_id = l.loan_id', 'matched on loan ID,'],
          [`  AND s.snapshot_month = '2026-09'`, 'and for the 2026-09 month only,'],
          ['WHERE l.collectibility = 3;', 'for today\'s Kol 3 loans.']
        ],
        task: 'Did my branch get better since July? For loans with <code>branch_id = 9</code>: <code>loan_id</code>, <code>dpd_now</code> from <code>loans</code>, and <code>dpd_jul</code> from the <code>2026-07</code> snapshot. Every loan, with NULL where July is missing.',
        starter: `SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_jul\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.loan_id = ____\n  AND s.snapshot_month = ____\nWHERE l.branch_id = 9;`,
        fill: [`l.loan_id`, `'2026-07'`],
        solution: `SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_jul\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.loan_id = l.loan_id\n  AND s.snapshot_month = '2026-07'\nWHERE l.branch_id = 9;`,
        altSolutions: [
          `SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_jul\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.snapshot_month = '2026-07'\n  AND l.loan_id = s.loan_id\nWHERE l.branch_id = 9\nORDER BY l.loan_id;`
        ],
        wrong: [
          `SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_jul\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.loan_id = l.loan_id\nWHERE l.branch_id = 9\n  AND s.snapshot_month = '2026-07';`,
          `SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_jul\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.loan_id = l.loan_id\nWHERE l.branch_id = 9;`,
          `SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_jul\nFROM loans l\nJOIN loan_snapshots s\n  ON s.loan_id = l.loan_id\n  AND s.snapshot_month = '2026-07'\nWHERE l.branch_id = 9;`,
          `SELECT l.loan_id, l.dpd AS dpd_now, s.dpd AS dpd_jul\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.loan_id = l.loan_id\n  AND s.snapshot_month = '2026-06'\nWHERE l.branch_id = 9;`,
          `SELECT l.loan_id, s.dpd AS dpd_now, l.dpd AS dpd_jul\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.loan_id = l.loan_id\n  AND s.snapshot_month = '2026-07'\nWHERE l.branch_id = 9;`
        ],
        requires: [
          { re: /^(?![\s\S]*\b(l|loans)\.dpd\s+(AS\s+)?dpd_jul\b)(?![\s\S]*\b(s|loan_snapshots)\.dpd\s+(AS\s+)?dpd_now\b)[\s\S]*$/i, msg: 'The numbers are right, the names are swapped. <code>dpd_now</code> comes from <code>loans</code>, <code>dpd_jul</code> from the snapshot.' }
        ],
        traps: [
          { re: /^(?![\s\S]*\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b)[\s\S]*\bJOIN\b/i, msg: 'A plain <code>JOIN</code> drops the loans with no July snapshot. Use <code>LEFT JOIN</code>.' },
          { re: /\bWHERE\b[\s\S]*snapshot_month/i, msg: 'In <code>WHERE</code>, the month test throws out loans with no July snapshot. Put it in <code>ON</code>.' },
          { re: /^(?![\s\S]*snapshot_month)[\s\S]*$/, msg: 'Without a month you get every snapshot of every loan. Add the month to <code>ON</code> with <code>AND</code>.' }
        ],
        hints: ['The first blank finishes the loan match. The second says which month.', 'The month is text, so it needs single quotes.', `<code>l.loan_id</code> and <code>'2026-07'</code>`],
        win: 'Loans 121 and 221 have no July. Who do I call about that?',
        pattern: { sql: `SELECT l.loan_id, s.dpd\nFROM loans l\nLEFT JOIN loan_snapshots s\n  ON s.loan_id = l.loan_id\n  AND s.snapshot_month = '2026-09';`, note: 'Match one month: a second condition in ON' }
      },
      {
        id: '3.11',
        title: 'A table joined to itself',
        from: 'Eko, Agency lead',
        teach: '<p><code>supervisor_id</code> is the <code>collector_id</code> of somebody else in the same table. So you join the table to itself, a [[self-join]], and name both copies: <code>k</code> is the person, <code>boss</code> is the supervisor.</p>',
        ex: [
          ['SELECT boss.collector_name AS boss_name, COUNT(*) AS team_size', 'For each boss, count the people under them,'],
          ['FROM collectors k', 'starting from the staff copy,'],
          ['JOIN collectors boss', 'bringing in the boss copy,'],
          ['  ON k.supervisor_id = boss.collector_id', 'pairing each person with the row of their supervisor,'],
          ['GROUP BY boss.collector_name', 'with one row per boss,'],
          ['ORDER BY team_size DESC;', 'and the biggest team first.']
        ],
        task: `I'm drawing the org chart. Who reports to whom? <code>collector_name</code> and <code>boss_name</code> for all 33 people. If somebody has no boss, leave it NULL.`,
        starter: `SELECT k.collector_name, boss.collector_name AS boss_name\nFROM collectors k\nLEFT JOIN collectors boss\n  ON ____ = ____;`,
        fill: [`k.supervisor_id`, `boss.collector_id`],
        solution: `SELECT k.collector_name, boss.collector_name AS boss_name\nFROM collectors k\nLEFT JOIN collectors boss\n  ON k.supervisor_id = boss.collector_id;`,
        altSolutions: [
          `SELECT staff.collector_name, sup.collector_name AS boss_name\nFROM collectors AS staff\nLEFT JOIN collectors AS sup\n  ON sup.collector_id = staff.supervisor_id\nORDER BY staff.collector_name;`
        ],
        wrong: [
          `SELECT k.collector_name, boss.collector_name AS boss_name\nFROM collectors k\nJOIN collectors boss\n  ON k.supervisor_id = boss.collector_id;`,
          `SELECT k.collector_name, boss.collector_name AS boss_name\nFROM collectors k\nLEFT JOIN collectors boss\n  ON k.collector_id = boss.supervisor_id;`,
          `SELECT k.collector_name, boss.collector_name AS boss_name\nFROM collectors k\nLEFT JOIN collectors boss\n  ON k.collector_id = boss.collector_id;`,
          `SELECT collector_name, collector_name AS boss_name\nFROM collectors;`,
          `SELECT boss.collector_name AS collector_name, k.collector_name AS boss_name\nFROM collectors k\nLEFT JOIN collectors boss\n  ON k.supervisor_id = boss.collector_id;`
        ],
        requires: [
          { re: /^(?![\s\S]*\bk\.collector_name\s+(AS\s+)?boss_name\b)(?![\s\S]*\bboss\.collector_name\s+(AS\s+)?collector_name\b)[\s\S]*$/i, msg: 'The names are right, the columns are swapped. <code>collector_name</code> comes from <code>k</code>, <code>boss_name</code> comes from <code>boss</code>.' }
        ],
        traps: [
          { re: /^(?![\s\S]*\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b)[\s\S]*\bJOIN\b/i, msg: 'A plain <code>JOIN</code> drops the person with no boss, because NULL matches nothing. Use <code>LEFT JOIN</code>.' },
          { re: /k\.collector_id\s*=\s*boss\.supervisor_id|boss\.supervisor_id\s*=\s*k\.collector_id/i, msg: 'The other way round. Match <code>k.supervisor_id</code> to <code>boss.collector_id</code>.' },
          { re: /k\.collector_id\s*=\s*boss\.collector_id|boss\.collector_id\s*=\s*k\.collector_id/i, msg: 'This matches everybody to their own row, so they are all their own boss. Start from <code>k.supervisor_id</code>.' }
        ],
        hints: ['The person, <code>k</code>, carries the ID of the supervisor.', 'That ID has to be equal to the <code>collector_id</code> of the <code>boss</code> copy.', '<code>ON k.supervisor_id = boss.collector_id;</code>'],
        win: `Citra has nobody above her. She'll like that.`,
        pattern: { sql: `SELECT k.collector_name, boss.collector_name AS boss_name\nFROM collectors k\nLEFT JOIN collectors boss\n  ON k.supervisor_id = boss.collector_id;`, note: 'Self-join: two aliases on one table' }
      },
      {
        id: '3.12',
        title: 'Stack two lists',
        from: 'Fitri, Desk Call lead',
        teach: `<p>[[UNION ALL]] puts one list under another. Same number of columns, same order. The column names come from the first <code>SELECT</code>, and <code>ORDER BY</code> goes once, at the end.</p><p><code>'Payment'</code> in quotes puts that word on every row. Plain <code>UNION</code> drops repeated rows.</p>`,
        ex: [
          [`SELECT a.activity_date AS event_date, 'Activity' AS event_kind`, 'Show each activity date with the label Activity,'],
          ['FROM collection_activities a', 'from the activities table,'],
          ['WHERE a.loan_id = 18', 'for loan 18 only,'],
          ['UNION ALL', 'then stack underneath it'],
          [`SELECT p.payment_date, 'Payment'`, 'each payment date with the label Payment,'],
          ['FROM payments p', 'from the payments table,'],
          ['WHERE p.loan_id = 18', 'also for loan 18 only,'],
          ['ORDER BY event_date;', 'and sort the whole stack by date.']
        ],
        task: `I'm about to call the customer of loan 214. Activities and payments in one list, oldest first, repeats included: <code>event_date</code>, <code>event_kind</code> (<code>Activity</code> or <code>Payment</code>) and <code>detail</code> (<code>activity_type</code> or <code>channel</code>).`,
        starter: `SELECT a.activity_date AS event_date, 'Activity' AS event_kind, a.activity_type AS detail\nFROM collection_activities a\nWHERE a.loan_id = 214\n____\nSELECT ____, 'Payment', p.channel\nFROM payments p\nWHERE p.loan_id = 214\nORDER BY ____;`,
        fill: [`UNION ALL`, `p.payment_date`, `event_date`],
        solution: `SELECT a.activity_date AS event_date, 'Activity' AS event_kind, a.activity_type AS detail\nFROM collection_activities a\nWHERE a.loan_id = 214\nUNION ALL\nSELECT p.payment_date, 'Payment', p.channel\nFROM payments p\nWHERE p.loan_id = 214\nORDER BY event_date;`,
        ordered: 'event_date',
        altSolutions: [
          `SELECT p.payment_date AS event_date, 'Payment' AS event_kind, p.channel AS detail\nFROM payments p\nWHERE p.loan_id = 214\nUNION ALL\nSELECT a.activity_date, 'Activity', a.activity_type\nFROM collection_activities a\nWHERE a.loan_id = 214\nORDER BY 1;`
        ],
        wrong: [
          `SELECT a.activity_date AS event_date, 'Activity' AS event_kind, a.activity_type AS detail\nFROM collection_activities a\nWHERE a.loan_id = 214\nUNION\nSELECT p.payment_date, 'Payment', p.channel\nFROM payments p\nWHERE p.loan_id = 214\nORDER BY event_date;`,
          `SELECT a.activity_date AS event_date, 'Activity' AS event_kind, a.activity_type AS detail\nFROM collection_activities a\nWHERE a.loan_id = 214\nUNION ALL\nSELECT p.payment_date, 'Payment', p.channel\nFROM payments p\nORDER BY event_date;`,
          `SELECT a.activity_date AS event_date, 'Activity' AS event_kind, a.activity_type AS detail\nFROM collection_activities a\nWHERE a.loan_id = 214\nORDER BY event_date;`,
          `SELECT a.activity_date AS event_date, 'Activity' AS event_kind, a.activity_type AS detail\nFROM collection_activities a\nWHERE a.loan_id = 214\nUNION ALL\nSELECT p.payment_date, 'Payment', p.channel\nFROM payments p\nWHERE p.loan_id = 214\nORDER BY event_date DESC;`
        ],
        traps: [
          { re: /\bUNION\b(?!\s+ALL\b)/i, msg: '<code>UNION</code> drops rows that look the same, and here that costs you 2 real ones. Use <code>UNION ALL</code>.' },
          { re: /^(?:(?!WHERE)[\s\S])*WHERE[^;]*UNION\s+ALL(?:(?!WHERE)[\s\S])*$/i, msg: 'Each <code>SELECT</code> needs its own <code>WHERE</code>. The second one brings in the payments of every loan.' }
        ],
        hints: ['The first blank sits between the two queries.', 'The second is the date in <code>payments</code>. The last is what the first <code>SELECT</code> calls the date.', '<code>UNION ALL</code>, <code>p.payment_date</code> and <code>event_date</code>'],
        win: `Two WhatsApps, and the next day they paid. No call then, I'll text.`,
        pattern: { sql: `SELECT date_a AS event_date, 'A' AS kind\nFROM table_a\nUNION ALL\nSELECT date_b, 'B'\nFROM table_b\nORDER BY event_date;`, note: 'Stack two lists into one dated list' }
      },
      {
        id: '3.13',
        type: 'fix',
        title: 'The JOIN with no ON',
        from: 'Tasya, fellow trainee',
        teach: '<p>Without <code>ON</code> there is no rule, so every row pairs with every row. 502 loans times 12 branches is 6,024 rows, a [[cross join]]. SQLite gives no error, so look at the row count.</p>',
        other: `SQL Server, Oracle, PostgreSQL and BigQuery stop with an error when <code>ON</code> is missing. MySQL doesn't.`,
        ex: [
          ['SELECT COUNT(*) AS row_count', 'Count the rows,'],
          ['FROM loans l', 'starting from loans,'],
          ['JOIN branches b;', 'paired with branches with no ON, so every loan meets every branch.']
        ],
        task: 'Help. We have 4 Kol 3 loans and my list has 48 rows. Each loan once please, with its own branch: <code>loan_id</code>, <code>branch_name</code>, <code>dpd</code>.',
        starter: `SELECT l.loan_id, b.branch_name, l.dpd\nFROM loans l\nJOIN branches b\nWHERE l.collectibility = 3;`,
        solution: `SELECT l.loan_id, b.branch_name, l.dpd\nFROM loans l\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE l.collectibility = 3;`,
        altSolutions: [
          `SELECT l.loan_id, b.branch_name, l.dpd\nFROM loans l\nJOIN branches b\nWHERE l.collectibility = 3\n  AND l.branch_id = b.branch_id;`,
          `SELECT l.loan_id, b.branch_name, l.dpd\nFROM loans l\nJOIN branches b\n  USING (branch_id)\nWHERE l.collectibility = 3;`
        ],
        wrong: [
          `SELECT DISTINCT l.loan_id, b.branch_name, l.dpd\nFROM loans l\nJOIN branches b\nWHERE l.collectibility = 3;`,
          `SELECT l.loan_id, b.branch_name, l.dpd\nFROM loans l\nJOIN branches b\nWHERE l.collectibility = 3\nLIMIT 4;`,
          `SELECT l.loan_id, b.branch_name, l.dpd\nFROM loans l\nJOIN branches b\nWHERE l.collectibility = 3\nGROUP BY l.loan_id;`
        ],
        traps: [
          { re: /\bDISTINCT\b/i, msg: `<code>DISTINCT</code> doesn't help, every pair of loan and branch is a different row. The JOIN needs an <code>ON</code>.` },
          { re: /\bLIMIT\b/i, msg: '<code>LIMIT</code> hides rows, and the ones that stay have the wrong branch. The JOIN needs an <code>ON</code>.' },
          { re: /\bGROUP\s+BY\b/i, msg: 'Now you have 4 rows, but each with a random branch out of 12. The JOIN needs an <code>ON</code>.' }
        ],
        hints: ['Look at the <code>JOIN</code> line. What should come after it?', 'Both tables have a <code>branch_id</code>. Match them.', '<code>ON l.branch_id = b.branch_id</code>, right after <code>JOIN branches b</code>'],
        win: 'Four rows. I almost sent the other one to everybody.',
        pattern: { sql: `-- Row count far too big after a JOIN?\n-- Check that every JOIN has an ON.`, note: 'A JOIN with no ON multiplies rows' }
      },
      {
        id: '3.14',
        title: 'Write the JOINs yourself',
        from: 'Dian, Finance',
        teach: '<p>Nothing new, but the editor is empty. Start with the table whose rows you want. Add one table with its <code>ON</code>, run it, look at the row count, then add the next.</p>',
        ex: [
          ['SELECT a.activity_date, c.full_name, k.collector_name', 'Show the visit date, the customer and the collector,'],
          ['FROM collection_activities a', 'starting from activities, because we want one row per visit,'],
          ['JOIN loans l', 'bringing in the loan each visit was for,'],
          ['  ON l.loan_id = a.loan_id', 'matched on loan ID,'],
          ['JOIN customers c', 'then the customer who holds that loan,'],
          ['  ON c.customer_id = l.customer_id', 'matched on customer ID,'],
          ['JOIN collectors k', 'then the collector who made the visit,'],
          ['  ON k.collector_id = a.collector_id', 'matched on collector ID,'],
          [`WHERE a.activity_type = 'Visit'`, 'keeping only visits,'],
          [`  AND a.activity_date >= '2026-10-27';`, 'from 27 October onward.']
        ],
        task: `I'm checking the cash our collectors brought in. Every payment through channel <code>'Collector'</code> in October 2026: <code>payment_date</code>, <code>full_name</code>, <code>branch_name</code> and <code>amount</code>, oldest first.`,
        solution: `SELECT p.payment_date, c.full_name, b.branch_name, p.amount\nFROM payments p\nJOIN loans l\n  ON l.loan_id = p.loan_id\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nWHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31'\n  AND p.channel = 'Collector'\nORDER BY p.payment_date;`,
        ordered: 'payment_date',
        altSolutions: [
          `SELECT p.payment_date, c.full_name, b.branch_name, p.amount\nFROM customers c\nJOIN loans l\n  ON c.customer_id = l.customer_id\nJOIN payments p\n  ON l.loan_id = p.loan_id\nJOIN branches b\n  ON l.branch_id = b.branch_id\nWHERE p.channel = 'Collector'\n  AND p.payment_date >= '2026-10-01'\n  AND p.payment_date <= '2026-10-31'\nORDER BY p.payment_date ASC;`,
          `SELECT p.payment_date, c.full_name, b.branch_name, p.amount\nFROM payments p\nJOIN loans l\n  ON l.loan_id = p.loan_id\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nWHERE p.payment_date LIKE '2026-10%'\n  AND p.channel = 'Collector'\nORDER BY 1;`
        ],
        wrong: [
          `SELECT p.payment_date, c.full_name, b.branch_name, p.amount\nFROM payments p\nJOIN loans l\n  ON l.loan_id = p.loan_id\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nWHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31'\nORDER BY p.payment_date;`,
          `SELECT p.payment_date, c.full_name, b.branch_name, p.amount\nFROM payments p\nJOIN loans l\n  ON l.loan_id = p.loan_id\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nWHERE p.channel = 'Collector'\nORDER BY p.payment_date;`,
          `SELECT p.payment_date, c.full_name, b.branch_name, p.amount\nFROM payments p\nJOIN loans l\n  ON l.loan_id = p.loan_id\nJOIN customers c\n  ON c.customer_id = p.loan_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nWHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31'\n  AND p.channel = 'Collector'\nORDER BY p.payment_date;`,
          `SELECT p.payment_date, c.full_name, b.branch_name, p.amount\nFROM payments p\nJOIN loans l\n  ON l.loan_id = p.loan_id\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nWHERE p.payment_date BETWEEN '2026-10-01' AND '2026-10-31'\n  AND p.channel = 'Collector'\nORDER BY p.payment_date DESC;`
        ],
        traps: [
          { re: /\b(p\.loan_id\s*=\s*c\.customer_id|c\.customer_id\s*=\s*p\.loan_id|p\.loan_id\s*=\s*b\.branch_id|b\.branch_id\s*=\s*p\.loan_id)\b/i, msg: 'Those are different IDs. Join <code>payments</code> to <code>loans</code> first, and <code>loans</code> has the IDs for the other two.' },
          { re: /^(?![\s\S]*'Collector')[\s\S]*$/i, msg: `You have payments from every channel. Keep only <code>p.channel = 'Collector'</code>.` },
          { re: /^(?![\s\S]*2026-10)[\s\S]*$/i, msg: 'You have payments from every month. Keep only October 2026.' }
        ],
        hints: ['Start with <code>FROM payments p</code>. A payment has a <code>loan_id</code>, so <code>loans</code> comes next.', '<code>JOIN loans l ON l.loan_id = p.loan_id</code>. Then <code>customers</code> on <code>l.customer_id</code> for the name, and <code>branches</code> on <code>l.branch_id</code>.', `After the joins: <code>WHERE p.channel = 'Collector' AND p.payment_date BETWEEN '2026-10-01' AND '2026-10-31' ORDER BY p.payment_date;</code>`],
        win: 'Siti Tampubolon twice on the same day? Ah, two loans. Fine.',
        pattern: { sql: `SELECT p.col_a, c.col_a, b.col_a\nFROM payments p\nJOIN loans l\n  ON l.loan_id = p.loan_id\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id;`, note: 'Reach two tables through one middle table' }
      },
      {
        id: '3.15',
        title: 'Keep going after a LEFT JOIN',
        from: 'Yusuf, Field team lead',
        teach: '<p><code>loan_assignments</code> says who has which loan. An assignment is active while its <code>unassigned_date</code> is NULL.</p><p>If nobody has the loan, <code>collector_id</code> is NULL, and NULL matches nothing. A plain <code>JOIN</code> to <code>collectors</code> would drop the loan, so use <code>LEFT JOIN</code> again.</p>',
        ex: [
          ['SELECT c.customer_id, l.loan_id, b.branch_name', 'Show each customer, their loan and its branch,'],
          ['FROM customers c', 'keeping every customer,'],
          ['LEFT JOIN loans l', 'bringing in loans where they exist,'],
          ['  ON l.customer_id = c.customer_id', 'matched on customer ID,'],
          ['LEFT JOIN branches b', 'then bringing in the branch, still keeping every row,'],
          ['  ON b.branch_id = l.branch_id', 'matched on branch ID,'],
          ['WHERE c.customer_id >= 400;', 'for customer_id 400 or higher.']
        ],
        task: 'Who has the Kol 4 loans right now? <code>loan_id</code>, <code>dpd</code> and <code>collector_name</code>. Only active assignments, where <code>unassigned_date</code> is NULL. If nobody has the loan, keep it with a NULL.',
        starter: `SELECT l.loan_id, l.dpd, k.collector_name\nFROM loans l\nLEFT JOIN loan_assignments g\n  ON g.loan_id = ____\n  AND g.unassigned_date IS NULL\n____ collectors k\n  ON k.collector_id = ____\nWHERE l.collectibility = 4;`,
        fill: [`l.loan_id`, `LEFT JOIN`, `g.collector_id`],
        solution: `SELECT l.loan_id, l.dpd, k.collector_name\nFROM loans l\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nLEFT JOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 4;`,
        altSolutions: [
          `SELECT l.loan_id, l.dpd, k.collector_name\nFROM loans AS l\nLEFT OUTER JOIN loan_assignments AS g\n  ON l.loan_id = g.loan_id\n  AND g.unassigned_date IS NULL\nLEFT OUTER JOIN collectors AS k\n  ON g.collector_id = k.collector_id\nWHERE l.collectibility = 4\nORDER BY l.dpd DESC;`
        ],
        wrong: [
          `SELECT l.loan_id, l.dpd, k.collector_name\nFROM loans l\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nJOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 4;`,
          `SELECT l.loan_id, l.dpd, k.collector_name\nFROM loans l\nJOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nJOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 4;`,
          `SELECT l.loan_id, l.dpd, k.collector_name\nFROM loans l\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\nLEFT JOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 4;`
        ],
        traps: [
          { re: /LEFT\s+(?:OUTER\s+)?JOIN\s+loan_assignments\b(?:(?!\b(?:LEFT\s+|OUTER\s+|RIGHT\s+)?JOIN\b)[\s\S])*\bJOIN\s+collectors\b/i, msg: 'The plain <code>JOIN</code> to <code>collectors</code> drops the NULL row again. Make it a <code>LEFT JOIN</code> too.' },
          { re: /^(?![\s\S]*\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b)[\s\S]*\bJOIN\b/i, msg: 'A plain <code>JOIN</code> drops the loan nobody has. Use <code>LEFT JOIN</code> both times.' },
          { re: /^(?![\s\S]*unassigned_date)[\s\S]*$/i, msg: 'You also have assignments that ended. Keep only those where <code>unassigned_date</code> is NULL.' }
        ],
        hints: ['<code>loans</code> and <code>loan_assignments</code> share <code>loan_id</code>. <code>loan_assignments</code> and <code>collectors</code> share <code>collector_id</code>.', 'The second join has to keep a loan with no collector too.', '<code>l.loan_id</code>, <code>LEFT JOIN</code> and <code>g.collector_id</code>'],
        win: `Nobody has loan 272, and it's 178 days late. It goes to somebody today.`,
        pattern: { sql: `SELECT a.col_a, c.col_a\nFROM table_a a\nLEFT JOIN middle_table b\n  ON b.a_id = a.id\n  AND b.end_date IS NULL\nLEFT JOIN table_c c\n  ON c.id = b.c_id;`, note: 'After a LEFT JOIN, keep joining with LEFT JOIN' }
      },
      {
        id: '3.16',
        checkpoint: true,
        title: 'Checkpoint: the daily call list',
        from: 'Fitri, Desk Call lead',
        teach: '<p>Everything from this level in one query, from an empty editor. For each join, decide what happens to a row with no match: out, or stay with NULL.</p>',
        task: `Today's call list, every Kol 2 loan: <code>loan_id</code>, <code>full_name</code>, <code>phone</code>, <code>branch_name</code>, <code>dpd</code>, <code>collector_name</code>. Active assignments only (<code>unassigned_date</code> is NULL). No collector, NULL. Two collectors, two rows. Longest overdue first.`,
        solution: `SELECT l.loan_id, c.full_name, c.phone, b.branch_name, l.dpd, k.collector_name\nFROM loans l\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nLEFT JOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 2\nORDER BY l.dpd DESC;`,
        ordered: 'dpd',
        altSolutions: [
          `SELECT l.loan_id, c.full_name, c.phone, b.branch_name, l.dpd, k.collector_name\nFROM loans l\nLEFT JOIN customers c\n  ON l.customer_id = c.customer_id\nLEFT JOIN branches b\n  ON l.branch_id = b.branch_id\nLEFT JOIN loan_assignments g\n  ON l.loan_id = g.loan_id\n  AND g.unassigned_date IS NULL\nLEFT JOIN collectors k\n  ON g.collector_id = k.collector_id\nWHERE l.collectibility = 2\nORDER BY l.dpd DESC, l.loan_id;`
        ],
        wrong: [
          `SELECT l.loan_id, c.full_name, c.phone, b.branch_name, l.dpd, k.collector_name\nFROM loans l\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nJOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nJOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 2\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, c.full_name, c.phone, b.branch_name, l.dpd, k.collector_name\nFROM loans l\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\nLEFT JOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 2\n  AND g.unassigned_date IS NULL\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, c.full_name, c.phone, b.branch_name, l.dpd, k.collector_name\nFROM loans l\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\nLEFT JOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 2\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, c.full_name, c.phone, b.branch_name, l.dpd, k.collector_name\nFROM loans l\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nJOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 2\nORDER BY l.dpd DESC;`,
          `SELECT l.loan_id, c.full_name, c.phone, b.branch_name, l.dpd, k.collector_name\nFROM loans l\nJOIN customers c\n  ON c.customer_id = l.customer_id\nJOIN branches b\n  ON b.branch_id = l.branch_id\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nLEFT JOIN collectors k\n  ON k.collector_id = g.collector_id\nWHERE l.collectibility = 2\nORDER BY l.dpd;`
        ],
        traps: [
          { re: /\bWHERE\b[\s\S]*unassigned_date/i, msg: 'In <code>WHERE</code> this drops loans whose assignments have all ended. Put it in the <code>ON</code> of <code>loan_assignments</code>.' },
          { re: /^(?![\s\S]*unassigned_date)[\s\S]*$/i, msg: 'You also have assignments that ended. Keep only those where <code>unassigned_date</code> is NULL.' },
          { re: /^(?![\s\S]*\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b)[\s\S]*\bJOIN\b/i, msg: 'A plain <code>JOIN</code> to the assignments drops loans with no collector. Use <code>LEFT JOIN</code>.' },
          { re: /LEFT\s+(?:OUTER\s+)?JOIN\s+loan_assignments\b(?:(?!\b(?:LEFT\s+|OUTER\s+|RIGHT\s+)?JOIN\b)[\s\S])*\bJOIN\s+collectors\b/i, msg: 'The plain <code>JOIN</code> to <code>collectors</code> drops the NULL rows again. Make it a <code>LEFT JOIN</code> too.' }
        ],
        hints: ['<code>FROM loans l</code>, then a plain <code>JOIN</code> to <code>customers</code> and to <code>branches</code>. Those always match.', 'Then <code>LEFT JOIN</code> to <code>loan_assignments g</code>, on <code>loan_id</code> and <code>g.unassigned_date IS NULL</code>. <code>collectors</code> comes after that.', '<code>LEFT JOIN collectors k ON k.collector_id = g.collector_id</code>, then <code>WHERE l.collectibility = 2</code> and <code>ORDER BY l.dpd DESC;</code>'],
        win: `22 have no collector, and three have two. I'll sort that out first.`,
        pattern: { sql: `SELECT l.loan_id, c.full_name, k.collector_name\nFROM loans l\nJOIN customers c\n  ON c.customer_id = l.customer_id\nLEFT JOIN loan_assignments g\n  ON g.loan_id = l.loan_id\n  AND g.unassigned_date IS NULL\nLEFT JOIN collectors k\n  ON k.collector_id = g.collector_id;`, note: 'Loans with their current collector, keeping the unassigned' }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
