# Eyes Up Cloud · stap voor stap (voor beginners)

Deze map is een kleine server (een *Cloudflare Worker*). De demo stuurt het geluid hierheen; de Worker vraagt Groq om het uit te schrijven (Whisper) en daarna om er een bon van te maken (taalmodel). **De Groq-sleutel staat alleen op Cloudflare**, nooit in de app, nooit op GitHub en nooit in een chat.

Je doet dit één keer. Reken op ongeveer 20 minuten.

## 0. Wat je nodig hebt
- Een computer met **Node.js** (versie 18 of nieuwer). Check in de Terminal: `node -v`. Geen Node? Download "LTS" op nodejs.org en installeer.
- Deze repository op je computer (GitHub Desktop: *Clone*, en kies de branch `r4-cloud-listening`).

## 1. Cloudflare-account maken (gratis)
1. Ga naar **dash.cloudflare.com/sign-up**, maak een account met je e-mail en bevestig de mail.
2. Je hoeft geen website of domein toe te voegen. Het gratis plan is genoeg (100.000 verzoeken per dag).

## 2. Groq-sleutel maken
1. Ga naar **console.groq.com** en log in (bijv. met Google).
2. Links: **API Keys** → **Create API Key** → naam: `eyes-up-worker`.
3. Je ziet de sleutel één keer (begint met `gsk_`). Klik op kopiëren. **Plak hem nergens anders dan in stap 5.** Niet in code, niet in WhatsApp, niet in een chat met Claude.

## 3. Terminal openen in de map `worker`
- Mac: Finder → de repository → rechtermuisklik op de map `worker` → *Services* → *New Terminal at Folder*.
- Windows: open de map `worker`, klik in de adresbalk, typ `cmd` en Enter.

Installeer het hulpprogramma (één keer):
```bash
npm install
```

## 4. Inloggen bij Cloudflare
```bash
npx wrangler login
```
Er opent een browser. Klik **Allow**. Terug in de Terminal staat "Successfully logged in".

## 5. De sleutel als geheim op Cloudflare zetten
```bash
npx wrangler secret put GROQ_API_KEY
```
Wrangler vraagt *Enter a secret value*. **Plak nu de Groq-sleutel** en druk Enter. Je ziet niets verschijnen terwijl je plakt; dat is normaal.
(Vraagt hij of hij een nieuwe Worker mag maken? Typ `y`.)

## 6. Online zetten
```bash
npx wrangler deploy
```
Aan het eind staat een adres, bijvoorbeeld `https://eyes-up-listen.<jouw-naam>.workers.dev`. Dat is het adres van Eyes Up Cloud. Dit adres is niet geheim.

## 7. De demo koppelen
Open de demo één keer met het adres erachter:
```
https://kikkemans.github.io/EYES-UP-DEMO-PUBLIC/eyes-up-handheld.html?cloud=https://eyes-up-listen.<jouw-naam>.workers.dev
```
De telefoon onthoudt het. Onder *Demo controls* staat dan "Eyes Up Cloud · set up". Wil je het vast in de app? Zet het adres bij `EU_CLOUD_URL` in `eyes-up-handheld.html` (dat mag, het is geen sleutel).

## 8. Testen
- Druk op de microfoon, zeg "Two Peroni and the nachos". Binnen ~2 s staat het op de bon.
- Geen internet of de Worker doet het niet? De app schakelt zelf terug naar herkenning op de telefoon en laat een klein bericht zien.

## Feasibility R4 draaien (37 opnames)
Vanuit de hoofdmap van de repository:
```bash
node tests/r4_run.cjs --worker https://eyes-up-listen.<jouw-naam>.workers.dev --audio "/pad/naar/de/37 opnames"
```
De uitkomst komt als nieuwe bestanden in `Testing/2. Feasibility/Ronde 4/`. Alleen het taalmodel testen (zonder geluid): `--text` in plaats van `--audio …`.

## Goed om te weten
- **Limieten**: max 60 verzoeken per minuut, max 60 s geluid per verzoek. Alleen kikkemans.github.io en localhost mogen de Worker gebruiken.
- **Privacy**: geluid wordt niet opgeslagen. De Worker logt alleen pad, duur en tijd. Groq verwerkt het geluid om het uit te schrijven.
- **Sleutel vervangen of intrekken**: maak een nieuwe in console.groq.com, doe stap 5 opnieuw, en verwijder de oude daar.
- **Logboek bekijken**: `npx wrangler tail`.
- **Tests van de Worker** (zonder sleutel, zonder internet): `npm test`.
- **Andere modellen**: `STT_MODEL` en `PARSE_MODEL` in `wrangler.toml`, daarna opnieuw `npx wrangler deploy`.
