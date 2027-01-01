/* Level 1: pull exactly the rows and columns someone asks for. */
(function (root) {
  /* The browser engine can read "KTA" as text and return the right rows. Node refuses it, so the harness never sees this fire. */
  const SINGLE_QUOTES = { re: /^[^"]*$/, msg: 'The rows are right, but use single quotes around text. Many databases read double quotes as a column name and stop with an error.' };
  /* Six loans have a stored Kol that disagrees with DPD (planted for Level 7), so a DPD test is not the same as a grade test. */
  const GRADE_TRAP = { re: /\bdpd\s*(>|BETWEEN\b)/i, msg: `The request is about the grade, so test <code>collectibility</code>. A few stored grades don't match <code>dpd</code>, so a test on <code>dpd</code> can bring the wrong rows.` };
  const NOT_WRITTEN_OFF = { re: /\bNOT\s*\(?\s*status\b|\bstatus\s*(<>|!=)|\bstatus\s+NOT\s+IN\b/i, msg: `Right today, because these loans are all Active or Written Off. Another status would count too, so test <code>'Written Off'</code> with <code>NOT</code> or <code>&lt;&gt;</code>.` };
  const OVER_90 = /\bdpd\s*>\s*90\b|\bdpd\s*>=\s*91\b|\b90\s*<\s*dpd\b|\b91\s*<=\s*dpd\b|\bNOT\s+dpd\s*<=\s*90\b|\bNOT\s+dpd\s*<\s*91\b/i;

  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 1,
    title: 'Pull and Filter',
    rank: 'Data Reader',
    tagline: 'People call and want a list. Pull the right rows.',
    goal: 'Pick columns, filter rows, sort them, keep the top ones.',
    terms: {
      'wildcard': 'A symbol that stands for any text. In LIKE it is %.',
      'secured loan': 'A loan with a house or a vehicle behind it. The bank can take it if nobody pays.',
      'unsecured loan': 'A loan with nothing behind it, such as a KTA or a credit card.',
      'collection': 'Contacting customers who pay late, and getting the money in.',
      'collector': 'Somebody who contacts customers about late payments.',
      'collateral': `The house, vehicle or other asset the bank can take if the loan isn't paid.`
    },
    lessons: [
      {
        id: '1.1',
        title: 'Your first query from blanks',
        from: 'Citra, Head of Collection',
        teach: '<p>Click a blank (<code>____</code>) and type. Tab jumps to the next one. First the columns, then the table. A line that starts with <code>--</code> is a note, the database skips it. <code>;</code> marks the end of a query.</p>',
        phone: [[`Click a blank (<code>____</code>) and type. Tab jumps to the next one.`, `Tap a blank (<code>____</code>) and type. The key Next blank above the keyboard takes you to the next one.`]],
        ex: [['SELECT branch_name, region', 'Show each branch name and its region'], ['FROM branches;', 'from the branches table.']],
        task: `I need the staff list. Everybody's <code>collector_name</code> and <code>team</code>, from <code>collectors</code>.`,
        starter: `-- Fill in the three blanks, then press Run\nSELECT ____, ____\nFROM ____;`,
        fill: ['collector_name', 'team', 'collectors'],
        solution: `SELECT collector_name, team\nFROM collectors;`,
        altSolutions: [`SELECT team, collector_name\nFROM collectors;`],
        wrong: [`SELECT collector_name\nFROM collectors;`, `SELECT *\nFROM collectors;`, `SELECT collector_name, team\nFROM branches;`, `SELECT collector_name team\nFROM collectors;`],
        traps: [
          { re: /\bFROM\s+collector\b/i, msg: 'The table name is plural: <code>collectors</code>.' },
          { re: /collector_name\s+team\b/i, msg: 'A comma is missing. Without it, <code>team</code> becomes a new name for the first column, and you get only one column.' }
        ],
        hints: ['Columns go after <code>SELECT</code>, the table goes after <code>FROM</code>.', 'The blanks are <code>collector_name</code>, <code>team</code> and <code>collectors</code>.'],
        win: 'Thanks. Desk Call phones people, Field visits them, Agency is an outside company.',
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name;`, note: 'Build a query: columns first, then the table' }
      },
      {
        id: '1.2',
        title: 'Keep only the rows you need',
        from: 'Citra, Head of Collection',
        teach: '<p><code>WHERE</code> keeps only the rows that pass a test: column, symbol, value, like <code>branch_id = 7</code>. It goes after <code>FROM</code>.</p>',
        ex: [['SELECT collector_name, team', 'Show each collector name and team'], ['FROM collectors', 'from the collectors table,'], ['WHERE branch_id = 7;', 'keeping only the rows where the branch ID is 7.']],
        task: `I'm at branch 4 tomorrow. Which [[collectors|collector]] work there? <code>collector_name</code> and <code>team</code>, for <code>branch_id</code> 4.`,
        starter: `SELECT collector_name, team\nFROM collectors\nWHERE ____ = ____;`,
        fill: ['branch_id', '4'],
        solution: `SELECT collector_name, team\nFROM collectors\nWHERE branch_id = 4;`,
        wrong: [`SELECT collector_name, team\nFROM collectors\nWHERE branch_id = 7;`, `SELECT collector_name, team\nFROM collectors\nWHERE collector_id = 4;`, `SELECT collector_name, team\nFROM collectors;`, `SELECT collector_name\nFROM collectors\nWHERE branch_id = 4;`],
        traps: [
          { re: /\bcollector_id\s*=/i, msg: '<code>collector_id</code> is one person. The branch number is in <code>branch_id</code>.' }
        ],
        hints: ['The branch number is in <code>branch_id</code>. A number needs no quotes.', 'The blanks are <code>branch_id</code> and <code>4</code>.'],
        win: `Five people. I'll bring five coffees.`,
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name\nWHERE col_c = 5;`, note: 'Keep only the rows that pass a test' }
      },
      {
        id: '1.3',
        title: 'The loan grade, Kol',
        from: 'Citra, Head of Collection',
        teach: `<p>[[DPD]] is days past due. [[Kol]] is the loan's grade, in the column <code>collectibility</code>.</p><table class="plain"><tr><th>Kol</th><th>Name</th><th>DPD</th></tr><tr><td>1</td><td>Lancar</td><td>0</td></tr><tr><td>2</td><td>Dalam Perhatian Khusus</td><td>1 to 90</td></tr><tr><td>3</td><td>Kurang Lancar</td><td>91 to 120</td></tr><tr><td>4</td><td>Diragukan</td><td>121 to 180</td></tr><tr><td>5</td><td>Macet</td><td>over 180</td></tr></table>`,
        ex: [['SELECT loan_id, dpd, collectibility', 'Show each loan ID, days past due and grade'], ['FROM loans', 'from the loans table,'], ['WHERE collectibility = 3;', 'keeping only the Kol 3 loans.']],
        task: `It's Monday, so I want the worst loans. Every [[Kol 5]] loan, with <code>loan_id</code>, <code>product</code>, <code>dpd</code> and <code>collectibility</code>.`,
        starter: `SELECT loan_id, product, dpd, collectibility\nFROM loans\nWHERE ____ = ____;`,
        fill: ['collectibility', '5'],
        solution: `SELECT loan_id, product, dpd, collectibility\nFROM loans\nWHERE collectibility = 5;`,
        wrong: [`SELECT loan_id, product, dpd, collectibility\nFROM loans\nWHERE dpd = 5;`, `SELECT loan_id, product, dpd, collectibility\nFROM loans\nWHERE collectibility = 4;`, `SELECT loan_id, product, dpd, collectibility\nFROM loans\nWHERE collectibility = 'Kol 5';`, `SELECT loan_id, product, dpd, collectibility\nFROM loans;`, `SELECT loan_id, product, dpd, collectibility\nFROM loans\nWHERE dpd > 180;`],
        traps: [
          { re: /\bdpd\s*=\s*5\b/i, msg: '<code>dpd</code> counts days, so this finds loans that are 5 days late. The grade is in <code>collectibility</code>.' },
          GRADE_TRAP,
          { re: /'Kol\s*5'/i, msg: 'The column holds the number 5, without the word Kol. Write <code>collectibility = 5</code>.' }
        ],
        hints: ['The grade is in <code>collectibility</code>, as a plain number from 1 to 5.', 'The blanks are <code>collectibility</code> and <code>5</code>.'],
        win: 'Thirty-seven. There goes my Monday.',
        pattern: { sql: `SELECT col_a, col_b\nFROM loans\nWHERE collectibility = 5;`, note: 'Filter on the Kol grade, which is a number' }
      },
      {
        id: '1.4',
        title: 'Filter with text',
        from: 'Dian, Finance',
        teach: `<p>Text goes in single quotes and must match exactly: <code>'field'</code> doesn't find <code>Field</code>.</p><p>A [[write-off]] is a loan the bank has booked as a loss. Its <code>status</code> is <code>Written Off</code>. The customer still owes the [[outstanding]] balance.</p>`,
        ex: [['SELECT branch_name, region', 'Show each branch name and region'], ['FROM branches', 'from the branches table,'], [`WHERE region = 'Jawa Timur';`, 'keeping only the rows where the region is exactly Jawa Timur.']],
        task: `I'm closing the month. Every written-off loan, please: <code>loan_id</code>, <code>product</code>, <code>outstanding</code>, <code>write_off_date</code>. The blank takes the whole value, quotes included.`,
        starter: `SELECT loan_id, product, outstanding, write_off_date\nFROM loans\nWHERE status = ____;`,
        fill: [`'Written Off'`],
        solution: `SELECT loan_id, product, outstanding, write_off_date\nFROM loans\nWHERE status = 'Written Off';`,
        wrong: [`SELECT loan_id, product, outstanding, write_off_date\nFROM loans\nWHERE status = 'written off';`, `SELECT loan_id, product, outstanding, write_off_date\nFROM loans\nWHERE status = 'Written-Off';`, `SELECT loan_id, product, outstanding, write_off_date\nFROM loans\nWHERE status = Written Off;`, `SELECT loan_id, product, outstanding, write_off_date\nFROM loans\nWHERE status = "Written Off";`, `SELECT loan_id, product, outstanding, write_off_date\nFROM loans\nWHERE status = 'Active';`],
        requires: [SINGLE_QUOTES, { re: /'Written Off'/, msg: `The rows are right. Write an exact match: <code>status = 'Written Off'</code>, with these capitals and single quotes.` }],
        traps: [
          { re: /status\s*=\s*Written\b/i, msg: `Text needs single quotes around it: <code>'Written Off'</code>.` },
          { re: /Written-Off/i, msg: `There's a space in it and no hyphen: <code>'Written Off'</code>.` }
        ],
        hints: ['The value is text, so it needs quotes.', 'Copy it exactly, with the capitals and the space: Written Off.', `The last line is <code>WHERE status = 'Written Off';</code>`],
        win: `Two have no date. I'll find out who forgot.`,
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b = 'Exact Text';`, note: 'Filter on text with single quotes' }
      },
      {
        id: '1.5',
        title: 'More than, less than',
        from: 'Budi, Field Collection lead',
        teach: '<p>A test can do more than <code>=</code>:</p><table class="plain"><tr><th>Symbol</th><th>Means</th></tr><tr><td><code>&gt;</code></td><td>more than</td></tr><tr><td><code>&lt;</code></td><td>less than</td></tr><tr><td><code>&gt;=</code></td><td>this much or more</td></tr><tr><td><code>&lt;=</code></td><td>this much or less</td></tr><tr><td><code>&lt;&gt;</code></td><td>not equal</td></tr></table><p>Watch the edge. <code>&gt; 90</code> leaves out 90 itself, <code>&gt;= 90</code> keeps it.</p>',
        ex: [['SELECT loan_id, product, interest_rate', 'Show each loan ID, product and interest rate'], ['FROM loans', 'from the loans table,'], ['WHERE interest_rate >= 26;', 'keeping only rates of 26 percent or more.']],
        task: 'My team takes the hard cases. Give me every loan more than 90 days past due, written off or not. <code>loan_id</code>, <code>product</code>, <code>dpd</code>, <code>outstanding</code>.',
        starter: `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE ____ ____ ____;`,
        fill: ['dpd', '>', '90'],
        solution: `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE dpd > 90;`,
        altSolutions: [`SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE dpd >= 91;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE 90 < dpd;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE NOT dpd <= 90;`],
        wrong: [`SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE dpd < 90;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE dpd >= 90;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE dpd > 180;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE collectibility > 2;`],
        requires: [{ re: OVER_90, msg: 'Right today, because no loan is at exactly 90. The request says more than 90, so write <code>dpd &gt; 90</code>.' }],
        traps: [
          { re: /\bdpd\s*<\s*90\b/i, msg: 'Wrong way round. <code>&lt;</code> means less than, so this finds the loans that are less late.' },
          { re: /\bcollectibility\b/i, msg: 'Kol is close, but the request is about days. Test <code>dpd</code>.' }
        ],
        hints: ['The days past due are in <code>dpd</code>, and more than is <code>&gt;</code>.', 'The blanks are <code>dpd</code>, <code>&gt;</code> and <code>90</code>.'],
        win: '64 loans, and there are 13 of us. Send it anyway.',
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b > 90;`, note: 'Compare with > < >= <= <>' }
      },
      {
        id: '1.6',
        title: 'Two tests with AND',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>AND</code> keeps a row only when both tests pass. Each test needs its own column, symbol and value.</p><p>A [[KTA]] is a personal loan with no [[collateral]], so there is no house or car to take.</p>',
        ex: [['SELECT loan_id, product, status', 'Show each loan ID, product and status'], ['FROM loans', 'from the loans table,'], [`WHERE product = 'Kartu Kredit'`, 'keeping the credit card loans'], [`  AND status = 'Written Off';`, 'that have also been written off.']],
        task: 'The KTA loans are getting worse. Which ones are more than 30 days past due? Any status. I need <code>loan_id</code>, <code>product</code>, <code>dpd</code> and <code>outstanding</code>.',
        starter: `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE product = ____\n  AND ____ > ____;`,
        fill: [`'KTA'`, 'dpd', '30'],
        solution: `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd > 30;`,
        altSolutions: [`SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE dpd > 30\n  AND product = 'KTA';`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND NOT dpd <= 30;`],
        wrong: [`SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  OR dpd > 30;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE product = 'KTA';`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE dpd > 30;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd >= 30;`, `SELECT loan_id, product, dpd, outstanding\nFROM loans\nWHERE product = "KTA"\n  AND dpd > 30;`],
        requires: [SINGLE_QUOTES, { re: /\bdpd\s*>\s*30\b|\bdpd\s*>=\s*31\b|\b30\s*<\s*dpd\b|\b31\s*<=\s*dpd\b|\bNOT\s+dpd\s*<=\s*30\b|\bNOT\s+dpd\s*<\s*31\b/i, msg: 'Right today, because no loan is at exactly 30. The request says more than 30, so write <code>dpd &gt; 30</code>.' }],
        traps: [
          { re: /\bOR\b/i, msg: '<code>OR</code> needs only one test to pass, so you get every KTA and every late loan. Use <code>AND</code>.' },
          { re: /'KTA'\s+AND\s+>/i, msg: 'The second test needs its own column: <code>AND dpd &gt; 30</code>.' }
        ],
        hints: ['Text gets single quotes. The second test is on <code>dpd</code>.', `The blanks are <code>'KTA'</code>, <code>dpd</code> and <code>30</code>.`],
        win: 'Got it. Send it to Gita too, please.',
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b = 'x'\n  AND col_c > 30;`, note: 'Both tests must pass' }
      },
      {
        id: '1.7',
        title: 'Either test with OR',
        from: 'Lina, Legal',
        teach: `<p><code>OR</code> keeps a row when one of the tests passes. Write both tests in full: <code>city = 'Medan' OR city = 'Malang'</code>.</p><p>[[KPR]] is a home loan, [[KKB]] a vehicle loan. One loan is never both, so <code>AND</code> would find nothing.</p>`,
        ex: [['SELECT branch_name, region', 'Show each branch name and region'], ['FROM branches', 'from the branches table,'], [`WHERE region = 'Sumatera'`, 'keeping the rows in Sumatera'], [`   OR region = 'Sulawesi';`, 'or the rows in Sulawesi.']],
        task: `I'm checking the papers for the houses and the cars. Send me all [[secured loans|secured loan]], so KPR or KKB, any status: <code>loan_id</code>, <code>product</code>, <code>outstanding</code>.`,
        starter: `SELECT loan_id, product, outstanding\nFROM loans\nWHERE product = ____\n   OR product = ____;`,
        fill: [`'KPR'`, `'KKB'`],
        solution: `SELECT loan_id, product, outstanding\nFROM loans\nWHERE product = 'KPR'\n   OR product = 'KKB';`,
        altSolutions: [`SELECT loan_id, product, outstanding\nFROM loans\nWHERE product = 'KKB'\n   OR product = 'KPR';`, `SELECT loan_id, product, outstanding\nFROM loans\nWHERE product IN ('KPR', 'KKB');`],
        wrong: [`SELECT loan_id, product, outstanding\nFROM loans\nWHERE product = 'KPR'\n   OR 'KKB';`, `SELECT loan_id, product, outstanding\nFROM loans\nWHERE product = 'KPR'\n  AND product = 'KKB';`, `SELECT loan_id, product, outstanding\nFROM loans\nWHERE product = 'KPR';`, `SELECT loan_id, product, outstanding\nFROM loans\nWHERE product = "KPR"\n   OR product = "KKB";`],
        requires: [SINGLE_QUOTES],
        traps: [
          { re: /\bOR\s+'/i, msg: 'Each side of <code>OR</code> needs a full test. Write <code>product =</code> again before the second value.' },
          { re: /'\s+AND\s+product\b/i, msg: 'No loan is KPR and KKB at once, so <code>AND</code> finds nothing. Use <code>OR</code>.' }
        ],
        hints: [`A loan counts if it's one product or the other.`, 'Both tests are on <code>product</code>, and both values need single quotes.', `The blanks are <code>'KPR'</code> and <code>'KKB'</code>.`],
        win: `That's more paper than I thought. Thanks.`,
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b = 'x'\n   OR col_b = 'y';`, note: 'Either test can pass' }
      },
      {
        id: '1.8',
        title: 'A neater OR with IN',
        from: 'Budi, Field Collection lead',
        teach: `<p><code>IN</code> replaces several ORs on one column. These two are the same:</p><p><code>product = 'KPR' OR product = 'KKB'</code><br><code>product IN ('KPR', 'KKB')</code></p>`,
        ex: [['SELECT branch_name, region', 'Show each branch name and region'], ['FROM branches', 'from the branches table,'], [`WHERE region IN ('Sumatera', 'Sulawesi', 'Bali Nusra');`, 'keeping the rows whose region is on this list.']],
        task: `Who works outside the office? That's the teams <code>Field</code> and <code>Agency</code>. Do it with <code>IN</code>: <code>collector_name</code>, <code>team</code>, <code>branch_id</code>.`,
        starter: `SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN (____, ____);`,
        fill: [`'Field'`, `'Agency'`],
        solution: `SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN ('Field', 'Agency');`,
        altSolutions: [`SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN ('Agency', 'Field');`],
        wrong: [`SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team = 'Field'\n   OR team = 'Agency';`, `SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN ('Field');`, `SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN ('field', 'agency');`, `SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN (Field, Agency);`, `SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN ('Field, Agency');`, `SELECT collector_name, team, branch_id\nFROM collectors\nWHERE team IN ("Field", "Agency");`],
        requires: [SINGLE_QUOTES, { re: /\bIN\s*\(/i, msg: 'The rows are right. Now write it shorter, with <code>IN</code>.' }],
        traps: [
          { re: /\bIN\s*\(\s*'[^']*,[^']*'\s*\)/i, msg: `That's one long text. Each value needs its own quotes: <code>('Field', 'Agency')</code>.` }
        ],
        hints: ['Team names are text, so each one gets its own single quotes.', `The blanks are <code>'Field'</code> and <code>'Agency'</code>.`],
        win: 'And nobody in Palembang. That explains a lot.',
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b IN ('x', 'y', 'z');`, note: 'Match any value in a list' }
      },
      {
        id: '1.9',
        title: 'Number ranges with BETWEEN',
        from: 'Fitri, Desk Call lead',
        teach: `<p><code>BETWEEN low AND high</code> keeps everything in the range, both ends included. The smaller value goes first. This <code>AND</code> belongs to <code>BETWEEN</code>, it doesn't start a new test.</p>`,
        ex: [['SELECT loan_id, interest_rate', 'Show each loan ID and interest rate'], ['FROM loans', 'from the loans table,'], ['WHERE interest_rate BETWEEN 26 AND 27;', 'keeping rates from 26 to 27 percent, both included.']],
        task: 'My callers take the KTA loans from 31 to 60 days past due, both included. Use <code>BETWEEN</code>. Show <code>loan_id</code>, <code>dpd</code> and <code>outstanding</code>.',
        starter: `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd BETWEEN ____ AND ____;`,
        fill: ['31', '60'],
        solution: `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd BETWEEN 31 AND 60;`,
        altSolutions: [`SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE dpd BETWEEN 31 AND 60\n  AND product = 'KTA';`],
        wrong: [`SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd BETWEEN 60 AND 31;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd BETWEEN 30 AND 60;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd BETWEEN 31 AND 59;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE dpd BETWEEN 31 AND 60;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KTA'\n  AND dpd >= 31\n  AND dpd <= 60;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = "KTA"\n  AND dpd BETWEEN 31 AND 60;`],
        requires: [SINGLE_QUOTES, { re: /\bBETWEEN\b/i, msg: 'The rows are right. Write the range with <code>BETWEEN</code> this time.' }, { re: /\bBETWEEN\s+31\s+AND\s+60\b/i, msg: 'Right today, because no KTA loan is at the edge. The range is 31 to 60, so write <code>BETWEEN 31 AND 60</code>.' }],
        traps: [
          { re: /BETWEEN\s+60\b/i, msg: 'The smaller value goes first. The other way round, nothing fits.' }
        ],
        hints: ['The product test is already there. You need the two ends of the range.', 'The blanks are <code>31</code> and <code>60</code>.'],
        win: `Good. We'll be done before lunch.`,
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b BETWEEN 31 AND 60;`, note: 'A number range, both ends included' }
      },
      {
        id: '1.10',
        title: 'Date ranges with BETWEEN',
        from: 'Dian, Finance',
        teach: `<p>Dates here are text, written year-month-day: <code>'2026-10-07'</code>. They sort in the right order, so <code>BETWEEN</code> works. Use single quotes, and two digits for month and day.</p>`,
        other: `On Oracle, put the word DATE in front: <code>DATE '2026-10-01'</code>.`,
        ex: [['SELECT collector_name, hired_date', 'Show each collector name and hire date'], ['FROM collectors', 'from the collectors table,'], [`WHERE hired_date BETWEEN '2020-01-01' AND '2020-12-31';`, 'keeping anyone hired from the first to the last day of 2020.']],
        task: `I'm checking cash that came in through collectors. Payments with <code>channel</code> <code>Collector</code>, 1 to 7 October 2026, both days included, with <code>BETWEEN</code>. Show <code>payment_id</code>, <code>loan_id</code>, <code>payment_date</code>, <code>amount</code>.`,
        starter: `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date BETWEEN ____ AND ____;`,
        fill: [`'2026-10-01'`, `'2026-10-07'`],
        solution: `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date BETWEEN '2026-10-01' AND '2026-10-07';`,
        altSolutions: [`SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE payment_date BETWEEN '2026-10-01' AND '2026-10-07'\n  AND channel = 'Collector';`],
        wrong: [`SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date BETWEEN 2026-10-01 AND 2026-10-07;`, `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date BETWEEN '2026-10-07' AND '2026-10-01';`, `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date BETWEEN '2026-10-02' AND '2026-10-06';`, `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE payment_date BETWEEN '2026-10-01' AND '2026-10-07';`, `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date >= '2026-10-01'\n  AND payment_date <= '2026-10-07';`, `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date BETWEEN '2026-10-1' AND '2026-10-7';`, `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = 'Collector'\n  AND payment_date BETWEEN '01/10/2026' AND '07/10/2026';`, `SELECT payment_id, loan_id, payment_date, amount\nFROM payments\nWHERE channel = "Collector"\n  AND payment_date BETWEEN "2026-10-01" AND "2026-10-07";`],
        requires: [SINGLE_QUOTES, { re: /\bBETWEEN\b/i, msg: 'The rows are right. Write the dates with <code>BETWEEN</code> this time.' }],
        traps: [
          { re: /BETWEEN\s+\d/i, msg: 'Without quotes this is a subtraction, and 2026 minus 10 minus 1 is 2015. Put the date in single quotes.' },
          { re: /BETWEEN\s+'2026-10-07'/i, msg: 'The earlier date goes first. The other way round, nothing fits.' },
          { re: /'\d{4}-(\d-\d{1,2}|\d{1,2}-\d)'/, msg: `Use two digits for month and day: <code>'2026-10-01'</code>. These dates are text, so a missing zero breaks the order.` },
          { re: /'\d{1,2}\/\d{1,2}\/\d{4}'/, msg: `Dates here are written year-month-day: <code>'2026-10-01'</code>.` }
        ],
        hints: ['Year-month-day in single quotes, the earlier date first.', `The blanks are <code>'2026-10-01'</code> and <code>'2026-10-07'</code>.`],
        win: 'Then I want to see five receipts.',
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE date_col BETWEEN '2026-10-01' AND '2026-10-07';`, note: 'A date range, both ends included' }
      },
      {
        id: '1.11',
        title: 'Flip a test with NOT',
        from: 'Fitri, Desk Call lead',
        teach: `<p><code>NOT</code> in front of a test flips it. <code>NOT status = 'Active'</code> keeps every other status, the same as <code>status &lt;&gt; 'Active'</code>.</p>`,
        ex: [['SELECT collector_name, team', 'Show each collector name and team'], ['FROM collectors', 'from the collectors table,'], [`WHERE NOT team = 'Desk Call';`, 'leaving out anyone in Desk Call.']],
        task: `The written-off loans go to another team, so I don't want those. Only the Kol 5 loans that aren't written off: <code>loan_id</code>, <code>product</code>, <code>status</code>, <code>dpd</code>.`,
        starter: `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND ____ status = 'Written Off';`,
        fill: ['NOT'],
        solution: `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND NOT status = 'Written Off';`,
        altSolutions: [`SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off';`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status NOT IN ('Written Off');`],
        wrong: [`SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status = 'Written Off';`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5;`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE NOT status = 'Written Off';`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status = 'Active';`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND NOT status = "Written Off";`],
        requires: [SINGLE_QUOTES, NOT_WRITTEN_OFF],
        traps: [
          { re: /^(?![\s\S]*'Written Off')/i, msg: `Written-off loans are still in there. Add a test that flips <code>status = 'Written Off'</code>.` },
          { re: /\bAND\s+status\s*=\s*'Written Off'/i, msg: 'This keeps only the written-off loans. Put <code>NOT</code> in front of the test.' }
        ],
        hints: ['One word in front of the <code>status</code> test flips it.', 'The blank is <code>NOT</code>.'],
        win: 'Good. And the same without KPR and KKB?',
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE NOT col_b = 'x';`, note: 'Flip a test with NOT' }
      },
      {
        id: '1.12',
        title: 'Leave out a list with NOT IN',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>NOT IN</code> leaves out a whole list. Write <code>NOT</code>, then <code>IN</code>, then the values in brackets.</p>',
        ex: [['SELECT collector_name, team', 'Show each collector name and team'], ['FROM collectors', 'from the collectors table,'], [`WHERE team NOT IN ('Field', 'Agency');`, 'leaving out anyone in Field or Agency.']],
        task: 'My team only calls about [[unsecured loans|unsecured loan]]. So again Kol 5, not written off, and leave out KPR and KKB with <code>NOT IN</code>. Same columns: <code>loan_id</code>, <code>product</code>, <code>status</code>, <code>dpd</code>.',
        starter: `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product ____ ____ ('KPR', 'KKB');`,
        fill: ['NOT', 'IN'],
        solution: `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product NOT IN ('KPR', 'KKB');`,
        altSolutions: [`SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND NOT status = 'Written Off'\n  AND product NOT IN ('KPR', 'KKB');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status NOT IN ('Written Off')\n  AND product NOT IN ('KKB', 'KPR');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND NOT product IN ('KPR', 'KKB');`],
        wrong: [`SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product NOT IN ('KPR');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND product NOT IN ('KPR', 'KKB');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product IN ('KPR', 'KKB');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product <> 'KPR' OR product <> 'KKB';`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product IN ('KTA', 'Kartu Kredit');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status NOT IN ('Written Off')\n  AND product IN ('KTA', 'Kartu Kredit');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status = 'Active'\n  AND product NOT IN ('KPR', 'KKB');`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product = 'KTA' OR product = 'Kartu Kredit';`, `SELECT loan_id, product, status, dpd\nFROM loans\nWHERE collectibility = 5\n  AND status <> 'Written Off'\n  AND product NOT IN ("KPR", "KKB");`],
        requires: [SINGLE_QUOTES, { re: /\bproduct\s+NOT\s+IN\b|\bNOT\s+product\s+IN\b/i, msg: 'The rows are right. Now leave the two products out with <code>NOT IN</code>.' }, NOT_WRITTEN_OFF],
        traps: [
          { re: /<>[^;]*\bOR\b[^;]*<>/i, msg: 'Every loan is either not KPR or not KKB, so this lets all of them through. Use <code>NOT IN</code> with both values.' },
          { re: /\bAND\b[^;]*\bOR\b/i, msg: 'With <code>AND</code> and <code>OR</code> together, put brackets around the <code>OR</code> part. Without them, extra rows get in.' },
          { re: /^(?![\s\S]*'Written Off')/i, msg: `Written-off loans are still in there. Add a test that flips <code>status = 'Written Off'</code>.` },
          { re: /NOT\s+IN\s*\(\s*'K(PR|KB)'\s*\)/i, msg: 'Only one product is in your list. KPR and KKB both have to go.' },
          { re: /\bproduct\s+IN\s*\(\s*'K(PR|KB)'/i, msg: '<code>IN</code> keeps these products. You want them out, so put <code>NOT</code> in front.' }
        ],
        hints: ['Two words go in front of the list, one in each blank.', 'The blanks are <code>NOT</code> and <code>IN</code>.'],
        win: 'Yes, that one. We start calling at nine.',
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b NOT IN ('y', 'z');`, note: 'Leave out a whole list of values' }
      },
      {
        id: '1.13',
        title: 'Sort with ORDER BY',
        from: 'Citra, Head of Collection',
        teach: '<p>Without <code>ORDER BY</code>, rows can come in any order. It goes after <code>WHERE</code>. <code>ASC</code> is low to high and the default, <code>DESC</code> is high to low. For dates, <code>ASC</code> means oldest first.</p>',
        ex: [['SELECT collector_name, hired_date', 'Show each collector name and hire date'], ['FROM collectors', 'from the collectors table,'], [`WHERE team = 'Agency'`, 'keeping the Agency team,'], ['ORDER BY hired_date ASC;', 'with the earliest hire date at the top.']],
        task: 'About my Monday list, can you sort it? Every Kol 5 loan, longest overdue first. <code>loan_id</code>, <code>product</code> and <code>dpd</code> are enough.',
        starter: `SELECT loan_id, product, dpd\nFROM loans\nWHERE collectibility = 5\nORDER BY ____ ____;`,
        fill: ['dpd', 'DESC'],
        solution: `SELECT loan_id, product, dpd\nFROM loans\nWHERE collectibility = 5\nORDER BY dpd DESC;`,
        ordered: 'dpd',
        altSolutions: [`SELECT loan_id, product, dpd\nFROM loans\nWHERE collectibility = 5\nORDER BY dpd DESC, loan_id ASC;`],
        wrong: [`SELECT loan_id, product, dpd\nFROM loans\nWHERE collectibility = 5\nORDER BY dpd ASC;`, `SELECT loan_id, product, dpd\nFROM loans\nWHERE collectibility = 5;`, `SELECT loan_id, product, dpd\nFROM loans\nWHERE collectibility = 5\nORDER BY loan_id DESC;`, `SELECT loan_id, product, dpd\nFROM loans\nORDER BY dpd DESC;`, `SELECT loan_id, product, dpd\nFROM loans\nWHERE dpd > 180\nORDER BY dpd DESC;`],
        traps: [
          { re: /\bdpd\s+ASC\b/i, msg: '<code>ASC</code> puts the smallest number on top. Longest overdue is the biggest <code>dpd</code>, so use <code>DESC</code>.' },
          GRADE_TRAP
        ],
        hints: ['Longest overdue is the biggest <code>dpd</code>.', 'High to low is <code>DESC</code>.', 'The blanks are <code>dpd</code> and <code>DESC</code>.'],
        win: 'Loan 451, 617 days. Whose is that?',
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name\nORDER BY col_b DESC;`, note: 'Sort: DESC is high to low, ASC is low to high' }
      },
      {
        id: '1.14',
        title: 'Top N with LIMIT',
        from: 'Citra, Head of Collection',
        teach: `<p><code>LIMIT 10</code> keeps the first 10 rows. It's the last line. It doesn't know what top means, so sort first.</p>`,
        other: 'SQL Server: <code>SELECT TOP 10</code> at the start. Oracle: <code>FETCH FIRST 10 ROWS ONLY</code> at the end.',
        ex: [['SELECT loan_id, dpd, outstanding', 'Show each loan ID, days past due and balance'], ['FROM loans', 'from the loans table,'], [`WHERE product = 'KPR'`, 'keeping the home loans,'], ['ORDER BY dpd DESC', 'longest overdue first,'], ['LIMIT 3;', 'and stop after 3 rows.']],
        task: 'The monthly report has room for ten lines. Of all loans more than 90 days past due, any status, the 10 with the biggest <code>outstanding</code>, biggest first. Show <code>loan_id</code>, <code>product</code>, <code>status</code>, <code>dpd</code>, <code>outstanding</code>.',
        starter: `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 90\nORDER BY ____ ____\nLIMIT ____;`,
        fill: ['outstanding', 'DESC', '10'],
        solution: `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 90\nORDER BY outstanding DESC\nLIMIT 10;`,
        ordered: 'outstanding',
        altSolutions: [`SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 90\nORDER BY outstanding DESC, loan_id\nLIMIT 10;`],
        wrong: [`SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 90\nLIMIT 10;`, `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 90\nORDER BY outstanding ASC\nLIMIT 10;`, `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nORDER BY outstanding DESC\nLIMIT 10;`, `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 90\nORDER BY dpd DESC\nLIMIT 10;`, `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 90\nORDER BY outstanding DESC;`, `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd >= 90\nORDER BY outstanding DESC\nLIMIT 10;`, `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE collectibility >= 3\nORDER BY outstanding DESC\nLIMIT 10;`, `SELECT loan_id, product, status, dpd, outstanding\nFROM loans\nWHERE dpd > 180\nORDER BY outstanding DESC\nLIMIT 10;`],
        requires: [{ re: OVER_90, msg: 'Right today, the top 10 are the same either way. The request says more than 90, so write <code>dpd &gt; 90</code>.' }],
        traps: [
          { re: /^(?![\s\S]*\bORDER\s+BY\b)[\s\S]*\bLIMIT\b/i, msg: 'Without a sort, <code>LIMIT</code> keeps whichever 10 rows come first. Put <code>ORDER BY</code> before it.' },
          { re: /\boutstanding\s+ASC\b/i, msg: '<code>ASC</code> gives you the 10 smallest. You want the biggest, so use <code>DESC</code>.' },
          { re: /ORDER\s+BY\s+dpd\b/i, msg: 'This sorts by days. The list is by balance, so sort on <code>outstanding</code>.' },
          { re: /\bLIMIT\s+(?!10\b)\d+/i, msg: 'Check the number after <code>LIMIT</code>. It should be 10.' }
        ],
        hints: ['Sort on <code>outstanding</code>, high to low.', 'The blanks are <code>outstanding</code>, <code>DESC</code> and <code>10</code>.'],
        win: `Seven of the ten are already written off. My boss won't like page one.`,
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name\nORDER BY col_b DESC\nLIMIT 10;`, note: 'Top N: sort first, then limit' }
      },
      {
        id: '1.15',
        title: 'Missing values and IS NULL',
        from: 'Fitri, Desk Call lead',
        teach: `<p>[[NULL]] means nothing was recorded. It isn't zero or empty text, and <code>= NULL</code> never matches. Write <code>IS NULL</code>, or <code>IS NOT NULL</code> for the opposite.</p><p>Rows with NULL also drop out of <code>&lt;&gt;</code> and <code>NOT IN</code>, without an error.</p>`,
        ex: [['SELECT collector_name, team, supervisor_id', 'Show each collector name, team and supervisor ID'], ['FROM collectors', 'from the collectors table,'], ['WHERE supervisor_id IS NULL;', 'keeping only people with no supervisor recorded.']],
        task: `We can't call people without a number. I need everybody with no <code>phone</code>, for [[skip tracing]]. <code>customer_id</code>, <code>full_name</code>, <code>city</code> and <code>phone</code>.`,
        starter: `SELECT customer_id, full_name, city, phone\nFROM customers\nWHERE ____ ____ ____;`,
        fill: ['phone', 'IS', 'NULL'],
        solution: `SELECT customer_id, full_name, city, phone\nFROM customers\nWHERE phone IS NULL;`,
        wrong: [`SELECT customer_id, full_name, city, phone\nFROM customers\nWHERE phone = NULL;`, `SELECT customer_id, full_name, city, phone\nFROM customers\nWHERE phone = '';`, `SELECT customer_id, full_name, city, phone\nFROM customers\nWHERE phone IS NOT NULL;`, `SELECT customer_id, full_name, city, phone\nFROM customers\nWHERE email IS NULL;`, `SELECT customer_id, full_name, city, phone\nFROM customers\nWHERE phone = 'NULL';`],
        traps: [
          { re: /\bIS\s+NOT\s+NULL\b/i, msg: 'This keeps the customers who have a phone. Take out <code>NOT</code>.' },
          { re: /\bemail\b/i, msg: `That's the email column. Test <code>phone</code>.` },
          { re: /=\s*''/, msg: 'A missing phone is stored as NULL here, and not as empty text. Use <code>IS NULL</code>.' },
          { re: /'NULL'/i, msg: `In quotes, <code>'NULL'</code> is a word with four letters. Write <code>IS NULL</code> without quotes.` }
        ],
        hints: ['Test <code>phone</code> for a missing value.', `An equals sign doesn't work here. It takes two words.`, 'The blanks are <code>phone</code>, <code>IS</code> and <code>NULL</code>.'],
        win: `42 people we can't reach. Thanks, I think.`,
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_b IS NULL;`, note: 'Find missing values. Never write = NULL' }
      },
      {
        id: '1.16',
        title: 'Search text with LIKE',
        from: 'Rina, Customer Care',
        teach: `<p><code>LIKE</code> compares text with a pattern. The [[wildcard]] <code>%</code> stands for any text, or none.</p><table class="plain"><tr><th>Pattern</th><th>Finds text that</th></tr><tr><td><code>'KC%'</code></td><td>starts with KC</td></tr><tr><td><code>'%Timur'</code></td><td>ends with Timur</td></tr><tr><td><code>'%Bekasi%'</code></td><td>has Bekasi anywhere</td></tr></table><p>With <code>=</code>, the <code>%</code> is an ordinary character.</p>`,
        other: `This lab ignores capitals in <code>LIKE</code>. PostgreSQL, Oracle and BigQuery don't: <code>'dewi%'</code> finds nothing there.`,
        ex: [['SELECT branch_name, city', 'Show each branch name and city'], ['FROM branches', 'from the branches table,'], [`WHERE branch_name LIKE 'KCP%';`, 'keeping names that start with KCP, the sub-branches.']],
        task: 'A customer called, said her name was Dewi, and then the connection broke. Find everyone whose <code>full_name</code> starts with Dewi: <code>customer_id</code>, <code>full_name</code>, <code>city</code>.',
        starter: `SELECT customer_id, full_name, city\nFROM customers\nWHERE `,
        solution: `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE 'Dewi%';`,
        altSolutions: [`SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE 'Dewi %';`, `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE 'dewi%';`],
        wrong: [`SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name = 'Dewi%';`, `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE 'Dewi';`, `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE '%Dewi';`, `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE '%Dewi%';`, `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name = 'Dewi';`, `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE 'Dewi*';`, `SELECT customer_id, full_name, city\nFROM customers\nWHERE full_name LIKE "Dewi%";`],
        requires: [SINGLE_QUOTES, { re: /\bLIKE\s+'dewi ?%'/i, msg: `The rows are right. Use <code>LIKE</code> with the <code>%</code> only at the end: <code>'Dewi%'</code>. With a <code>%</code> in front, a name like Ardewi would match too.` }],
        traps: [
          { re: /LIKE\s+'[^']*\*/i, msg: `Excel uses <code>*</code>, SQL uses <code>%</code>. Write <code>'Dewi%'</code>.` },
          { re: /=\s*'[^']*%/, msg: '<code>%</code> only works with <code>LIKE</code>. With <code>=</code>, the database looks for a real percent sign.' },
          { re: /LIKE\s+'[^'%*]*'/i, msg: 'Without a <code>%</code> the whole name has to match, and nobody here is called only Dewi. Put <code>%</code> at the end.' },
          { re: /LIKE\s+'%dewi'/i, msg: 'This finds names that end with Dewi. Put the <code>%</code> at the end.' }
        ],
        hints: ['Write <code>full_name LIKE</code> and then a pattern in single quotes.', `The last line is <code>WHERE full_name LIKE 'Dewi%';</code>`],
        win: 'Eleven Dewis. I hope she calls again.',
        pattern: { sql: `SELECT col_a\nFROM table_name\nWHERE col_a LIKE 'Start%';`, note: 'Search text. % stands for any text' }
      },
      {
        id: '1.17',
        title: 'Each value once with DISTINCT',
        from: 'Eko, Agency lead',
        teach: '<p><code>SELECT DISTINCT</code> shows each value once. With two columns, it shows each pair once.</p>',
        ex: [['SELECT DISTINCT team', 'Show each team name once'], ['FROM collectors;', 'from the collectors table.']],
        task: `I'm briefing a new agency. Which cities do we have a branch in? Only <code>city</code>, each one once.`,
        starter: `SELECT \nFROM branches;`,
        solution: `SELECT DISTINCT city\nFROM branches;`,
        altSolutions: [`SELECT city\nFROM branches\nGROUP BY city;`, `SELECT DISTINCT city\nFROM branches\nORDER BY city;`],
        wrong: [`SELECT city\nFROM branches;`, `SELECT DISTINCT city, region\nFROM branches;`, `SELECT DISTINCT region\nFROM branches;`, `SELECT DISTINCT city\nFROM customers;`],
        traps: [
          { re: /^\s*SELECT\s+(?!DISTINCT\b)/i, msg: `Jakarta has two branches, so it's in there twice. Put <code>DISTINCT</code> right after <code>SELECT</code>.` },
          { re: /\bFROM\s+customers\b/i, msg: `That's where the customers live. Use the <code>branches</code> table.` }
        ],
        hints: ['One word after <code>SELECT</code> removes the repeats.', 'The first line is <code>SELECT DISTINCT city</code>'],
        win: `Good, that's my first slide.`,
        pattern: { sql: `SELECT DISTINCT col_a\nFROM table_name;`, note: 'Show each value once' }
      },
      {
        id: '1.18',
        title: 'Math in a column',
        from: 'Citra, Head of Collection',
        teach: `<p><code>SELECT</code> can calculate, row by row: <code>+</code>, <code>-</code>, <code>*</code> for times, and brackets, like in Excel.</p><p>[[Restructuring]] changes a loan's terms so the customer can keep paying. The [[principal]] is the amount first lent.</p>`,
        ex: [['SELECT loan_id, installment, installment * 12', 'Show each loan ID, its installment, and twelve installments added up'], ['FROM loans', 'from the loans table,'], [`WHERE product = 'KPR'`, 'keeping the home loans'], ['  AND dpd > 180;', 'more than 180 days past due.']],
        task: 'Do restructured loans ever get smaller? For every loan with <code>status</code> <code>Restructured</code>: <code>loan_id</code>, <code>principal</code>, <code>outstanding</code>, and as fourth column <code>principal</code> minus <code>outstanding</code>.',
        starter: `SELECT loan_id, principal, outstanding\nFROM loans`,
        solution: `SELECT loan_id, principal, outstanding, principal - outstanding\nFROM loans\nWHERE status = 'Restructured';`,
        altSolutions: [`SELECT loan_id, principal, outstanding, principal - outstanding AS paid_down\nFROM loans\nWHERE status = 'Restructured';`, `SELECT loan_id, principal - outstanding, principal, outstanding\nFROM loans\nWHERE status = 'Restructured';`],
        wrong: [`SELECT loan_id, principal, outstanding, outstanding - principal\nFROM loans\nWHERE status = 'Restructured';`, `SELECT loan_id, principal, outstanding\nFROM loans\nWHERE status = 'Restructured';`, `SELECT loan_id, principal, outstanding, principal - outstanding\nFROM loans;`, `SELECT loan_id, principal, outstanding, principal + outstanding\nFROM loans\nWHERE status = 'Restructured';`, `SELECT loan_id, principal, outstanding, principal - outstanding\nFROM loans\nWHERE status = "Restructured";`],
        requires: [SINGLE_QUOTES],
        traps: [
          { re: /\boutstanding\s*-\s*principal\b/i, msg: 'Wrong way round, so the numbers are negative. Start with <code>principal</code>.' }
        ],
        hints: ['The calculation goes into <code>SELECT</code> after a comma, like a column. You also need a filter.', 'The calculation is <code>principal - outstanding</code>. The filter is on <code>status</code>.', `Add <code>, principal - outstanding</code> to the first line and end with <code>WHERE status = 'Restructured';</code>`],
        win: 'Loan 85 went down by 375 million. So it can work.',
        pattern: { sql: `SELECT col_a, col_b - col_c\nFROM table_name;`, note: 'Calculate a new column for each row' }
      },
      {
        id: '1.19',
        title: 'Name a column with AS',
        from: 'Fitri, Desk Call lead',
        teach: '<p><code>AS</code> gives a column a new name in the result, an [[alias]]. The table stays as it is. Use underscores, not spaces.</p>',
        ex: [['SELECT loan_id, principal - outstanding AS paid_down', 'Show each loan ID, and the balance reduction under the name paid_down,'], ['FROM loans', 'from the loans table,'], [`WHERE product = 'KPR'`, 'keeping the home loans'], ['  AND dpd > 180;', 'more than 180 days past due.']],
        task: 'Kol 3 is about three [[installments|installment]] behind, and my callers need an amount to say. For the Kol 3 loans: <code>loan_id</code>, <code>installment</code>, and <code>installment</code> times 3 as <code>three_installments</code>.',
        starter: `SELECT \nFROM loans\nWHERE collectibility = 3;`,
        solution: `SELECT loan_id, installment, installment * 3 AS three_installments\nFROM loans\nWHERE collectibility = 3;`,
        altSolutions: [`SELECT loan_id, installment, 3 * installment AS three_installments\nFROM loans\nWHERE collectibility = 3;`],
        wrong: [`SELECT loan_id, installment, installment * 3\nFROM loans\nWHERE collectibility = 3;`, `SELECT loan_id, installment, installment * 12 AS three_installments\nFROM loans\nWHERE collectibility = 3;`, `SELECT loan_id, installment, installment + 3 AS three_installments\nFROM loans\nWHERE collectibility = 3;`, `SELECT loan_id, installment, installment * 3 AS three installments\nFROM loans\nWHERE collectibility = 3;`, `SELECT loan_id, installment, installment * 3 AS three_installments\nFROM loans;`, `SELECT loan_id, installment, installment * 3 AS three_installments\nFROM loans\nWHERE dpd BETWEEN 91 AND 120;`],
        requires: [{ re: /\bAS\s+"?three_installments\b/i, msg: 'The numbers are right. Now name the third column: <code>AS three_installments</code> after the calculation.' }],
        traps: [
          { re: /\bAS\s+three\s+installments\b/i, msg: `A name can't have a space in it. Write <code>three_installments</code>.` },
          { re: /\binstallment\s*\+\s*3\b/i, msg: 'This adds 3 rupiah. Times is <code>*</code>.' },
          GRADE_TRAP
        ],
        hints: ['Multiply with <code>*</code>, then write <code>AS</code> and the new name.', 'The first line is <code>SELECT loan_id, installment, installment * 3 AS three_installments</code>'],
        win: 'Only four loans. One caller can do that.',
        pattern: { sql: `SELECT col_a * 3 AS clear_name\nFROM table_name;`, note: 'Name a column in the result' }
      },
      {
        id: '1.20',
        type: 'order',
        title: 'Build a full query in order',
        from: 'Citra, Head of Collection',
        teach: `<p>The [[clauses|clause]] always come in this order: <code>SELECT</code>, <code>FROM</code>, <code>WHERE</code>, <code>ORDER BY</code>, <code>LIMIT</code>. You can leave some out, but they never swap places.</p><p>One of the lines doesn't belong.</p>`,
        task: 'The 5 biggest Kol 5 loans by <code>outstanding</code>, biggest first.',
        lines: [`SELECT loan_id, product, outstanding`, `FROM loans`, `WHERE collectibility = 5`, `ORDER BY outstanding DESC`, `LIMIT 5;`],
        distractors: [`SORT BY outstanding DESC`],
        ordered: 'outstanding',
        hints: ['What you want, the table, which rows, the sort, the cut.', 'Sorting is <code>ORDER BY</code>. The line with <code>SORT BY</code> stays out.'],
        win: 'Three houses at the top. Thanks.',
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name\nWHERE col_c = 5\nORDER BY col_b DESC\nLIMIT 5;`, note: 'The full written order of a query' }
      },
      {
        id: '1.21',
        title: 'Type a query from empty',
        from: 'Citra, Head of Collection',
        teach: '<p>This time you type everything. The three notes in the editor show the order: columns, table, filter.</p>',
        ex: [['SELECT collector_name, team', 'Show each collector name and team'], ['FROM collectors', 'from the collectors table,'], [`WHERE team = 'Agency';`, 'keeping only the Agency team.']],
        task: `I'm in Sumatera next week. Which branches do we have there? <code>branch_name</code> and <code>city</code>, where <code>region</code> is Sumatera.`,
        starter: `-- 1. columns\n\n-- 2. table\n\n-- 3. filter\n`,
        solution: `SELECT branch_name, city\nFROM branches\nWHERE region = 'Sumatera';`,
        altSolutions: [`SELECT city, branch_name\nFROM branches\nWHERE region = 'Sumatera';`, `SELECT branch_name, city\nFROM branches\nWHERE region IN ('Sumatera');`],
        wrong: [`SELECT branch_name, city\nFROM branches;`, `SELECT branch_name, city\nFROM branches\nWHERE region = 'sumatera';`, `SELECT branch_name, city\nFROM branches\nWHERE city = 'Sumatera';`, `SELECT *\nFROM branches\nWHERE region = 'Sumatera';`, `SELECT branch_name\nFROM branches\nWHERE region = 'Sumatera';`, `SELECT branch_name, city\nFROM branches\nWHERE region = Sumatera;`, `SELECT branch_name, city\nFROM branches\nWHERE region = "Sumatera";`],
        requires: [SINGLE_QUOTES],
        traps: [
          { re: /\bcity\s*=\s*'Sumatera'/i, msg: 'Sumatera is a region. Test <code>region</code>.' }
        ],
        hints: ['Three lines, in the order of the notes.', 'The table is <code>branches</code>. Sumatera is text, so it needs single quotes.', `Type <code>SELECT branch_name, city</code>, then <code>FROM branches</code>, then <code>WHERE region = 'Sumatera';</code>`],
        win: `Medan and Palembang. That's two flights.`,
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name\nWHERE col_c = 'x';`, note: 'From empty: columns, table, then filter' }
      },
      {
        id: '1.22',
        checkpoint: true,
        title: 'Checkpoint: the KKB priority list',
        from: 'Budi, Field Collection lead',
        teach: '<p>The editor is empty. Start with the columns and the table, and run it. Then add the filters, the sort and the <code>LIMIT</code>, one at a time.</p>',
        task: 'I want my team on the biggest vehicle loans in trouble. Top 5 by <code>outstanding</code>, biggest first: <code>product</code> KKB, <code>status</code> Active, <code>dpd</code> 60 or more. Show <code>loan_id</code>, <code>dpd</code>, <code>outstanding</code>.',
        solution: `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\n  AND dpd >= 60\nORDER BY outstanding DESC\nLIMIT 5;`,
        ordered: 'outstanding',
        altSolutions: [`SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE dpd >= 60\n  AND status = 'Active'\n  AND product = 'KKB'\nORDER BY outstanding DESC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\n  AND dpd > 59\nORDER BY outstanding DESC, loan_id\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\n  AND NOT dpd < 60\nORDER BY outstanding DESC\nLIMIT 5;`],
        wrong: [`SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND dpd >= 60\nORDER BY outstanding DESC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\nORDER BY outstanding DESC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE status = 'Active'\n  AND dpd >= 60\nORDER BY outstanding DESC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\n  AND dpd >= 60\nORDER BY outstanding ASC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\n  AND dpd >= 60\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\n  AND dpd >= 60\nORDER BY dpd DESC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status = 'Active'\n  AND dpd > 60\nORDER BY outstanding DESC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = 'KKB'\n  AND status <> 'Written Off'\n  AND dpd >= 60\nORDER BY outstanding DESC\nLIMIT 5;`, `SELECT loan_id, dpd, outstanding\nFROM loans\nWHERE product = "KKB"\n  AND status = "Active"\n  AND dpd >= 60\nORDER BY outstanding DESC\nLIMIT 5;`],
        requires: [SINGLE_QUOTES, { re: /'Active'/, msg: `Right today, because no Restructured KKB loan is this late. The request says Active only, so write <code>status = 'Active'</code>.` }, { re: /\bdpd\s*>=\s*60\b|\b60\s*<=\s*dpd\b|\bdpd\s*>\s*59\b|\bdpd\s+BETWEEN\s+60\b|\bNOT\s+dpd\s*<\s*60\b|\bNOT\s+dpd\s*<=\s*59\b/i, msg: 'Right today, because no KKB loan is at exactly 60. The request says 60 or more, so write <code>dpd &gt;= 60</code>.' }],
        traps: [
          { re: /^(?![\s\S]*\bORDER\s+BY\b)[\s\S]*\bLIMIT\b/i, msg: 'Without a sort, <code>LIMIT</code> keeps whichever 5 rows come first. Put <code>ORDER BY outstanding DESC</code> before it.' },
          { re: /^(?![\s\S]*'Active')[\s\S]*'KKB'/i, msg: 'Written-off loans are in there too, with big balances. Add the test on <code>status</code>.' },
          { re: /\boutstanding\s+ASC\b/i, msg: '<code>ASC</code> puts the smallest first. You want the biggest, so use <code>DESC</code>.' },
          { re: /ORDER\s+BY\s+dpd\b/i, msg: 'The list is by balance, so sort on <code>outstanding</code>.' },
          { re: /\bLIMIT\s+(?!5\b)\d+/i, msg: 'Check the number after <code>LIMIT</code>. It should be 5.' }
        ],
        hints: ['Start with <code>SELECT loan_id, dpd, outstanding FROM loans</code> and run it.', `Three tests, joined with <code>AND</code>: <code>product = 'KKB'</code>, <code>status = 'Active'</code> and <code>dpd &gt;= 60</code>.`, 'After the filters: <code>ORDER BY outstanding DESC</code>, then <code>LIMIT 5;</code>'],
        win: 'Loan 327 first, then. We leave at eight.',
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name\nWHERE col_c = 'x'\n  AND col_d >= 60\nORDER BY col_b DESC\nLIMIT 5;`, note: 'Filter, sort, then keep the top rows' }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
