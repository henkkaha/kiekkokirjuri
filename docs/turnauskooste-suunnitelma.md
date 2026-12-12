# Päiväkohtainen turnauskooste

**Tila: SUUNNITELMA — ei vielä toteutettu.** Käyttäjän jatkoidea 12.12.2026. Tuntopalautteen päivitys tehdään ensin; tämä dokumentti ei muuta sovelluksen toimintaa.

## Käyttö

Ottelut-näkymä ryhmittelee saman ottelupäivän pelit ja tarjoaa **Päivän kooste** -toiminnon. Käyttäjä näkee mukaan tulevat ottelut ja voi poistaa harjoituspelin, lisätä puuttuvan pelin tai nimetä ryhmän esimerkiksi turnaukseksi. Pelkkä sama päivämäärä on ehdotus: se ei tarkoita automaattisesti samaa turnausta tai samaa joukkuetta.

Koosteessa ovat valitut ottelut tuloksineen, oman joukkueen maalit ja syötöt, pelaajien pistepörssi sekä riittävän täydellisiin kirjauksiin perustuvat maalivahtitilastot. Nykyinen keskeneräinen ottelu voidaan ottaa mukaan, mutta se merkitään keskeneräiseksi. Arkistossa ja aktiivisena oleva sama ottelu lasketaan vain kerran ottelutunnuksen perusteella. Joukkueen koti/vieras-puoli voi vaihtua otteluiden välillä.

Oletus on yhden EKS-ryhmän kooste. Blue-, Black-, White- ja Yellow-ryhmiä ei yhdistetä numeron tai paitavärin perusteella. Kaikkien EKS-ryhmien yhteinen turnauspörssi voidaan tehdä erikseen valitsemalla ryhmät ja vahvistamalla mahdolliset samat pelaajat.

## Ottelupäivä

Ryhmittelyn päivä määritetään **Europe/Helsinki**-aikavyöhykkeessä, ei UTC-päivänä eikä katselijan laitteen aikavyöhykkeen mukaan. Nykyinen `game.date` on ISO-aikaleima; siitä muodostetaan Helsingin kalenteripäivä `Intl.DateTimeFormat`-toiminnolla. Uusille otteluille kannattaa tallentaa lisäksi käyttäjän valitsema kalenteripäivä muodossa `YYYY-MM-DD`, jotta matkustaminen tai laitteen aikavyöhykkeen vaihto ei muuta sitä.

Päivä on korjattavissa ottelun asetuksista. Puuttuva tai virheellinen päivä näytetään erikseen, eikä sitä arvata tämän päivän otteluksi. Yön yli ulottuvan turnauksen pelit voidaan tarvittaessa liittää samaan nimettyyn ryhmään käsin.

## Pelaajien yhdistäminen ja pistepörssi

Nykyinen pelaajan tunnistus toimii yhden ottelun sisällä yhdistelmällä joukkuepuoli + pelinumero. Se ei riitä turnaukseen: sama numero voi kuulua eri pelaajille, sama pelaaja voi vaihtaa numeroa tai EKS-ryhmää ja sukunimet voivat olla samoja.

Lisätään turnauksen sisäinen satunnainen pelaajatunnus ja yhteydet otteluiden pelaajiin (`gameId`, joukkuepuoli, numero). Tämä ei edellytä pysyvää joukkuekokoonpanoa tai etunimien tallentamista. Numero ja normalisoitu sukunimi voivat ehdottaa yhdistämistä, mutta puuttuvat nimet, ristiriitaiset nimet tai samannimiset pelaajat vaativat vahvistuksen. Käyttäjä voi yhdistää tai erottaa rivit; alkuperäiset ottelukirjaukset säilyvät.

Pisteet = maalit + syötöt. Käytetään nykyisen `playerStats`-laskennan sääntöjä, jotka estävät saman syöttäjän kahdentamisen ja maalintekijän oman syöttöpisteen. Näytetään maalit, syötöt, pisteet ja haluttaessa jäähyminuutit. Tasapisteissä maalit toimivat toisena järjestyskriteerinä; täysin tasatuloksille annetaan sama sijoitus. Nimetön maalintekijä ei saa keksittyä pelaajaa: kooste kertoo erikseen kohdistamattomien maalien ja torjuntojen määrät. Kokoonpanoon kuulumisesta ei päätellä todellista peliaikaa tai pelattuja vaihtoja.

## Maalivahtien tilastot: tarvittava tietomallimuutos

Nykyinen `recordSave` tallentaa torjuntaan valitun maalivahdin numeron. `activeGoalies` sisältää vain kummankin joukkueen tämänhetkisen valinnan. Maalivahtien vaihtohistoriaa ei tallenneta eikä maaliin tallennu vastustajan maalivahtia. Siksi vanhoista otteluista ei voi yleensä laskea luotettavaa henkilökohtaista torjuntaprosenttia.

Uutta maalia kirjattaessa tallennetaan vastustajan sillä hetkellä valittu maalivahti tapahtuman yhteyteen. Valinta otetaan talteen tapahtuman aloitushetkellä yhdessä erän ja ajan kanssa; lomakkeen myöhempi käsittely ei saa vaihtaa kohdistusta. Torjunnat pysyvät yhden painalluksen tapahtumina. Maalivahdin vaihdolle tallennetaan aikaleimattu vaihtotapahtuma tai vastaava historia. Vaihto vaikuttaa tuleviin tapahtumiin; aiempiin tapahtumiin tallennettu maalivahti pysyy ennallaan. Jälkikäteen kirjattavan tai ajaltaan korjattavan maalin maalivahti tarkistetaan tapahtumahetken mukaan.

Tapahtumassa erotellaan nimetty maalivahti, tuntematon maalivahti ja tyhjä maali. **Ilman numeroa ei tarkoita tyhjää maalia.** Tyhjään maaliin mennyt maali kuuluu ottelun tulokseen, mutta sitä ei kohdisteta kenellekään maalivahdille. Voittomaalikilpailun yritykset erotellaan normaalista pelistä ja jätetään tämän koosteen varsinaisen pelin maalivahtiprosentin ulkopuolelle; ne voidaan näyttää omana tietonaan. Peliajan rangaistuslaukaus tarvitsee oman selkeän tapahtumaluokkansa, jotta sitä ei sekoiteta voittomaalikilpailuun.

Torjuntaprosentti lasketaan koko valitusta aineistosta:

**100 × torjunnat / (torjunnat + kyseiselle maalivahdille kohdistetut päästetyt maalit).**

Ottelukohtaisia prosentteja ei keskiarvoisteta. Nollanimittäjällä näytetään **—**, ei 0 % tai 100 %. Tuntemattomalle maalivahdille jäänyt tilanne tekee kyseisen jakson henkilökohtaisesta tilastosta puutteellisen. Tällöin näytetään varmat lukumäärät ja **Torjuntaprosentti puuttuu – tarkista maalivahtimerkinnät**, ei näennäisen tarkkaa prosenttia. Käyttäjä voi täydentää vanhan ottelun kohdistukset tai vahvistaa, että nimetty maalivahti pelasi koko ottelun. Nykyistä maalivahtivalintaa ei käytetä automaattisesti vanhojen maalien omistajana. Peliaikaan suhteutettuja tunnuslukuja ei lisätä ennen luotettavaa peliaikakirjausta.

## Useampi toimitsija, offline ja jakaminen

Automaattinen päiväkooste kattaa ensin tällä laitteella olevat ottelut. Toisen toimitsijan puhelimessa kirjattu ottelu ei ilmesty mukaan itsestään. Yhteistä koostetta varten tarvitaan erillinen **Tuo ottelu turnaukseen** -toiminto. Nykyinen varmuuskopion palautus korvaa paikalliset ottelut, joten sitä ei käytetä tähän yhdistämiseen. Tuonti tarkistaa ottelutunnukset ja ristiriidat ennen tallennusta; sama peli tai saman pelin korjattu versio ei saa kasvattaa pisteitä kahdesti. Eri tunnuksilla kirjatun saman ottelun tunnistaminen vaatii esikatselun ja tarvittaessa käyttäjän valinnan.

Laskenta, ryhmittely, korjaukset sekä kuva- ja tekstivienti toimivat kokonaan laitteessa ilman verkkoa. Uudet tiedostot liitetään palvelutyöntekijän offline-välimuistiin. Ryhmät ja pelaajien yhdistämisvalinnat sisällytetään validoituun varmuuskopioon. Puuttuvat uudet kentät säilyvät vanhoissa varmuuskopioissa tuntemattomina.

Käyttöliittymä ja kooste toimivat FI/EN/SV. Turnauskuvan kieli valitaan viennissä kuten ottelukuvalle. Jaettava katselulinkki sisältää vain valittujen otteluiden ja turnauksen koostetiedot, ei koko arkistoa tai muistiinpanoja. Vastaanottaja valitsee oman kielensä. Jakamishetken kooste pysyy muuttumattomana; korjauksesta tehdään uusi linkki. Nykyinen ottelulinkki tukee vain yhtä ottelua ja enintään 8 000 merkin URL-osoitetta, joten turnauslinkki tarvitsee oman versioidun tietomuotonsa ja kokorajat. Ylityksessä tarjotaan täydellinen tiedostovienti; tapahtumia tai pelaajia ei jätetä pois hiljaisesti.

## Toteutusjärjestys ja hyväksyntä

1. Päiväryhmät, mukaan valittavat ottelut, oman joukkueen tunnistus ja pelaajien yhdistäminen. Pistepörssi toimii myös vanhoista riittävistä kirjauksista.
2. Maalivahdin kohdistus maaleihin, vaihtohistoria ja puutteellisten vanhojen tietojen täydentäminen. Torjuntaprosentti näytetään vasta riittävillä tiedoilla.
3. Useamman toimitsijan ottelutuonti sekä yhteinen FI/EN/SV-kuva, teksti ja katselulinkki.

Varmennettavat tapaukset: koti/vieras-vaihto, sama numero eri pelaajilla, muuttunut numero, nimien jälkikorjaukset, maalivahdin vaihto kesken erän, kohdistamaton torjunta tai maali, tyhjä maali, voittomaalikilpailu, nollan laukauksen peli, vuorokauden raja Helsingissä, kesäaikasiirtymä, saman ottelun kaksoistuonti, ristiriitaiset korjaukset, varmuuskopion palautus ja täysi offline-käyttö. Nykyistä suoraa torjuntakirjausta tai tallennettuja otteluita ei saa rikkoa.

Suunnitelman pohjana on nykyinen toteutus: [model.js](../model.js), [app.js](../app.js), [reports.js](../reports.js) ja [shared-link.js](../shared-link.js).
