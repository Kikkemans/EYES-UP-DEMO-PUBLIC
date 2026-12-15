# Eyes Up · R4 · branch `r4-cloud-listening`

Basis: `claude/focused-turing-xd3rg4` (R3.3, met ✓/✗ per nieuw gehoord item). `main` en de andere branches zijn niet aangepast.
Twee doelen: **feasibility R4** (veel betere herkenning via de cloud, zonder dat iemand een API-sleutel invult) en **desirability R2** (begeleide test met ±5 kelners).

## Wat er veranderd is en waarom

### 1. Eyes Up Cloud (nieuw, standaard)
| Wat | Waarom (feedback) |
|---|---|
| Cloudflare Worker `worker/`: `POST /transcribe` (Groq Whisper large v3 turbo, met alle menunamen als hint) en `POST /parse` (taalmodel in JSON-modus → bon-items). | R3: soundalikes en menunamen werden verkeerd gehoord ("Peroni", "gyoza", wijnnamen). Een groot model met het menu als hint hoort die veel beter dan het kleine model op de telefoon. |
| Systeemprompt: alleen menu-items; wat de **gast** zegt telt, de read-back van de kelner corrigeert alleen; "nul/0" is nooit een aantal; vragen, uitverkocht en twijfel zijn geen bestelling; bij twijfel lage zekerheid. | R3: **wie-zei-wat** (read-back telde dubbel), **"0"** ("Coke Zero" → 0 cola), **aantallen**, en vragen die als bestelling op de bon kwamen. |
| De sleutel staat alleen als Worker-secret (`wrangler secret put GROQ_API_KEY`). CORS alleen voor kikkemans.github.io en localhost, max 60 verzoeken/min, max 60 s geluid, geluid wordt niet opgeslagen, log alleen pad/duur/tijd. | Niemand hoeft nog een sleutel te plakken (R3: kelners konden de oude Groq/OpenAI-instelling niet gebruiken), en de sleutel kan niet lekken via de browser of GitHub. |
| In de app: "Eyes Up Cloud" is de standaard. Het oude veld om een Groq/OpenAI-sleutel te plakken is weg. Browser-spraak en Whisper op de telefoon blijven als terugval onder *Demo controls*. | Eenvoud voor de kelner; demo blijft werken zonder internet. |
| Geen internet of Worker-fout → automatisch terug naar herkenning op de telefoon + klein bericht ("No connection to Eyes Up Cloud · the phone writes it down itself"). Na 60 s probeert hij de cloud weer. | Een dienst mag nooit stilvallen door wifi. |
| Lage zekerheid (< 0,6) → regel **oranje** met "· check" op de bon en de tegel. | R3: kelners wilden zien *waar* ze moeten controleren, niet alles opnieuw nalezen. |

### 2. Allergie-vangnet (los van AI)
Vaste woordenlijst NL/EN: noten, pinda, gluten, lactose, schaaldieren, ei, soja, vis, sesam, selderij, mosterd, lupine, sulfiet, weekdieren, vegan, vegetarisch. Staat het in de tekst (met een allergie-context zoals "allergie", "geen", "zonder", "free") maar niet in het AI-resultaat → toch **rood** op de bon + melding "Allergy heard … check the receipt".
*Waarom:* R3 **allergieën** waren het grootste risico (1 gemist, 1 vals). Een AI mag dat nooit alleen beslissen. Selderij, mosterd, lupine, sulfiet, weekdieren, vegan en vegetarisch zijn toegevoegd aan de allergenenlijst van de app.

### 3. Testlog per opname
Per opname: bron (cloud / browser / whisper), ruwe tekst, AI-JSON, de bon daarna, tijd (ms uitschrijven + ms lezen), en wat het vangnet toevoegde. Zit in *Copy test log* ("R4").

### 4. Demo-fixes (verzoek Kik)
- **Handmatig bestellen**: geen keuze "Item by item / Whole receipt" en geen ✓/✗ meer bij items die je zelf intikt. ✓/✗ blijft alleen voor wat de app **hoorde**.
- **Bon: vasthouden = Edit.** Een regel op de bon (nieuwe bestelling) lang vasthouden opent hetzelfde Edit-scherm als de Edit-knop.
- **Expo-modus**: alle FOH/BOH-inklok- en reserveringsinfo is weg ("walk-in 2p", "Kik is clocked in", klok-chips, labour-tegels).
- **Notities onder een item alleen als ze over het product gaan.** "Please, thank you" of "with a smile" komt niet meer onder een cappuccino; "not too hot", "sauce on the side", "oat milk" wel.
- **Echte iPhone Pro-maat**: op een computer is het demoscherm precies 402 × 874 punten (iPhone 16 Pro) met een rand van 10 px.

### 5. Desirability R2: "Test met Kik" (`?test=r2`)
- Startscherm NL/EN met de uitleg ("Je bent kelner. Kik is de gast. …") + toestemming (18+, vrijwillig, anoniem, stoppen mag, contact A. Duszczynska) + voornaam / zaak / jaren ervaring.
- 5 vaste rolkaarten voor Kik, makkelijk → moeilijk (1 drankje · tafel van 2 · keuzes/cuisson · wijziging halverwege · allergie + uitverkocht), alleen gerechten van het menu. Kik's scherm/print: `?test=r2&rol=kik`.
- Per bestelling gemeten: tijd start → versturen, aantal ✓, ✗ en correcties, luister-drukken, fouten t.o.v. de kaart.
- Na 5: SUS (10 standaardvragen, 1–5), "Zou je dit in je eigen dienst gebruiken? (1–5)", "Wat moet beter?", pilot / op de hoogte / nee.
- Resultaten: **WhatsApp naar Kik**, **Kopieer**, **Download JSON** (ook alle deelnemers samen). Kik's nummer: `R2_WA_NR` bovenaan `r2/r2.js` (vult Kik zelf in, staat nergens anders).
- *Waarom:* desirability R1 / Synthesis: kelners wilden het zelf proberen in een echte bestelling, en de vraag **"who else?"** (wie gebruikt het nog meer) komt terug in het doorvragen (protocol).
- `r2/Testprotocol_R2.pdf`: één pagina met klaarzetten, wat Kik zegt, wat te observeren, tijd per persoon (±15 min).

### 6. Feasibility R4-test
`tests/r4_run.cjs` speelt de 37 opnames door de cloud-route en scoort met de R3-antwoordsleutel en dezelfde methode (items, keuzes, allergieën, te veel, volledig goede bestellingen). Uitvoer: nieuwe bestanden in `Testing/2. Feasibility/Ronde 4/` (nooit overschrijven), naast R3 (81/114 = 71%). Test 10 (Peroni) en 13 (curry) staan apart als open vragen in de sleutel.

## Tests
| Test | Uitkomst |
|---|---|
| `worker/test/worker.test.mjs` (nep-Groq, geen sleutel) | 12/12 |
| `tests/e2e/r4.e2e.cjs` (iPhone, nep-cloud: audio → /transcribe → /parse → bon, oranje, vangnet, testlog, vasthouden = Edit, handmatig zonder ✓/✗, terugval zonder internet, 402×874, geen klok-info) | 15/15 |
| `tests/e2e/r2.e2e.cjs` (hele R2-test: toestemming, 5 kaarten foutloos, ✗-correctie geteld, SUS = 75, JSON, Kik-kaarten) | geslaagd |
| `tests/r3/score-R3.js` (testset 48) | 29/48 (R3.3 was 28/48) |
| `tests/r3/score-audio-R3.js` (37 opnames, schone tekst) | 109/113 items, 25/38 perfect (gelijk aan R3.3) |
| `tests/r4_run.cjs --mock` (zelftest script) | werkt |

**Nog niet gedaan:** de echte R4-meting. Daarvoor zijn de 37 opnames nodig (staan in geen enkele repo) en een online Worker met sleutel. Zie `worker/README.md`.


## Update 15-12-2026 · alleen Cloudflare
| Wat | Waarom |
|---|---|
| De Worker gebruikt nu Cloudflare Workers AI (`@cf/openai/whisper-large-v3-turbo` voor spraak, `@cf/meta/llama-3.3-70b-instruct-fp8-fast` voor de bon) in plaats van Groq. Geen `GROQ_API_KEY` meer, geen secret-stap. | Aanmelden bij Groq werd geblokkeerd. Met alleen Cloudflare is er één account, geen sleutel, en gaat het geluid naar geen extra partij. |
| `worker/test/worker.test.mjs` werkt met een nep-Workers AI. | 14/14 |
