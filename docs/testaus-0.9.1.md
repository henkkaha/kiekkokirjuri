# Version 0.9.1 varmennus

Tarkistettu 12.12.2026. Testiaineisto oli erillinen; käyttäjän puhelimessa olevia otteluita ei käsitelty.

## Automaattiset testit

`node --test tests/*.test.mjs`: **222 läpäistyä, 0 epäonnistunutta**.

`node --check app.js`, `node --check screen-wake-lock.js` ja `git diff --check`: läpäisty.

- Maali-ikkuna avautuu natiivista painikkeesta valmiissa, pysäytetyssä, käynnissä olevassa ja erän päättymisen tilassa. Painikkeen tekstin ja kuvakkeen napautus avaavat saman ikkunan kerran. Päättyneen ottelun suojaus säilyy.
- Kellokentän tai haptisen painikkeen kosketus ilman päättävää tapahtumaa ei lukitse myöhempiä painalluksia. Vanhaan toteutukseen verrattu jumitapaus tuotti kolmella tavallisella napautuksella 0, 0 ja 0 toimintoa; korjattu toteutus tuotti yhteensä 1, 2 ja 3. Riippumaton tarkistus toisti tuloksen.
- Usean sormen eleet, toissijaiset kosketukset ja vedot eivät tee vahinkokirjauksia. Tavallinen syöttökentän fokuksen vaihtuminen ei ohita vetosuojausta. Ikkunan fokuksen menetys ja sivun piiloutuminen tyhjentävät kesken jääneet eleet ja viivästetyt palautekutsut.
- Hereilläpidon testit kattavat palautetun ottelun, pelikatkot, erätauot, ottelun päättämisen, uuden ottelun, samanaikaiset pyynnöt, vanhentuneet hyväksynnät ja hylkäykset, järjestelmän vapautukset, taustalle siirtymisen, bfcachen, API-virheet sekä rajatut palautusyritykset.
- Uusi hereilläpitomoduuli sisältyy offline-pakettiin. Jos se puuttuu julkaisusta, service worker ei korvaa aiempaa täydellistä pakettia vajaalla versiolla.

## Selaimessa kokeiltu käyttöpolku

Pilvi-Chrome, puhelimen kokoinen 440 × 850 CSS-pikselin näkymä. iPhonen haptisen kytkimen ominaisuustunnistus mallinnettiin testisivulla; kyseessä ei ollut iOS-selain. Hereilläpitotestissä käytettiin Chromen oikeaa Screen Wake Lock API:a, jonka pyyntö- ja vapautustapahtumat näytettiin testisivulla.

1. Erillinen keskeneräinen EKS Blue – EVU -ottelu avattiin kellon ollessa pysäytettynä. Selain myönsi yhden näytön hereilläpitolukon heti alussa.
2. Kello korjattiin ajasta 14:00 aikaan 12:30. Hereilläpito säilyi.
3. EKS Bluen torjuntapainiketta napautettiin kerran. Yksi torjunta tallentui maalivahdille #29 ajassa 02:30.
4. Maali-painike avasi joukkuevalinnan. Valittiin EKS Blue, maalintekijä #88 ja syöttäjä #98. Yksi tallennus tuotti yhden maalin, tuloksen 1–0 ja yhteensä kaksi tapahtumaa.
5. Hereilläpito säilyi kellon ollessa pysäytettynä ja lomakkeita avattaessa. Pyyntöä ei toistettu jokaisen kirjaamisen tai näkymän päivityksen yhteydessä.
6. Ottelu merkittiin päättyneeksi. Tilastot näyttivät yhden maalin ja yhden torjunnan, ja selain vapautti hereilläpitolukon.

## Rajat

Fyysistä iPhonea tai Android-laitetta ei ollut käytettävissä. Käyttäjän iPhonen tarkkaa kesken jääneen kosketuksen tapahtumasarjaa tai näytön fyysistä himmenemistä ei voitu toistaa. Sovelluksen jumitila ja hereilläpidon tilakoneen virhetilanteet on toistettu automaattisesti.

Screen Wake Lock toimii iOS/iPadOS-kotinäyttösovelluksissa versiosta 18.4 alkaen ([WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)). Käyttöjärjestelmä voi estää tai vapauttaa pyynnön esimerkiksi virransäästön vuoksi ([W3C](https://www.w3.org/TR/screen-wake-lock/)). Jos ensimmäisen erän kello palautetaan täyteen aikaan, yhtään tapahtumaa ei ole kirjattu ja kello on pysäytetty, tilanne tulkitaan aloittamattomaksi otteluksi.

Tallennusmuoto ja selaintallennuksen avaimet eivät muutu. Tuntopalautteen fyysinen voimakkuus ja eri puhelimien käyttöjärjestelmäasetukset eivät olleet tämän selainvarmennuksen kohteena.
