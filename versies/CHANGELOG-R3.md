# Eyes Up handheld · R3 · wat er veranderd is

**Bestand:** `versies/eyes-up-handheld-R3.html` (één los bestand)
**Gebouwd op:** de demo van 3 december (`eyes-up-handheld.html`). Kik vroeg: "alleen tropische achtergrond moet weg, terug naar origineel". De versie van 3 december heeft die achtergrond niet, dus de originele lichte look is gebleven. Het oude bestand is niet aangepast.
**Testmateriaal:** antwoordsleutel met 37 bestellingen, twee testlogs met wat de telefoon echt hoorde (`Testlog_huidig.txt` = ronde 2, `Testlog_V3.txt` = ronde 1), de feedback van 10 testers, en een eigen testset van 48 gesprekken (`versies/test/testset-R3.json`).

De app zelf blijft in het Engels, net als de vorige versies. De knoppen heten dus bijvoorbeeld "Whole receipt" (hele bon), "Tick per item" (per item afvinken), "Undo" (ongedaan maken) en "Add" (toevoegen).

---

## 1. Scores: vóór en na

Alle scores gaan over de engine die tekst omzet in een bon. Het verstaan van het geluid zelf (Whisper of browser) zit hier niet in, behalve bij "gehoorde tekst".

| Test | 26 nov (tropisch) | 3 dec (basis) | **R3** |
|---|---|---|---|
| Antwoordsleutel, perfecte tekst mét sprekers (`score.js`, doel: niet slechter dan 26 nov) | 112/113 items (99,1%) · 33/38 perfect | 112/113 (99,1%) · 33/38 | **112/113 (99,1%) · 35/38 perfect** |
| Antwoordsleutel, tekst zónder sprekers (zoals de app hem echt krijgt) | 108/113 (95,6%) · 1 valse allergie | 108/113 (95,6%) | **110/113 (97,3%) · 0 valse allergieën** |
| Gehoorde tekst ronde 2 (`Testlog_huidig.txt`) | 49/109 (45%) · 12 te veel | 49/109 (45%) | **78/109 (71,6%) · 4 te veel** |
| Gehoorde tekst ronde 1 (`Testlog_V3.txt`) | 35/106 (33%) · 15 te veel | 35/106 (33%) | **53/106 (50%) · 10 te veel** |
| Allergieën in gehoorde tekst ronde 2 | 4/7 | 4/7 | **7/7** |
| Eigen R3-testset (48 gesprekken, groepen A–I) | 44/82 · 19/48 perfect | 44/82 · 19/48 | **82/82 · 48/48 perfect** |

**Let op, eerlijk gezegd:**
- Een deel van de klankvarianten (bijvoorbeeld "buffet" → bavette) komt uit dezelfde testlogs waarmee gescoord wordt. De score op gehoorde tekst is dus iets te rooskleurig. Een nieuwe testronde met nieuwe opnames is de echte toets.
- De eigen testset is door mij gemaakt op basis van de fouten. 48/48 betekent dat die fouten opgelost zijn, niet dat de app alles goed doet.
- De Whisper-aanpassingen (menuhint, stilte-filter) kon ik hier niet op een echt model testen. De servers met het model waren vanuit de testomgeving geblokkeerd. Ze vallen veilig terug: lukt de hint niet, dan probeert Whisper het gewoon zonder.

Zelf de scores opnieuw draaien: zie `versies/test/README.md`.

---

## 2. Spraak naar tekst (Whisper)

| Wat | Waarom | Feedback / test |
|---|---|---|
| **Whisper op het toestel is standaard**; browserspraak is de reserve als Whisper niet laadt. | Whisper verstaat menuwoorden beter en vraagt maar één keer om de microfoon. | Megaprompt; audiotest ronde 1 en 2 (32% → 48%). |
| **Laden bij het inloggen, met een voortgangsbalk** ("Loading voice AI · 37%") bovenaan de handheld. | De eerste keer duurt de download even. Nu zie je hoe ver hij is, en bij de eerste tafel is hij klaar. | Megaprompt. |
| **Keuze Snel / Nauwkeurig** ("Fast" is standaard, "Accurate" is groter). De oude "Light" is uit de lijst. Op een telefoon is alleen Fast te kiezen, want Accurate is te zwaar voor het geheugen. | Snel genoeg om mee te praten. Nauwkeurig is er voor de laptop. | Megaprompt. |
| **Menuhint**: Whisper krijgt de namen van het menu mee, zoals "bavette", "gyoza" en "pornstar martini". | Dan schrijft hij eerder "bavette" dan "buffet". | Testlogs: buffet, cornstar, fonta, pellini enzovoort. |
| **Stilte- en ruisfilter** (`QUIET`, zoals in Ravi's code): te zachte of te korte stukjes gaan niet naar Whisper. Losse "uh", "hmm" en "[music]" worden weggegooid. | Whisper verzint tekst bij stilte (hallucineren), bijvoorbeeld "Thank you for watching". | Testlogs: lege of verzonnen beurten. |
| **Herhalingen inkorten**: "two cokes two cokes two cokes" wordt één keer "two cokes". | Whisper kan blijven hangen in een herhaling. Dat werden dan te veel items. | Testlogs. |

## 3. De engine (tekst → bon): 8 bekende fouten

| # | Wat | Waarom | Feedback / test |
|---|---|---|---|
| 1 | **Spreker per zin.** Eén stuk spraak wordt in zinnen geknipt, en elke zin krijgt zijn eigen spreker (ober of gast). Zonder leestekens wordt ook geknipt waar een gastzin op een oberzin volgt. | Whisper levert vraag en antwoord vaak als één stuk. Dan werd alles als "ober" gelezen en kwam er niets op de bon. | Opnames 1, 3, 16, 19, 23 (testset groep A). |
| 2 | **Vraag + bevestiging.** "Do you have the tiramisu?" … "Yes please": na een bevestiging van de gast komt het item erop. Is het onzeker (meteen "yes" na de vraag), dan wordt het een **gele check**. | Eerst bleef zo'n bestelling hangen als "vraag, niet besteld". | Testset groep B (4 gesprekken, ook in het Nederlands). |
| 3 | **Uitverkocht.** "Sorry, the burrata is sold out" haalt het item weg. Zegt de gast het later toch, dan wordt het een gele check. | Uitverkochte items kwamen gewoon op de bon. | Opnames 15, 20, 37 (groep C). |
| 4 | **Vragen van gasten** ("Is the tartare raw?", "What kind of beers do you have?") zijn geen bestelling. | Vragen werden besteld. | Groep D. |
| 5 | **Notities alleen van de gast**, kort (maximaal 8 woorden), zonder vraagteken en zonder ober-zinnen. | De ober-praat kwam als notitie op de bon ("enjoy your meal"). | Opnames 5, 12, 25, 29 (groep E). |
| 6 | **Gesplitste woorden** aan elkaar ("pornstar … martini" over twee stukken spraak, "rib eye", "side salad"). | Whisper knipt soms midden in een gerecht. | Groep F. |
| 7 | **Klankvarianten** (ruim 60), waaronder alle uit de megaprompt: buffet → bavette, truffle rice → truffle fries, steak the tire / steak attire → steak tartare, cornstar → pornstar martini, not chose → nachos, fonta → Fanta, lots of macchiato → latte macchiato, peanovico / pinotricho → pinot grigio, side sell it → side salad, nut spicy → not spicy. Plus pellini → bellini, tunic → tonic, apostle splits → aperol spritz, profound rose → rosé Provence en meer. | Zo hoort de telefoon het echt. | Testlogs ronde 1 en 2 (groep G). |
| 8 | **Allergie voor de tafel, schaaldieren, vegetarisch.** "Without nuts" bij een gerecht zet de notenallergie ook op de tafel. "Seashell" wordt shellfish. "I'm vegetarian/vegan" komt bij de tafel en waarschuwt bij vlees of vis. "I can't have gluten" telt als allergie. | Allergieën werden gemist (4/7 in ronde 2). | Opnames 30, 35; Puck: "handig dat hij aangeeft in welk product de allergie zit" (groep H). |

Verder:
- **Ongedaan maken van een correctie in een losse zin.** "Oh no, never mind. The lemon squeezy" werkt nu.
- **Een aanbod van de ober vervalt** als de gast iets anders kiest.
- **Onzeker gehoord** (een woord dat alleen ongeveer op een gerecht lijkt) gaat nooit meer stil de bon op. Het wordt een gele check.

## 4. Het scherm: 9 aanpassingen uit de feedback

| # | Wat | Waarom | Feedback |
|---|---|---|---|
| 1 | **Eén tik aan, één tik uit** is standaard. Vasthouden blijft een instelling: menu ⋮ › Microphone, of Demo controls › Microphone. Bovenin staat een duidelijke **rode pil "Listening 0:12"** met timer. Tik op de pil om te stoppen. De timer staat ook onder de microfoon. Na **3 minuten zonder spraak** gaat de microfoon vanzelf uit. | Vasthouden is onhandig met een blad in je hand. Je moet altijd zien dat hij luistert. | 6/10 wil één tik. Sarah: "dat vasthouden vind ik niet fijn". Sarah, over privacy: "als ik met een collega roddel wil ik niet dat het systeem meeluistert". |
| 2 | **Gehoorde items als tegels** onder de zin in het transcript: **groen** = op de bon, **geel** = check eerst, **rood** = bevat een allergeen van deze tafel. Het aantal (groot, bijvoorbeeld "2×") en de gerechtnaam zijn groter. | In één oogopslag zien wat de app gehoord heeft en wat hij ervan gemaakt heeft. | Merel: "kort en krachtig, de kleuren maken het duidelijk". Tijn: "duidelijk wat de app gehoord heeft en wat hij ervan gemaakt heeft". Tegels scoorde 4,2 (de hoogste). |
| 3 | **Rustiger transcript.** De tijd, het bron-icoontje, de taal-chips en de knop "Check in Receipt" bij elke zin zijn weg. Een taallabel staat er alleen nog als het géén Engels is. De gesproken tekst is grijzer, zodat de tegels voorop staan. Het lichte thema is gebleven. | Minder kleine dingen op het scherm. | Sil: "overzichtsscherm beetje druk". Merel: "er gebeurt nog te veel op het scherm". Lani: "lichte app fijn". |
| 4 | **Twee manieren van checken** bovenaan de nieuwe bestelling: **"Whole receipt"** (alles in één keer met "Confirm all") en **"Tick per item"** (een vinkje per regel; Confirm werkt pas als alles is afgevinkt, en de knop zegt hoeveel er nog te gaan zijn). De keuze wordt onthouden. Verandert een item door spraak, dan gaat het vinkje er weer af. | Iedereen checkt anders. | 5/10 wil de hele bon, 5/10 item voor item. |
| 5 | **Herhaling van de ober laat zien wat er veranderde.** Na "so that's three cokes…" verschijnt een gele melding **"What changed: Coca-Cola 2 → 3"** (of "Bavette steak added" / "removed"), met één tik **Undo**. Op de bon is de veranderde regel gemarkeerd (gele streep, label "2 → 3" of "new"). | Je wilt zien wat de herhaling gedaan heeft, en het terug kunnen draaien. | 9/10: "Ja, maar laat zien wat er veranderde". |
| 6 | **Twijfel nooit stil aanslaan.** Onzeker gehoord, een vraag gevolgd door "yes", of een uitverkocht item: dat wordt een **gele check-tegel** met de reden ("Not sure what was heard: 'bavrettre steak'"). Pas na een tik op **Add** gaat het op de bon; met **✕** gaat het weg. Op de bon staat een blok **"To check"**. Bij Confirm met open checks waarschuwt de app eerst één keer. | Liever één tik extra dan een verkeerd item naar de keuken. | Sil: "als ik onzeker ben ga ik alles dubbel controleren". Puck en Lani: "bang dat hij iets verkeerds aanslaat". |
| 7 | **Snel zelf toevoegen.** Een grote knop **"+ Add"** naast de microfoon opent zoeken op naam, met de gerechten van deze tafel bovenaan. Eén tik = één erbij. Een **groene of rode tegel aantikken** opent hetzelfde aanpassen-scherm als op de bon (aantal, keuze, notitie). | Zelf iets toevoegen moet net zo snel zijn als praten. | Tijn: "ik moet zelf dingen gemakkelijk kunnen toevoegen". 4/10 tikt liever zelf in. |
| 8 | **Allergie per gerecht.** Op de tegel en op de bon staat "⚠ Contains gluten" bij het gerecht zelf, ook nadat je op "Keep" hebt getikt ("kept for the table"). De voorstellen om te wisselen (bijvoorbeeld "Swap for Edamame") zijn gebleven. Vegetarisch en vegan staan bij de tafel als dieet, niet als allergie. | Je ziet welk product het allergeen heeft, en welk allergeen. | Puck: "handig dat hij aangeeft in welk product de allergie zit". |
| 9 | **Aantallen groot op de bon**: "2×" staat groot en vet vóór elk gerecht, ook vóór iets dat nog niet verstuurd is. | Snel zien hoeveel van iets. | Amélie: "duidelijk gerechten en hoeveelheid bijhouden". |

## 5. Testmodus

- Demo controls › **"Listening test · R3 (37 recordings)"**: opname 1 = tafel 101 … opname 37 = tafel 137.
- **"Copy test log"** begint nu met `EYES UP LISTENING TEST · R3 · <datum> · engine: <engine>`. Per opname staat er wat gehoord is, wat op de bon staat, de allergieën van de tafel en (nieuw) de **gele checks** die niet op de bon staan.
- Getest op 375 px breed (iPhone-formaat): er zijn geen fouten in de console. De rode pil en het tafelnummer passen naast elkaar; tijdens het luisteren verdwijnen de knoppen voor de vorige en volgende tafel. Daarna ook op een laptopscherm gecontroleerd.
- De microfoon werkt alleen via **https** (GitHub Pages) of via een bestand op de laptop, niet in een voorbeeldvenster.

## 6. Wat (nog) niet werkt of niet getest is

- **Whisper op een echte telefoon** kon ik niet testen, omdat het model vanuit de testomgeving niet te downloaden was. Test dit eerst op je eigen telefoon, met wifi (de eerste download is groot).
- **Gele checks** kosten een tik extra. Als testers ze te vaak zien, kunnen we de grens bijstellen.
- **Kopie naar `~/Documents/Hotelschool/…`**: niet gedaan. Ik had geen toegang tot je laptop. Zet het HTML-bestand en deze changelog daar zelf neer.
- **Push naar de `eyes-up`-repository** was niet toegestaan vanuit deze sessie. Alles staat daarom in `EYES-UP-DEMO-PUBLIC`, op de branch `claude/sharp-mccarthy-w3l8he`, in de map `versies/`.
- **`index.html` van de publieke demo is niet aangepast.** Dat gebeurt pas als Kik het bevestigt.
- Installeer je de app op je beginscherm vanuit deze versie, dan opent hij nog de oude handheld (dat staat zo in de manifest). Gebruik voor R3 gewoon de link.
