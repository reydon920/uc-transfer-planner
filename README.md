# UC Transfer Planner

**Use it here:** https://reydon920.github.io/uc-transfer-planner/

If you're transferring, just list out your classes and AP scores and it adds everything up for you. When you take classes at more than one college, you usually end up counting units by hand from each transcript, and when that is done you still have to convert the quarter units to semester units (and figure out what your AP scores are worth). It’s easy to assume that every AP class counts the same, but it’s a completely different game when AP Calculus AB is only worth 2.6 semester units at UC and AP Precalculus is worth nothing.

It also checks the CSU transfer minimums to make sure you know where you stand for both. Your plan stays in your own browser instead of relying on an account or a server, so nothing gets uploaded. Look up every class on ASSIST too and mark whether the class transfers, because the planner can't check that for you.

## How to use it

1. Open the link and add your classes (or hit **Load example** to see how it works).
2. Look up each class on [ASSIST](https://assist.org) and mark if it transfers.
3. Add your AP scores.
4. Hit **Export plan** to save a copy or send it to a counselor.

## What it can't tell you

- If a specific class transfers. That's what ASSIST is for.
- What each campus or major wants on top of the minimums.
- If you'll get in. Meeting the minimums only makes you eligible, and UC goes off your official transcripts.

Every rule and its source is in [the rules](docs/RULES.md). Found a wrong number? [Open an issue](https://github.com/reydon920/uc-transfer-planner/issues) and link the source.

## Coming next

- CSU credit for AP exams, from the CSU's external exam chart
- Cal-GETC area tracking alongside the seven-course pattern
- Per-campus AP course credit (UCLA, Berkeley and the others differ from the systemwide chart)
- IB and A-Level exams
- Links from each planned course to its CVC Exchange listing

## Run it locally

```sh
python -m http.server 8765   # then open http://127.0.0.1:8765
node --test                  # tests, Node 20 or newer
```

## License

[MIT](LICENSE)
