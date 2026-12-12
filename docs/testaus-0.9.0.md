# Version 0.9.0 varmennus

Tarkistettu 12.12.2026. Testiaineisto oli erillinen; käyttäjän puhelimessa olevia otteluita ei käsitelty.

## Automaattiset testit

`node --test tests/*.test.mjs`: **206 läpäistyä, 0 epäonnistunutta**.

Mukana ovat aiemmat ottelu-, tallennus-, kieli-, haptinen palaute- ja jakamistestit sekä uuden koosteen laskenta-, renderöinti- ja integraatiotestit. Uusi kattavuus käsittää Helsingin vuorokausirajan ja kesäajan, koti/vieras-puolen vaihtumisen, samat numerot eri pelaajilla/joukkueilla, puuttuvat nimet, tasapisteet, maalivahtien vaihdot, tuntemattomat maalivahdit, tyhjän maalin, voittomaalikilpailun, nollan laukauksen, vanhojen tietojen korjauksen sekä varmuuskopion ja arkiston läpi säilyvän maalivahtikohdistuksen. Palautetun täsmälleen saman ottelun kopio lasketaan kerran; eri versioista annetaan tarkistusilmoitus.

`node --check app.js` ja `git diff --check`: läpäisty.

## Selaimessa kokeillut käyttöpolut

Pilvi-Chrome, puhelimen kokoiset 440 × 850 ja 320 × 568 CSS-pikselin näkymät.

- Kolme saman päivän EKS White -ottelua, joista yksi vierasjoukkueena: yhteistulos 6–5, kaksi päättynyttä voittoa ja yksi keskeneräinen ottelu. Pisteet Haho 4+2=6 ja Niemelä 2+4=6; maalit ratkaisevat järjestyksen.
- Eri päivä ja puuttuva päivämäärä näkyivät omina ryhminään. Tunnistamattoman joukkueen ottelu pysyi poissa, kunnes oma puoli valitaan.
- Kahden puuttuvan päästetyn maalin kohdistaminen koko ottelun maalivahdille muutti tilaston 35 torjuntaan, 5 päästettyyn ja 87,5 prosenttiin.
- Yksittäisen maalin muuttaminen tyhjän maalin osumaksi säilytti tuloksen ja muutti maalivahtirivin arvoihin 35, 4 ja 89,7 %.
- Englanninkielinen tekstikooste syntyi suomenkielisestä sovelluksesta. Kopiointi näytti välittömän tilan ja lopuksi näkyvän leikepöytävahvistuksen.
- Ruotsinkielinen käyttöliittymä ja kooste toimivat. Pienen näkymän dokumentin sisältöleveys ei ylittänyt käytettävissä olevaa leveyttä.
- Yksi suoran torjuntanapin painallus lisäsi yhden tapahtuman. Painikkeen sijainti ja koko pysyivät samoina ennen kirjausta ja sen jälkeen (320 pikselin näkymässä x=12, y=261, leveys=144, korkeus=60).
- Uusi vastustajan maali tallensi valitun maalivahdin #61 automaattisesti. Aikakorjauksen jälkeen kohdistus muuttui tuntemattomaksi eikä palannut virheellisesti vanhaksi joukkuetta uudelleen valittaessa.
- Arkistoidun päivämäärättömän ottelun avaaminen, päivämäärän asettaminen ja paluu päivän koosteeseen toimivat. EKS Blue- ja White-pelaajat pysyivät eri riveillä.
- Sovelluksen offline-valmius vahvistettiin, testipalvelin pysäytettiin ja sovellus ladattiin uudelleen. Päivän näkymä, tallennetut korjaukset ja uuden ruotsinkielisen tekstikoosteen luominen toimivat palvelimen ollessa poissa käytöstä.

## Rajat

Tämä varmennus ei ollut fyysisellä iPhonella tai Android-laitteella tehty testi. Aiemman version tuntopalautteen fyysisiä laiteominaisuuksia ei tällä kierroksella testattu uudelleen. PNG-kuva ja julkinen linkki koskevat edelleen yksittäistä ottelua; päivän koosteessa on tekstivienti. Muiden laitteiden otteluita ei yhdistetä automaattisesti.
