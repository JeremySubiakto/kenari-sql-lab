/* Level 0: for someone who has never seen SQL. This file is the model for every other level. */
(function (root) {
  (root.KENARI_LEVELS = root.KENARI_LEVELS || []).push({
    n: 0,
    title: 'Start Here',
    rank: 'Day One',
    tagline: 'Never seen SQL? Press one button first.',
    goal: 'Run a query, read the result, fix an error.',
    terms: {},
    lessons: [
      {
        id: '0.1',
        title: 'Press the button',
        from: 'Tono, who had this chair before you',
        teach: '<p>[[SQL]] is how you ask a [[database]] for something. You write a [[query]], press Run, and a table comes back.</p>[[demo:anatomy]]',
        ex: [['SELECT *', 'Show every column'], ['FROM branches;', 'from the table called branches.']],
        exNoResult: true,
        task: 'This one is already written. Press <b>Run</b>.',
        starter: `SELECT *\nFROM branches;`,
        prefilled: true,
        noTarget: true,
        solution: `SELECT * FROM branches;`,
        hints: ['The Run button is right under the editor.', 'You can also press Ctrl+Enter, or Cmd+Enter on a Mac.'],
        phone: [[`The Run button is right under the editor.`, `The Run button is at the bottom of the screen.`], [`You can also press Ctrl+Enter, or Cmd+Enter on a Mac.`, `With the keyboard open, the Run key sits above it.`]],
        win: '12 rows, one for each branch. That was SQL.',
        pattern: { sql: `SELECT *\nFROM table_name;`, note: 'Show a whole table' }
      },
      {
        id: '0.2',
        type: 'quiz',
        title: 'Read the result',
        teach: '<p>A [[row]] is one thing, read across. A [[column]] is one fact about it, read down.</p>',
        question: 'These are the first three rows of <code>branches</code>. What is one row?',
        code: `SELECT * FROM branches LIMIT 3;`,
        showCodeResult: true,
        choices: [
          { t: 'One branch', correct: true, why: 'Each row is one branch, with its ID, name, city and region.' },
          { t: 'One city', why: 'Jakarta is there twice, because two branches are in Jakarta.' },
          { t: 'One region', why: 'All three rows say Jabodetabek, and they are three different branches.' }
        ],
        win: 'One row, one branch. The whole table has 12.'
      },
      {
        id: '0.3',
        title: 'Ask for a different table',
        from: 'Tono, who had this chair before you',
        teach: '<p>The word after <code>FROM</code> picks the [[table]]. There are nine of them. The one you need is on the card under the editor.</p>',
        phone: [[`The one you need is on the card under the editor.`, `The one you need is behind the Tables button above the editor.`]],
        ex: [['SELECT *', 'Show every column'], ['FROM collectors', 'from the collectors table'], ['LIMIT 3;', 'and stop after 3 rows, to keep this preview short.']],
        task: 'Who works in [[collection]]? Change <code>branches</code> to <code>collectors</code> and run it.',
        starter: `SELECT *\nFROM branches;`,
        solution: `SELECT * FROM collectors;`,
        hints: ['Change one word, the one after <code>FROM</code>.', 'The query is <code>SELECT * FROM collectors;</code>'],
        traps: [{ re: /FROM\s+collector\b/i, msg: 'The table name is plural: <code>collectors</code>.' }],
        win: 'There they are. Same query, different table.',
        pattern: { sql: `SELECT *\nFROM any_table;`, note: 'Switch tables by changing one word' }
      },
      {
        id: '0.4',
        title: 'Ask for one column',
        from: 'Tono, who had this chair before you',
        teach: '<p><code>*</code> means every column. If you want only one, write its name there.</p>',
        ex: [['SELECT city', 'Show only the city column'], ['FROM branches;', 'from the branches table.']],
        task: 'Now only the branch names. Replace the <code>*</code> with <code>branch_name</code>.',
        starter: `SELECT *\nFROM branches;`,
        solution: `SELECT branch_name FROM branches;`,
        traps: [{ re: /\*\s*,?\s*branch_name|branch_name\s*,?\s*\*/i, msg: 'The <code>*</code> is still there. The column name takes its place.' }],
        hints: ['Take out the <code>*</code> and type the column name in its place.', 'The query is <code>SELECT branch_name FROM branches;</code>'],
        win: 'One column instead of four.',
        pattern: { sql: `SELECT col_a\nFROM table_name;`, note: 'Pick one column' }
      },
      {
        id: '0.5',
        title: 'Ask for two columns',
        from: 'Tono, who had this chair before you',
        teach: '<p>Put a comma between the column names. No comma after the last one.</p>',
        ex: [['SELECT city, region', 'Show the city and region columns'], ['FROM branches;', 'from the branches table.']],
        task: 'And which city is each one in? Show <code>branch_name</code> and <code>city</code>.',
        starter: `SELECT branch_name\nFROM branches;`,
        solution: `SELECT branch_name, city FROM branches;`,
        traps: [
          { re: /branch_name\s+city\b/i, msg: 'A comma is missing. Without it, <code>city</code> becomes a new name for the first column, and you get only one column.' },
          { re: /branch_name\s+and\s+city\b/i, msg: 'Between two columns goes a comma, not the word <code>and</code>.' }
        ],
        hints: ['Add a comma after <code>branch_name</code>, then the second column.', 'The first line is <code>SELECT branch_name, city</code>'],
        win: 'Two of them are in Jakarta.',
        pattern: { sql: `SELECT col_a, col_b\nFROM table_name;`, note: 'Pick several columns' }
      },
      {
        id: '0.6',
        type: 'order',
        title: 'Put the query in order',
        from: 'Tono, who had this chair before you',
        teach: `<p>The order is fixed: first what you want, then the table it's in.</p>`,
        task: 'The name of every collector.',
        lines: [`SELECT collector_name`, `FROM collectors;`],
        win: `33 names. That's everybody.`,
        hints: ['What you want comes first. The table comes second.', '<code>SELECT</code> goes first.']
      },
      {
        id: '0.7',
        type: 'fix',
        title: 'Errors are normal',
        from: 'Tono, who had this chair before you',
        teach: `<p>Everybody who writes SQL sees errors, every day. Nothing is broken. Read the message, it usually names the word the database didn't understand.</p>`,
        task: `There's a typo in here. Run it, read the error, fix the typo and run it again.`,
        starter: `SELEC branch_name, city\nFROM branches;`,
        starterErrors: true,
        solution: `SELECT branch_name, city FROM branches;`,
        hints: ['Look at the word the error names.', '<code>SELEC</code> is missing a letter. It should be <code>SELECT</code>.'],
        win: `You'll still make this typo in ten years.`,
        pattern: { sql: `-- Read the error message.\n-- It usually names the exact word.`, note: 'When a query fails, read the error first' }
      },
      {
        id: '0.8',
        type: 'fix',
        title: 'The column that does not exist',
        from: 'Tono, who had this chair before you',
        teach: `<p>Names must match exactly. One wrong letter and the database says the column doesn't exist. The right names are on the card under the editor. Click one and it goes into your query.</p>`,
        phone: [[`The right names are on the card under the editor. Click one and it goes into your query.`, `The right names are behind the Tables button above the editor. Tap one and it goes into your query.`]],
        task: 'A column name is misspelled this time. Run it, read the error, fix the name.',
        starter: `SELECT branch_nama, city\nFROM branches;`,
        starterErrors: true,
        solution: `SELECT branch_name, city FROM branches;`,
        hints: [`The error names the column it can't find.`, `It's <code>branch_name</code>, with an e at the end.`],
        win: 'Fixed. And the phone is ringing. Somebody wants a list.',
        pattern: { sql: `-- no such column: x\n-- Check the spelling and the table.`, note: 'What "no such column" means' }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
