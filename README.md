# Dagens sudoku

Ett nytt sudoku varje dag, samma för alla, i tre storlekar: Liten (4×4 med bilder, från
förskoleklass), Mellan (6×6) och Stor (9×9). Måndag är veckans lättaste, söndag det klurigaste.
Alla går att lösa utan att gissa. Dagar i rad och resultat sparas bara på enheten; resultatet kan
delas som text. Matematik, problemlösning (Lgr22 MA.1-3.6.1, MA.4-6.6.1, MA.7-9.6.1).

Live: https://sudoku.skolappar.org/ (även https://sudoku.shipholm.dev/)

Plain HTML, CSS and JavaScript – no build step, no account, no links out.

## Files

- `public/sudoku.js` – the puzzle maker: seeded by the date (Swedish time), solvable with singles
  only, so there is exactly one solution. **Changing it changes the daily puzzles** – only with a new version.
- `public/app.js` – the game: start screen, board, keys, hint (first where to look, then the answer),
  result, sharing, days in a row (`localStorage`, key `sudoku:v1`). `VERSION`/`UPPDATERAD` at the top
  must match the two `skolappar:*` meta tags in `index.html`.
- `public/rader.js` – every line that is said out loud, and the picture sets for Liten.
- `public/ljud/` – the recorded lines (voice omni, CC BY-NC), `lines.js` (text → file) and
  `rosten.js` (Shipholm's player, from the skill shipholm-voice).
- `mp3.py` – records the lines in `rader.js` (Shipholm's tool `speak`).
- `ikoner.cjs` – icons from `favicon.svg`; `node ikoner.cjs bilder <url>` makes `og.png` and `kort.png`.
- `verify.cjs` – plays all three sizes on five screens in a real browser.

## Try it and check it

```bash
cd public && python3 -m http.server 8841
```

```bash
node verify.cjs http://127.0.0.1:8841/
```

`?dag=2026-12-24` opens another day's puzzles (for testing).

## Publishing

A static site on Shipholm: the contents of `public/` are uploaded (`upload_site` + `publish_site`,
app `sudoku`). With a repository connected (`connect_repo`) a push to `main` is the deploy; the
`Dockerfile` serves `public/` with nginx.
