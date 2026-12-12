# Päivän kooste: toteutus ja jatkokehitys

**Toteutettu versioon 0.9.0.** Päivitetty 12.12.2026. Ensimmäinen versio sisältää tämän laitteen päivän otteluiden valinnan, pistepörssin, maalivahtitilastot, puuttuvien maalivahtitietojen täydentämisen ja FI/EN/SV-tekstiviennin. Alkuperäisen suunnitelman pidemmälle menevät osat on erotettu tämän dokumentin lopun jatkokehitykseen.

## Käyttö: Ottelut → Päivän kooste

Ottelut-näkymä ryhmittelee nykyisen ja arkistoidut ottelut ottelupäivän mukaan. Avaa päivän kooste, valitse mukaan tulevat pelit ja tarkista jokaisen **Tilastoitava joukkue**. EKS-kokoonpanon tai yksiselitteisen joukkueen nimen perusteella voidaan ehdottaa puolta; paitaväristä ei päätellä joukkuetta. Koti/vieras-puoli voi vaihtua pelien välillä. Ottelun voi jättää pois koosteesta muuttamatta alkuperäistä peliä.

Koosteessa näkyvät ottelut tuloksineen, oman joukkueen maalit, syötöt, pisteet, jäähyminuutit sekä maalivahtien torjunnat, päästetyt maalit ja torjuntaprosentti silloin, kun tiedot riittävät. Keskeneräinen ottelu voidaan ottaa mukaan, ja se merkitään keskeneräiseksi. Voitot, tasapelit ja tappiot lasketaan vain päättyneistä otteluista. Sama ottelutunnus lasketaan kerran; aktiivinen versio ohittaa samalla tunnuksella arkistoidun kopion.

## Ottelupäivä

Käyttäjän valitsema `matchDay` muodossa `YYYY-MM-DD` määrää ottelupäivän. Päivän voi korjata ottelun asetuksista. Vanhan ottelun `date`-aikaleimasta muodostetaan kalenteripäivä **Europe/Helsinki**-aikavyöhykkeessä. Katselijan laitteen aikavyöhyke ei siirrä peliä toiselle päivälle.

Puuttuva tai virheellinen päivä näytetään erikseen. Sitä ei korvata automaattisesti tällä päivällä. Päiväryhmittely ei itsessään tarkoita, että kaikki päivän ottelut kuuluvat samaan turnaukseen: käyttäjä valitsee mukaan tulevat pelit.

## Pelaajien tunnistus ja pistepörssi

Pelaajat yhdistetään otteluiden välillä yhdistelmällä **joukkue + pelinumero + normalisoitu sukunimi**. EKS Blue, Black, White ja Yellow pysyvät eri joukkueina myös silloin, kun niillä on sama paitaväri tai sama pelaajanumero. Koti/vieras-puolen vaihtuminen ei itsessään vaihda joukkueen tunnistetta.

Puuttuva tai saman ottelun sisällä ristiriitainen nimi pitää pelaajan ottelukohtaisena. Sama numero eri sukunimillä ja sama sukunimi eri numeroilla tuottavat erilliset rivit sekä ilmoituksen tarkistettavista tiedoista. Mahdollista pelaajan numeron vaihtumista ei arvata. Tiedot korjataan alkuperäisen ottelun kokoonpanoon; käsin yhdistämistä tai erottamista ei ole tässä versiossa.

Pisteet ovat maalit ja syötöt yhteensä. Sama syöttäjä saa yhdestä maalista yhden pisteen eikä maalintekijä saa itselleen syöttöpistettä. Pisteet ja sitten maalit määräävät järjestyksen; samalla piste- ja maalimäärällä sijoitus on sama. Nimeämättömät maalintekijät sekä kohdistamattomat torjunnat ja päästetyt maalit ilmoitetaan erikseen. Kokoonpano- tai tapahtumamerkinnästä laskettu ottelumäärä ei todista pelaajan peliaikaa tai pelattuja vaihtoja.

## Maalivahdin tiedot tallentuvat tapahtumaan

Torjunta tallentaa valitun maalivahdin numeron kuten aiemminkin. Uusi maali tallentaa vastustajan maalivahdin kirjaamisen alussa otettuun tapahtumatietoon. Myöhempi maalivahdin vaihto vaikuttaa tuleviin tapahtumiin; aiempia kohdistuksia ei muuteta. Erillistä maalivahtien vaihtoaikajanaa ei vielä tallenneta, joten tapahtuma-ajan korjaus ei arvaa uutta maalivahtia.

Maalin `concededGoalie` erottaa kolme tilannetta:

| Arvo | Merkitys |
| --- | --- |
| `{ status: 'known', number: '29' }` | Päästetty maali kohdistuu numeroidulle maalivahdille. Numero 0 on myös kelvollinen. |
| `{ status: 'unknown' }` tai puuttuva tieto | Maalivahtia ei tiedetä. Nykyisestä maalivahtivalinnasta ei päätellä vanhaa kohdistusta. |
| `{ status: 'empty-net' }` | Tyhjä maali. Maali kuuluu tulokseen, mutta ei kenenkään maalivahdin päästettyihin maaleihin. |

Voittolaukauskilpailun maalin tai torjunnan voi merkitä `phase: 'shootout'` -tiedolla. Se jää päivän pelaaja-, laukaus- ja maalivahtitilastojen ulkopuolelle. Tavallisen peliajan rangaistuslaukaus kuuluu tavallisen pelin tilastoihin. Ottelun tulostaulun ja aiempien yhden ottelun tilastojen laskentasääntöjä ei muuteta tässä julkaisussa.

## Torjuntaprosentti ja vanhojen otteluiden täydentäminen

**Torjuntaprosentti = 100 × torjunnat / (torjunnat + maalivahdille kohdistetut päästetyt maalit).**

Päivän prosentti lasketaan yhteenlasketuista määristä. Ottelukohtaisia prosentteja ei keskiarvoisteta. Nollan laukauksen kohdalla näytetään **—**. Tuntemattomalle maalivahdille jäänyt torjunta tai päästetty maali tekee kyseisen ottelun mukana olevien maalivahtien prosentista puutteellisen. Tällöin näytetään varmat lukumäärät, **—** ja ohje maalivahtitietojen täydentämiseen. Myös ristiriitainen pelaajatunnistus estää yhdistetyn prosenttiluvun näyttämisen.

Avaa päiväkoosteesta ottelun **Maalivahtitiedot**. Voit korjata kohdistuksen tapahtuma kerrallaan. Jos yksi numeroitu maalivahti pelasi koko ottelun, anna numero ja käytä **Kohdista koko ottelu** -toimintoa. Tämä nimenomainen käyttäjän korjaus kohdistaa kyseisen joukkueen tavallisen pelin torjunnat ja vastustajan tavallisen pelin maalit valitulle maalivahdille, myös silloin kun tapahtumaan oli aiemmin merkitty toinen numero. Tyhjän maalin maalit, voittolaukauskilpailun tapahtumat ja toisen joukkueen maalivahtitiedot säilyvät ennallaan. Tavallinen **Maalivahdit**-valinta koskee edelleen tulevia tapahtumia.

Uudet kentät säilyvät JSON-varmuuskopiossa ja otteluarkistossa. Virheelliset kohdistustiedot hylätään varmuuskopion tuonnissa kokonaisuutena, eikä osaa otteluista tai tapahtumista pudoteta pois.

## Offline, kieliversiot ja tekstivienti

Päiväkooste käyttää **vain tällä laitteella olevia otteluita**. Laskenta, otteluvalinta, korjaukset ja tekstivienti toimivat ilman yhteyttä. Uudet moduulit sisältyvät sovelluksen offline-asennukseen.

Valitse **Tallenna tekstikooste** ja kieli **Suomi, English tai Svenska**. Kieli kysytään viennissä erikseen; se ei muuta sovelluksen käyttökieltä. Koosteen voi kopioida tai tallentaa tekstitiedostona. Viestin lähettäminen toiselle käyttäjälle tarvitsee yhteyden.

Nykyinen yksittäisen ottelun PNG-kuva ja katselulinkki ovat edelleen käytössä. Tässä julkaisussa päivän koosteesta ei tehdä turnauskuvaa tai yleisölle jaettavaa katselulinkkiä. Toisen puhelimen otteluita ei yhdistetä automaattisesti. Nykyinen varmuuskopion palautus **korvaa** paikalliset ottelut, joten se ei ole eri toimitsijoiden pelien yhdistämistoiminto.

## Jatkokehitys — ei mukana versiossa 0.9.0

- Eri puhelinten yksittäisten otteluiden tuonti esikatselulla sekä kaksoiskappaleiden ja ristiriitaisten korjausten käsittely.
- Pelaajien käsin vahvistettava yhdistäminen ja erottaminen, esimerkiksi numeron vaihtuessa tai usean EKS-ryhmän yhteistä pörssiä varten.
- Turnauskuva ja monikielinen turnauksen katselulinkki omalla versioidulla tietomuodolla ja kokorajoilla.
- Maalivahtien vaihtoaikajana ja luotettava peliaikakirjaus ennen peliaikaan suhteutettuja tunnuslukuja.
- Usean päivän nimetyt turnaukset ja valintojen tallennus erilliseksi turnaukseksi.

Toteutuksen lähteet: [tournament.js](../tournament.js), [tournament-view.js](../tournament-view.js), [model.js](../model.js) ja [app.js](../app.js). Laskennan ja tietomallin tarkistukset ovat tiedostoissa [tournament.test.mjs](../tests/tournament.test.mjs) ja [goalie-attribution.test.mjs](../tests/goalie-attribution.test.mjs).
