# R3 test scripts

You only need Node.js. The scripts take the "Eyes Up core" (the part that turns text into an order) out of a handheld HTML file and run it without a browser.

| Script | What it checks |
|---|---|
| `score-R3.js <handheld.html>` | Our own R3 test set (`testset-R3.json`, 48 conversations in groups A–I), one for each known error. Add `--json` for machine output. |
| `score-audio-R3.js <handheld.html> <Antwoordsleutel_37_bestellingen.json> [Testlog.txt]` | The 37 real recordings. Without a test log it uses the clean text from the answer key, without speakers. With a test log ("Copy test log" from the demo) it uses what the phone really heard. Add `--fails` or `--verbose` for details. |
| `baseline-3dec.json` | The R3 test set score of the 3 December version, for before/after. |

The answer key and test logs are in the `Kikkemans/eyes-up` repository (`Antwoordsleutel_37_bestellingen.json`, `Testlog_huidig.txt`, `Testlog_V3.txt`).

Example:

```bash
node score-R3.js ../eyes-up-handheld-R3.html
node score-audio-R3.js ../eyes-up-handheld-R3.html ../../../eyes-up/Antwoordsleutel_37_bestellingen.json ../../../eyes-up/Testlog_huidig.txt
```

The official `score.js` (with speaker labels) works too. Put the core from the HTML in a separate `.js` file, then run `node score.js core.js labels`.
