# Kenari Collection SQL Lab

A free SQL course built around the work of a bank's collection team. It starts with pressing Run on a query that's already written and ends with an exam, 198 missions in total.

Try it here: https://jeremysubiakto.github.io/kenari-sql-lab/

The queries run on real SQLite in your browser ([sql.js](https://sql.js.org)), so you can break things as much as you want. There's no account and no analytics. Your progress stays in your browser, and you can download it as a file if you switch laptops.

Bank Kenari is not a real bank. The customers, loans, phone numbers and coworkers are all made up.

## Run it

There's nothing to build. It needs a local server because the database runs in a web worker:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/

## Changing the lessons

Each level is one file in `assets/js/lessons/`. A mission looks like this:

```js
{
  id: '1.3',
  title: 'The loan grade, Kol',
  teach: '<p>...</p>',
  from: 'Citra, Head of Collection',
  task: '...',
  starter: 'SELECT ...\nWHERE ____ = ____;',
  solution: 'SELECT ...',
  hints: ['...', '...', '...']
}
```

Your answer isn't compared as text. The site runs your query and the solution on the same data and compares the results. The tables are described in `docs/DATA.md`.

## Tests

You need Node 24.

```sh
node --no-warnings scripts/verify.mjs
```

That runs every mission. To run them in the browser's own SQLite, start the server and open `test.html`.

Found a mistake? [Open an issue](https://github.com/JeremySubiakto/kenari-sql-lab/issues/new?template=problem.md). Please don't paste real customer data, because issues are public.

## License

The code is MIT. The lessons are CC BY-NC 4.0, see `LICENSE-LESSONS.md`.

Made by [Jeremy Subiakto](https://jeremysubiakto.github.io/links/)
