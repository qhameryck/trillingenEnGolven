# Trillingen en golven

Interactieve lessen en simulaties over **harmonische trillingen**, gemaakt voor de masterpraktijkproef van de Educatieve Master (UGent). De doelgroep zijn leerlingen in een richting **zonder sterke wetenschappelijke achtergrond**: weinig formules, veel zelf kijken, slepen en voorspellen.

**Live site:** https://qhameryck.github.io/trillingenEnGolven/

## Hoe werkt het voor de leerling?

1. **Startpagina** (`index.html`): kies een onderwerp. Voorlopig is enkel *Trillingen* klaar; *Golven* en *Geluid* volgen.
2. **Trillingen** (`trillingen/trillingen.html`): het overzicht met het leerpad, de simulaties en de download.
3. **Leerpad**: een verplichte route van een introductie en acht stappen. Een stap gaat pas open als de oefeningen van de vorige stap juist zijn.
4. **Simulaties**: na de eindcheck van het leerpad worden de drie simulaties vrijgegeven.
5. **Download**: na het leerpad kunnen leerlingen ook een samenvatting (pdf, 2 blz. A4) downloaden en afdrukken.

## Het leerpad

| Stap | Onderwerp |
|------|-----------|
| Intro | Massa aan een veer: kijken en voorspellen, nog zonder formules |
| 1 | Wat is een trilling? |
| 2 | Evenwichtsstand |
| 3 | Uitwijking |
| 4 | Amplitude |
| 5 | Periode |
| 6 | Frequentie |
| 7 | De hoekfrequentie ω |
| 8 | Eindcheck |

Elke stap volgt hetzelfde stramien:

- een **denkvraag** over de massa-veer met een verplichte **voorspelling** (in een volledige zin) voor de rest van de pagina zichtbaar wordt;
- een kleine simulatie waarin de leerling de massa zelf **sleept en loslaat**;
- een **kijkopdracht** en een korte **uitleg**;
- een blok **Veelgemaakte denkfouten** (misconcepties die eerst worden opgeroepen en dan weerlegd);
- **oefeningen** met directe feedback. Pas als alles juist is, gaat de knop *Volgende* open.

Uitbreidingen (bv. wrijving in stap 3) zijn blauw gemarkeerd als *Uitbreiding*.

## De simulaties

Alle drie hebben dezelfde opbouw: twee benoemde functievoorschriften bovenaan (*algemeen* en *van deze trilling*), alles in SI-eenheden, en een bedieningspaneel met twee rijen van drie blokken.

| Simulatie | Wat trilt | Extra |
|-----------|-----------|-------|
| **Massa-veersysteem** | uitwijking y van de massa (m) | snelheidspijl v, krachtpijl F, wrijving |
| **Schommelschip op de kermis** | hoek θ van de arm (rad, ook in °) | snelheidspijl v rakend aan de cirkelbaan, wrijving |
| **Membraan van een luidspreker** | uitwijking y van de stofkap (m) | snelheidspijl v, geluid (222 Hz), foto van een echte luidspreker |

Gemeenschappelijk:

- **Slepen om te starten:** het voorwerp hangt stil in de evenwichtsstand. De leerling sleept het uit evenwicht en laat los; de amplitude volgt uit waar je loslaat.
- Schuifregelaars voor **amplitude** en **periode**.
- **Meetwaarden** t, y (of θ) en v live onder elkaar.
- Aparte vinkjes om **A (of θmax), T en v** te tonen op de tekening en de grafiek (standaard aan).
- Knoppen **Pauze**, **Opnieuw** en een keuze voor de afspeelsnelheid.

## Vergrendeling en voortgang

De voortgang wordt bewaard in de `localStorage` van de browser (dus per toestel en per browser):

- `leerpad-stap-N`: stap N is afgewerkt;
- `leerpad-antwoorden-N`: de juiste antwoorden van stap N, zodat leerlingen ze niet opnieuw moeten invullen;
- `leerpad-voltooid` = `ja`: het hele leerpad is af, simulaties en samenvatting gaan open.

`trillingen/scriptUnlock.js` regelt dit. Kaartjes met `data-locked` blijven grijs tot het leerpad af is, en een simulatiepagina stuurt een leerling die het leerpad nog niet deed terug naar het overzicht.

**Voor de leraar:**

- Zet `?leraar` achter de url van `trillingen.html` om alles meteen te ontgrendelen.
- Of in de console van de browser (F12): `localStorage.setItem('leerpad-voltooid', 'ja')`.
- Alles terugzetten: `localStorage.clear()`.

## Mappenstructuur

```
index.html                  startpagina (onderwerpen)
mainPage.css                stijl van startpagina en overzichtspagina's
trillingen/
  trillingen.html           overzicht: leerpad, simulaties, download
  scriptUnlock.js           vergrendeling via localStorage
  samenvatting/
    samenvatting-trillingen.pdf
  leerpad/
    Intro/                  introductie massa-veersysteem
    stap1-...stap8-*.html   de acht stappen
    scriptLeerpad.js        mini-simulaties, vragen, feedback, voortgang
    styleLeerpad.css
    media/                  filmpjes
  massaVeerSysteem/         simulatie massa-veer
  schommelschip-simulatie/  simulatie schommelschip
  luidspreker-simulatie/    simulatie luidspreker (+ img/)
```

## Technisch

- Gewone HTML, CSS en JavaScript, zonder framework of build-stap. De simulaties tekenen op een `canvas`.
- Lokaal bekijken: open `index.html` in de browser, of gebruik *Live Server* in VS Code.
- Publiceren: elke push naar `main` wordt automatisch online gezet via GitHub Pages. Na een push kan het enkele minuten duren voor de nieuwe versie zichtbaar is (cache).

## Bronnen

- Filmpje cirkelbeweging en massa-veer (stap 7): *Circular Motion vs Mass on Spring*, Harvard Natural Sciences Lecture Demonstrations.
- Foto luidspreker: middentoner van [Audio System](https://en.audio-system.de/products/single-speaker/midrange/) (type 200 EVO).

## Auteur

Quinten Hameryck, Educatieve Master, Universiteit Gent (2026-2027).
