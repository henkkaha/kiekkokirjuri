# Kiekkokirjuri

Offline-ottelukirjuri Kiekko-Espoon väreissä. Julkaistu GitHub Pagesiin:

**https://henkkaha.github.io/kiekkokirjuri/**

Versio **0.9.1**. Ei palvelinta, käyttäjätunnuksia, analytiikkaa tai ulkoisia ajonaikaisia riippuvuuksia. Ottelut pysyvät käyttäjän laitteen selaintallennuksessa.

### Päivitys 0.9.1: painikkeiden toimintavarmuus ja näytön hereilläpito

Maali-ikkunan avauspainike käyttää tavallista selaimen painiketapahtumaa myös iPhonella. Avauspainikkeesta on poistettu läpinäkyvä haptisen palautteen label/kytkin-kerros, jonka kautta alkuperäinen napautus pysäytettiin ja välitettiin uudelleen. Ikkunan avaaminen ei enää riipu piilotetun kytkimen tapahtumista. Torjuntojen ja maalin tallennuksen palaute säilyy ennallaan.

Kesken jäänyt kosketus ei enää lukitse seuraavia haptisia painalluksia. Uusi ensisijainen kosketus aloittaa uuden saman osoitintyypin tapahtumasarjan. Sovelluksen siirtyminen taustalle tai ikkunan fokuksen menetys tyhjentää keskeneräiset kosketukset ja viivästetyt palautekutsut. Usean sormen eleiden ja vetoliikkeiden suojaus säilyy. Regressiotesti toistaa aiemman jumitilan, jossa kellokentän kosketuksen päättävä tapahtuma jäi saapumatta.

Aloitetun, keskeneräisen ottelun aikana sovellus pyytää selainta pitämään näytön hereillä myös pelikatkoilla, kellon korjauksen aikana ja erätauolla. Pyyntö vapautetaan, kun ottelu päätetään, aloitetaan kokonaan uusi ottelu tai sivu siirtyy taustalle. Se palautuu näkyvään keskeneräiseen otteluun palatessa. Vapautunut lukitus ja viivästyneet pyynnöt käsitellään erikseen, jotta vanha lukitus ei estä uutta eikä keskeneräinen pyyntö jätä lukitusta päälle ottelun päättymisen jälkeen.

Näytön hereilläpito edellyttää selaimen Screen Wake Lock -tukea. iPhonen ja iPadin kotinäyttösovelluksissa tuki on iOS/iPadOS 18.4:stä alkaen ([WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)). Käyttöjärjestelmä voi silti estää tai vapauttaa pyynnön esimerkiksi virransäästön vuoksi ([W3C](https://www.w3.org/TR/screen-wake-lock/)). Toiminnon puuttuminen tai pyynnön epäonnistuminen ei estä kirjauksia.

Korjaus ei muuta otteluiden tallennusmuotoa tai tallennettuja otteluita. Koko offline-paketti päivittyy yhtenäisenä versiona. Fyysisen iPhonen Safari- ja kotinäyttö-PWA-testi jää käyttäjän laitteella varmistettavaksi.

### Päivitys 0.9.0: päivän pistepörssi ja maalivahtitilastot

**Ottelut → Päivän kooste** kokoaa saman päivän nykyisen ja arkistoidut ottelut. Valitse mukaan tulevat pelit ja tarkista jokaisen **Tilastoitava joukkue**; koti/vieras-puoli voi vaihtua otteluiden välillä. Kooste näyttää ottelut, maalit, syötöt, pisteet, jäähyminuutit ja maalivahtien luvut. Keskeneräiset pelit näkyvät sellaisina; voitot, tasapelit ja tappiot lasketaan vain päättyneistä peleistä. Sama ottelutunnus lasketaan kerran. Ottelupäivän voi korjata asetuksista; vanhojen aikaleimojen päivä tulkitaan Helsingin aikavyöhykkeessä.

Pelaajat yhdistetään saman joukkueen, pelinumeron ja sukunimen perusteella. Blue-, Black-, White- ja Yellow-ryhmät pysyvät erillään. Puuttuva nimi, ristiriitaiset nimet tai muuttunut numero eivät johda arvattuun yhdistämiseen: rivit jäävät erillisiksi ja puutteet näytetään. Korjaa tiedot alkuperäisen ottelun kokoonpanoon. Pelaajien käsin yhdistämistä ei ole tässä versiossa.

Uusi maali tallentaa vastustajan maalivahdin tapahtumahetken valinnasta. Myöhempi maalivahdin vaihto vaikuttaa tuleviin kirjauksiin. Päivän torjuntaprosentti lasketaan yhteenlasketuista torjunnoista ja maalivahdille kohdistetuista päästetyistä maaleista; ottelukohtaisia prosentteja ei keskiarvoisteta. Puuttuva kohdistus tai nolla kohdattua laukausta näyttää **—**. Vanhoihin maaleihin ei arvata maalivahtia nykyisestä valinnasta.

Ottelun **Maalivahtitiedot** avautuvat päiväkoosteesta. Kohdistukset voi täydentää tapahtuma kerrallaan tai valita **Kohdista koko ottelu**, jos yksi numeroitu maalivahti pelasi koko pelin. Koko ottelun toiminto korvaa myös aiemmat maalivahtikohdistukset kyseiselle joukkueelle. **Tyhjä maali** ja tuntematon maalivahti ovat eri asioita; tyhjän maalin maalia ei lasketa maalivahdille. Voittolaukauskilpailuksi merkityt tapahtumat jäävät päivän pelaaja-, laukaus- ja maalivahtitilastojen ulkopuolelle. Ottelun tulostaulun nykyinen laskentatapa säilyy.

**Tallenna tekstikooste** kysyy kieleksi suomen, englannin tai ruotsin. Koosteen voi kopioida tai tallentaa tekstitiedostona. Päiväkooste, korjaukset ja tekstivienti toimivat kokonaan offline-tilassa tämän laitteen otteluista. Yksittäisen ottelun nykyinen PNG-kuva ja katselulinkki säilyvät käytössä. Turnauskuva, turnauksen katselulinkki, eri puhelinten otteluiden yhdistäminen ja maalivahtien aikajana ovat jatkokehitystä. [Toteutuksen rajaus ja jatkosuunnitelma](docs/turnauskooste-suunnitelma.md).

Varmennus: **206 automaattista testiä läpäisty** sekä selaimessa kokeillut mobiili- ja offline-käyttöpolut. [Tarkempi testausraportti](docs/testaus-0.9.0.md).

### Päivitys 0.8.7: iPhonen painalluksen tuntopalaute

Maali- ja Torjunta-painikkeet sekä maalin ja torjunnan tallennuspainike käyttävät tuetussa kosketusselaimessa iPhonen natiivin kytkimen kevyttä napsahdusta. Käyttäjä napauttaa painikkeen läpinäkyvää label-aluetta, josta selain välittää aidon napautuksen piilotettuun kytkimeen. Kytkin ei ole sormen alla, joten se ei kaappaa vieritystä. Ohjelmallista label- tai kytkinklikkausta ei käytetä värinän aikaansaamiseen.

Kytkimen napsahdus ilmaisee painalluksen. Tallennuksen onnistuminen vahvistetaan edelleen erikseen näkyvällä ilmoituksella ja päivittyvillä tilastoilla vasta paikallisen kirjoituksen onnistuttua. Androidin Vibration API -palaute säilyy entisellään. Fyysistä tuntopalautetta ei voida taata jokaiselle laitteelle, selaimelle tai asetusyhdistelmälle.

Alkuperäinen button-elementti säilyy näppäimistön ja saavutettavuustoimintojen käytössä. Koristeellinen label ja nimetön kytkin eivät lisää ruudunlukijan kohteita tai lomaketietoja. Yksi hyväksytty napautus välitetään alkuperäiseen painikkeeseen kerran. Vieritysliike, peruttu kosketus tai usean sormen ele ei kirjaa tapahtumaa. Painikkeiden koko ja sijainti säilyvät. Ohje on suomeksi, englanniksi ja ruotsiksi, ja uusi moduuli sisältyy pakolliseen offline-välimuistiin.

WebKit lisäsi kytkimien iPhone-tuntopalautteen iOS 18:aan. Vuoden 2026 muutos esti ohjelmallisesti klikattujen label-elementtien käyttämisen tuntopalautteeseen; toteutus perustuu tämän sijasta käyttäjän aitoon napautukseen. Ratkaisua ei kutsuta yleiseksi iOS-värinärajapinnaksi.

Lähteet: [WebKit: Safari 18:n kytkimien tuntopalaute](https://webkit.org/blog/15865/webkit-features-in-safari-18-0/), [WebKit: luotettujen tapahtumien korjaus](https://github.com/WebKit/WebKit/commit/fc1ef83eae10068fe468587d959e868041ddfe03), [ios-hapticsin label-toteutus](https://github.com/tijnjh/ios-haptics), [WebKit: kytkimen vieritysvirhe](https://bugs.webkit.org/show_bug.cgi?id=321591).

Varmennus: **145/145 automaattista testiä** läpäistiin. Selainmittauksessa oikea label-napautus välittyi selaimen luotettuna switch-tapahtumana ja tuotti täsmälleen yhden torjunnan; sama ketju toimi maalin avaamisessa ja tallennuksessa. Toistuvat kirjaukset säilyttivät painikkeiden mitat, paikat ja kytkinten tunnukset. Näppäimistökäyttö, painikkeen sisäinen vetoliike, tallennusvirhe, puuttuvan kytkintapahtuman varatoiminto sekä Androidin ja värinättömän selaimen polut tarkistettiin. Testipalvelin pysäytettiin: sovellus latautui uudelleen ja uusi torjunta tallentui samaa polkua. iPhonen ominaisuudet mallinnettiin testisivun rajapinnoilla Chromessa; fyysisen iPhonen napsahdusta, Safari-kosketusvieritystä tai kotinäyttö-PWA:n tuntumaa ei voitu testata tässä ympäristössä.

### Päivitys 0.8.6: näkyvä kopiointivahvistus ja kuvan tallennus

**Kopioi linkki** näyttää onnistuneen leikepöytäkirjoituksen jälkeen valintamerkin, tekstin **Kopioitu** ja samassa jakamisikkunassa ilmoituksen **Linkki kopioitu leikepöydälle.** Ilmoitus ei jää modaalin taakse. Jos selain estää kopioinnin, näkyviin tulee valittava linkkikenttä ja ohje käsin kopioimiseen. Myös jaettu koostesivu näyttää kopioinnin vahvistuksen.

**Tallenna kuva** korvaa Lataa PNG -painikkeen. Valmis PNG avaa tiedostojen jakamista tukevan puhelimen oman tallennus- ja jakovalikon suoraan painalluksesta. Valikko välittää vain kuvan, jotta sen tallentaminen on mahdollisimman suoraviivaista. **Jaa kuva ja linkki** säilyy erillisenä toimintona. Peruuttaminen jättää jakamisikkunan ennalleen.

Kuvaa napauttamalla saa koko ruudun esikatselun, jossa on oikea kuvaelementti, sulkemispainike ja tallennusohje. Kuvan voi painaa pitkään puhelimen tarjoamia tallennusvaihtoehtoja varten, avata tuetun laitteen jakovalikon tai valita **Lataa kuvatiedosto**. Esikatselu avautuu myös, jos tiedostojen jako ei ole käytettävissä tai epäonnistuu. Sovellus ei aloita varalatausta itsestään eikä väitä kuvaa tallennetuksi Kuvat-sovellukseen: lopullinen kohde valitaan laitteen valikossa. Jaetulla koostesivulla **Avaa ottelukuva** luo kuvan valitulla kielellä ja avaa saman esikatselun.

Uudet tekstit toimivat suomeksi, englanniksi ja ruotsiksi. Esikatselun tiedostot kuuluvat pakolliseen offline-välimuistiin, ja kuvan kieli säilyy viennissä valittuna. Ottelutietojen tallennusmuoto ja kokoonpanot eivät muutu.

Varmennus: **132/132 automaattista testiä** läpäistiin. Testit kattavat onnistuneen, estyneen ja vanhentuneen kopioinnin, valmiin kuvatiedoston jakamisen suoraan painalluksesta, peruutuksen ja virhetilanteet, esikatselun resurssien vapautuksen sekä uusien tiedostojen pakollisen offline-välimuistituksen. Selaimessa tarkistettiin 320 ja 440 pikselin näkymät, kopiointivahvistus ja estyneen kopioinnin vaihtoehto sekä tuetun jakamisen, peruutuksen ja virheen käsittely testirajapinnalla. Jaetun koostesivun englannin- ja ruotsinkieliset kuvat avautuivat oikeilla kielillä ja tiedostonimillä. Testipalvelin pysäytettiin: sekä kirjuri että katselusivu avautuivat uudelleen, uuden kuvan luominen ja esikatselu toimivat, ja PNG-tiedoston lataus onnistui. Fyysisen iPhonen tai Androidin käyttöjärjestelmän jakovalikkoa ei voitu testata tässä ympäristössä.

Tekniset lähteet: [MDN: Navigator.share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), [WebKit: käyttäjän aktivointi](https://webkit.org/blog/13862/the-user-activation-api/).

### Päivitys 0.8.5: tallennuksen tuntopalaute

Onnistuneesti tallennettu torjunta antaa yhden lyhyen värähdyksen ja maali kaksi lyhyttä värähdystä sitä tukevalla laitteella ja selaimella, esimerkiksi Androidin Chromessa. Palaute annetaan vasta tallennuksen jälkeen; maalin tietolomakkeen avaaminen tai peruuttaminen ei värisytä. Myös maali- tai torjuntakirjauksen korjaus vahvistetaan tallennuksen yhteydessä. Värinän puuttuminen tai virhe ei keskeytä kirjaamista.

Torjuntapainike tai maalin jälkeen tulostaulu saa lisäksi lyhyen sisäreunan korostuksen. Painikkeiden sijainti ja koko pysyvät samoina. Laitteen liikkeen vähentämisen asetus poistaa korostusanimaation. Tallennusilmoitus ja Kumoa säilyvät käytettävissä kaikilla laitteilla. Ominaisuus sisältyy offline-välimuistiin.

Versiossa 0.8.5 käytettiin selaimen tavallista Vibration APIa, jota iPhonen Safari ja siitä kotivalikkoon asennettu PWA eivät tue. Siksi iPhonella oli tässä versiossa vain näkyvä tallennuksen vahvistus. Version 0.8.7 erillinen painalluspalaute täydentää tätä. Laitteen asetukset voivat estää värinän myös sitä tukevassa selaimessa. Lähteet: [MDN: Navigator.vibrate](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate), [WebKit: värinärajapinnan tukipyyntö](https://bugs.webkit.org/show_bug.cgi?id=288846).

Varmennus: **105/105 automaattista testiä** läpäistiin. Testit kattavat palautteen ajoituksen onnistuneen tallennuksen jälkeen, epäonnistuneen tallennuksen ja välilehtiristiriidan, värinärajapinnan puuttumisen ja virheet, liikkeen vähentämisen asetuksen sekä moduulin pakollisen offline-välimuistituksen. Selaimessa tarkistettiin torjunta ja maali, näkyvä palaute ilman värinätukea ja rajapinnan virheessä sekä muuttumaton painikkeiden sijainti 320 ja 440 pikselin näkymissä. Testipalvelimen pysäyttämisen jälkeen sovellus latautui uudelleen ja torjunnan tallennus palautteineen toimi. Värinäkutsut tarkistettiin testiversion mittauksella; fyysisen puhelimen värinää ei voitu testata tässä ympäristössä.

### Päivitys 0.8.4: EVU Hopeakiekon kokoonpanot 12.12.2026

Uuden ottelun esivalinnat on päivitetty käyttäjän 11.12. toimittamaan turnauslistaan: Blue 8, Black 8, White 9 ja Yellow 8 pelaajaa. Julkinen tiedosto ja sovellukseen sisältyvä offline-kopio sisältävät vain sukunimet, pelinumerot ja annetut maalivahtimerkinnät. Valmentajia, huoltajia tai aikatauluja ei lisätty.

Bluen maalivahti on #29 Mikkola. Blackin #16 Kouhia ja #61 Koponen näkyvät molemmat maalivahteina; aloitusmaalivahtia ei valita automaattisesti. Whiten ja Yellow’n listoissa ei ollut MV-merkintöjä, joten niille ei oleteta maalivahtia. Blackin valinta asettaa paitaväriksi mustan. Koti/vieras-puolen, vastustajan ja peliajan voi valita joka ottelulle erikseen. Aiemmat ottelut ja niiden kokoonpanot säilyvät.

Varmennus: **95/95 automaattista testiä** läpäistiin. Selaimessa tarkistettiin kaikkien neljän esivalinnan pelaajat, määrät, värit ja maalivahtikentät sekä 320 ja 440 pikselin näkymät. Blackin koti/vieras-vaihto säilytti valitun maalivahdin, ja torjunnat #16 Kouhialle ja vaihdon jälkeen #61 Koposelle kirjautuivat oikein. Testipalvelin pysäytettiin: sovellus latautui uudelleen ja uusi White-ottelu syntyi kaikilla yhdeksällä pelaajalla ilman oletettua maalivahtia.

### Päivitys 0.8.3: yksi kuva ja monikielinen ottelulinkki

**Tilastot → Jaa ottelu** tekee valitulla kielellä yhden ottelukuvan ja mukaan katselulinkin. Myös arkistoidun ottelun voi jakaa. Linkin avaaja valitsee sivun yläreunasta **Suomi · English · Svenska**, näkee tuloksen, maalintekijät, syöttäjät ja tilastot sekä voi ladata oman kuvan tai tekstikoosteen. Katselusivu ei muuta vastaanottajan kirjaussovelluksen ottelua tai kieliasetusta. Kuvan ja tekstikoosteen kieli kysytään joka viennillä erikseen.

Kuva ja linkki käyttävät samaa jakamishetkellä talteen otettua ottelua. Linkki ei päivity myöhemmistä kirjauksista: korjauksen jälkeen jaetaan uusi linkki. Linkki sisältää vain kyseisen ottelun koostetiedot, ei muita arkistoituja otteluita, palauteluonnoksia tai ottelun yleisiä muistiinpanoja. Se on avattavissa ja edelleen jaettavissa kaikille, joilla linkki on.

Kuvan, tekstin ja linkin valmistelu toimii offline-tilassa. Viestin lähettäminen ja vastaanottajan ensimmäinen käynti tarvitsevat yhteyden. Puhelimen jakovalikko välittää kuvan ja linkin yhdessä, jos kohdesovellus tukee yhdistelmää; tarvittaessa linkki liitetään viestiin erillisellä **Kopioi linkki** -painikkeella. Aiemmin asennettu sovellus päivitetään normaalisti asetusten päivitystoiminnolla versioon 0.8.3.

Varmennus: kaikki **91 automaattista testiä** ja JavaScriptin syntaksitarkistukset läpäistiin. Selaimessa tarkistettiin nykyisen ja arkistoidun ottelun jakaminen, kaikki kolme katselukieltä, englanninkielinen kuva ja ruotsinkielinen tekstikooste sekä sovelluksen käyttökielen säilyminen. Katselusivun TXT- ja PNG-lataukset toimivat. Virheellinen linkki näyttää käännetyn ilmoituksen. Ulkoasu tarkistettiin 320 ja 440 pikselin leveyksillä simuloiduin iPhonen turva-aluein sekä työpöytäkoossa. Testipalvelin pysäytettiin: sovellus ja katselusivu latautuivat uudelleen, uuden jakolinkin ja kuvan luominen onnistui sekä katselukielen vaihto ja PNG-lataus toimivat ilman palvelinta. Fyysistä iPhonea, Android-laitetta tai WhatsApp-lähetystä ei testattu tässä ympäristössä.

### Päivitys 0.8.2: yhden ruudun kirjausnäkymä

Ottelunäkymä käyttää ruudun korkeuden. Sivua tai kirjausnappeja ei vieritetä: vain Tapahtumat-listan sisältö liikkuu. Tulos, kello, torjunnat, maali, jäähy ja alavalikko pysyvät näkyvissä. Pelaajat-, Tilastot- ja Ottelut-näkymät sekä lomakkeet vierivät edelleen normaalisti.

Torjuntapainikkeet ovat nyt 60 pikselin korkuiset (matalassa vaaka-asennossa 50 pikseliä). Niissä näkyy Torjunta sekä koti/vieras ja joukkueen nimi paitavärin päällä. Torjuntamäärät ovat tulostaulussa. Maalivahtien tiedot ja vaihtaminen löytyvät yläosan **Maalivahdit**-painikkeesta; valinnat ovat edelleen myös Pelaajat-välilehdellä ja Ottelun asetuksissa. Maalivahdin puuttuminen ei estä suoraa torjuntaa.

Tulostaulua, ylätunnistetta ja alavalikkoa on tiivistetty. Uusi ottelu, Maalivahdit ja ottelun asetukset ovat samalla työkalurivillä. Tapahtumalistan Kaikki-valinnasta näkee myös seitsemää viimeisintä vanhemmat tapahtumat. Ilmoitukset eivät muuta kirjausnappien paikkoja.

Matalassa vaaka-asennossa tulos, kello ja kirjauspainikkeet ovat vasemmalla, työkalut ja tapahtumalista oikealla. Myös 568 × 320 pikselin ruudulla kaikki kirjaustoiminnot mahtuvat näkyviin ja painikkeet ovat vähintään 44 pikselin korkuisia.

Varmennus: 79 automaattista testiä läpäistiin. Selaimessa tarkistettiin 320 × 568, 390 × 844, 440 × 956, 568 × 320, 667 × 375 ja 956 × 440 pikselin näkymät, FI/EN/SV sekä iPhonen simuloidut turva-alueet. Nappien päältä vierittäminen ei liikuttanut sivua tai painikkeita; tapahtumalista vieri itsenäisesti. Torjunta, kumoaminen sekä kellon käynnistys ja pysäytys säilyttivät painikkeiden paikat. Maalivahdin vaihtaminen ei lisännyt tapahtumaa. Pelaajat- ja Tilastot-näkymien normaali vieritys sekä pitkän asetuslomakkeen vieritys säilyivät. Testipalvelin pysäytettiin, sovellus avattiin uudelleen ja torjunta sekä kumoaminen toimivat ilman palvelinta. Fyysistä iPhonea ei testattu.

### Päivitys 0.8.1: kompaktit ja paikallaan pysyvät kirjauspainikkeet

Torjuntapainikkeiden korkeus on 112 pikseliä aiemman vähintään 145 pikselin sijaan. Maalivahdin valinnalla on oma 44 pikselin painike. Joukkueen nimi, maalivahti ja lukumäärä käyttävät omia varattuja rivejään; pitkät nimet lyhenevät näkyvissä, mutta koko nimi säilyy saavutettavassa nimessä tai kuvauksessa sekä otsikkotekstissä.

Ottelun kirjauspainikkeet säilyvät samoina sivuelementteinä, kun tapahtumia, tulosta tai kelloa päivitetään. Napit eivät hypi painallusanimaatiossa, ja kellon tilatekstin vaihtuminen ei muuta rivijakoa. Tapahtumat vierivät oman vakiokorkuisen alueensa sisällä. Ensimmäinen kirjaus, kahdeksannen tapahtuman Näytä kaikki -valinta ja kumoaminen eivät muuta kirjausnäkymän korkeutta. Sivun ja tapahtumalistan vierityskohta säilytetään tavallisissa päivityksissä.

Tulostaulun koristekuvioiden leikkaus ei enää muodosta sisäistä vieritysaluetta, joten kellopainikkeen kohdistaminen ei vieritä tulostaulua kehyksensä sisällä.

Varmennus: 79 automaattista testiä läpäistiin. Selaimessa tarkistettiin 320, 390 ja 440 pikselin näkymät, FI/EN/SV, iPhonen simuloidut turva-alueet, toistuvat torjunnat, 9→10-määrämuutos, ensimmäinen tapahtuma, kumoaminen, kellon käynnistys ja pysäytys, pitkät joukkueiden nimet, maalivahtivalinta sekä maalin tallennus ja paluu jäähyvalinnasta. Fyysistä iPhonea ei testattu.

### Päivitys 0.8.0: torjunta yhdellä painalluksella ja joukkuevärit

Ottelunäkymässä on kummallekin joukkueelle oma suuri, valitun paitavärin mukainen **Torjunta**-painike. Yksi painallus tallentaa heti yhden torjunnan sekä vastustajalle laukauksen maalia kohti. Tapahtuma-aika tulee samasta painalluksesta. Maalivahdin puuttuminen ei avaa lisälomaketta: tapahtuma kirjataan silloin ilman pelaajanumeroa joukkueen tilastoihin. **Kumoa** poistaa viimeksi lisätyn merkinnän.

Molempien joukkueiden paitaväri ja valinnainen maalivahdin numero asetetaan **Uusi ottelu**-lomakkeessa tai **Ottelun asetuksissa**. Värivaihtoehtoja on yhdeksän. Joukkueen nimi ja koti/vieras-teksti säilyvät värin rinnalla. Samat värit näkyvät tulostaulussa, tapahtumien joukkuevalinnoissa ja Pelaajat/Tilastot-välilehtien valinnoissa. Blue-, White- ja Yellow-esivalinnat ehdottavat vastaavaa väriä; käyttäjä voi vaihtaa sen.

Maalivahdin voi myös valita tai vaihtaa torjuntapainikkeen alla olevasta erillisestä painikkeesta tai Pelaajat-näkymästä. Vaihto ei lisää tapahtumaa eikä muuta aiempien torjuntojen pelaajatietoja. Maali ja jäähy kirjataan edelleen tapahtumapainikkeesta, värillisestä joukkuevalinnasta ja tietolomakkeesta. Värit ja maalivahtivalinnat säilyvät offline-käytössä, varmuuskopiossa sekä otteluarkistossa.

Varmennus: kaikki 79 automaattista testiä läpäistiin. Selaimessa testattiin ensimmäinen suora torjunta ilman maalivahtia, torjunta valitulle maalivahdille, molempien joukkueiden laukaus- ja torjuntamäärät, kumoaminen ja maalivahdin vaihto ilman ylimääräistä tapahtumaa. Ennen peliä asetettu numero 0 ja esivalinnan sukunimi toimivat. Koti/vieras-puolen vaihto siirsi numerot ja värit oikean joukkueen mukana; ryhmän vaihto poisti aiemman ryhmän maalivahtinumeron. Värit tarkistettiin maalin joukkuevalinnassa. FI/EN/SV sekä 320 px:n näkymä ja iPhonen simuloidut turva-alueet tarkistettiin. Palvelin pysäytettiin, sovellus avattiin uudelleen, värit ja maalivahdit säilyivät, ja torjunta sekä kumoaminen toimivat. Fyysistä iPhonea ei testattu.

Puhekirjaus on tässä vaiheessa [tutkittu ja suunniteltu](docs/puhekirjaus-suunnitelma.md), ei käytössä oleva toiminto.

### Päivitys 0.7.3: GrIFK–EKS-kokoonpanot 28.11.2026

Blue-, White- ja Yellow-esivalinnoissa on kussakin kuusi kenttäpelaajaa sekä nimetty maalivahti: Kopiloff, Koponen ja Hannonen. Maalivahtien numeroita ei annettu, joten ne säilyvät puuttuvina. Maalivahti näkyy esivalinnan esikatselussa ja valitun joukkueen Pelaajat-näkymässä erillään torjunnoille valitusta maalivahdista. Torjuntoihin valitaan numero tai jatketaan ilman numeroa kuten aiemminkin.

Sekä julkinen kokoonpanotiedosto että sovellukseen sisältyvä offline-kopio on päivitetty. Valinta tehdään kohdasta **Uusi ottelu → EKS:n kokoonpano**. Valittu kokoonpano tallentuu kyseiseen otteluun; päivitys ei muuta aiemmin luotuja otteluita.

Varmennus: 72 automaattista testiä läpäistiin. Selaimessa tarkistettiin kaikkien kolmen ryhmän esikatselut, Yellow vierasjoukkueena ja White kotijoukkueena sekä maalivahtitiedon säilyminen uudelleenavauksessa. Uusi ottelu luotiin myös testipalvelimen ollessa pysäytettynä. Maalivahtitiedon näkymä tarkistettiin 320 px:n leveydellä.

### Päivitys 0.7.2: torjunnat kahdella painalluksella

Torjunta kirjataan valitsemalla **Torjunta → torjunut joukkue**. Maalivahti valitaan vain ensimmäisellä kerralla erikseen kummallekin joukkueelle. Valinta näkyy joukkueen painikkeessa ja säilyy ottelun ajan myös offline-käytössä. Sen voi vaihtaa erillisestä **Vaihda maalivahti** -painikkeesta tai **Pelaajat**-näkymästä. Uusi ottelu aloittaa valinnat tyhjistä. Vanhoja tapahtumia voi edelleen korjata yksittäin.

Varmennus: kaikki 67 automaattista testiä läpäistiin. Selaimessa testattiin ensimmäinen valinta numerolle 0, seuraava torjunta ilman lisälomaketta, kumoaminen, maalivahdin vaihto ilman ylimääräistä tapahtumaa, vanhan kirjauksen korjaaminen, tuntematon maalivahti ja uuden ottelun nollaus. Alkuperäinen aikaleima säilyi, vaikka kello jatkoi käyntiä ensimmäisen maalivahtivalinnan aikana. Keskeneräinen pelaajarivi säilyi maalivahtia vaihdettaessa. Arkistosta avattu ottelu palautti molemmat valinnat. Suomen-, englannin- ja ruotsinkielinen käyttöliittymä tarkistettiin, mukaan lukien 320 px:n näkymä ja iPhonen simuloidut turva-alueet. Testipalvelin pysäytettiin, sovellus ladattiin uudelleen ja torjunta kirjattiin sekä kumottiin onnistuneesti ilman palvelinta. Fyysistä iPhonea ei testattu.

### Korjaus 0.7.1: iPhonen yläreuna

Yläpalkki varaa tilan iPhonen tilapalkille ja Dynamic Islandille ja pysyy näkyvissä sivua vieritettäessä. Myös pitkien valikoiden ja lomakkeiden yläreuna sekä vaaka-asennon sivureunat huomioivat laitteen turva-alueet. Päivitys säilyttää ottelut, kokoonpanot, kielivalinnan ja palauteluonnokset.

Varmennus: kaikki 57 automaattista testiä läpäistiin. Chrome-selaimessa tarkistettiin käyttöliittymä simuloiduilla iPhonen turva-alueilla: 440 × 956 px (ylä 62 px, ala 34 px), 320 × 568 px (ylä 20 px) ja vaaka-asento 956 × 440 px (vasen 62 px, oikea ja ala 21 px). Lisäksi tarkistettiin 390 × 844 px ilman turva-alueita. Yläpalkin kaikki kolme painiketta säilyivät näkyvissä myös sivun lopussa. Pitkän ohjeen sulkemispainike pysyi näkyvissä ja alapainike turva-alueen yläpuolella sekä vierityksen keskellä että lopussa. Vaaka-asennossa tarkistettiin uuden ottelun lomakkeen kenttiin siirtyminen ja toimintopainikkeet. Vaakasuoraa ylivuotoa ei havaittu, ja olemassa oleva testipeli säilyi. Fyysistä iPhonea ei ole testattu tässä ympäristössä.

Turva-alueiden toteutus noudattaa [WebKitin ohjetta](https://webkit.org/blog/7929/designing-websites-for-iphone-x/): koko näytön täyttävässä näkymässä käyttöliittymän sisältö sijoitetaan `env(safe-area-inset-*)`-reunojen sisäpuolelle.

## Käyttö

1. Avaa sovellus kerran verkkoyhteydellä. Valikon teksti **Valmis myös ilman yhteyttä** kertoo, että koko sovellus on tallennettu offline-käyttöä varten.
2. Valitse **Uusi ottelu**, anna joukkueet, paitavärit ja erän pituus. Voit asettaa maalivahtien numerot jo tässä. Voit valita valmiin EKS-kokoonpanon tai aloittaa tyhjillä pelaajalistoilla. Nykyinen ottelu siirtyy arkistoon.
3. Lisää pelaajien numerot ja halutessasi sukunimet **Pelaajat**-välilehdellä. Numeroita ja nimiä voi täydentää myös jälkikäteen. Numero 0 on sallittu, ja sama numero voi kuulua eri joukkueiden pelaajille.
4. Käynnistä erä. Kello laskee alaspäin. Pysäytä se pelikatkoilla; kellon asetuksista voi korjata jäljellä olevan ajan tai valmistella seuraavan erän.
5. Kirjaa torjunta suoraan torjuneen joukkueen värillisestä **Torjunta**-painikkeesta. Maalille ja jäähylle valitaan tapahtuma, joukkue ja lisätiedot; maalille voi valita enintään kaksi syöttäjää. Tapahtuma-aika otetaan ensimmäisestä painalluksesta.
6. **Tilastot → Jaa ottelu** tekee yhden kuvan ja katselulinkin. Valitse kuvan kieli suomeksi, englanniksi tai ruotsiksi. Myös erillinen tekstin ja PNG-kuvan vienti on käytettävissä. **Ottelut** näyttää arkiston ja varmuuskopion viennin/palautuksen; arkistoidusta ottelusta voi tehdä saman jaon.
7. **Ottelut → Päivän kooste** kokoaa valitsemasi saman päivän pelit. Tarkista jokaisesta oma joukkue, katso pistepörssi ja maalivahtitilastot sekä vie halutessasi tekstikooste valitsemallasi kielellä.

### Päivän kooste ja maalivahtitietojen täydentäminen

Valitse **Ottelut**-välilehdeltä haluamasi päivän kooste. Ota mukaan turnauksen pelit ja valitse kullekin tilastoitava joukkue. Tarkista puuttuvasta päivästä, pelaajatiedosta tai maalivahtikohdistuksesta kertovat ilmoitukset. Päivän kooste käyttää vain tämän laitteen otteluita; varmuuskopion palautus korvaa paikalliset ottelut eikä yhdistä eri toimitsijoiden pelejä.

Jos maalivahdin prosenttina näkyy **—**, avaa ottelurivin **Maalivahtitiedot**. Voit täydentää yksittäisen torjunnan tai päästetyn maalin maalivahdin numeron ja merkitä tyhjän maalin. Jos yksi maalivahti pelasi koko ottelun, anna hänen numeronsa ja valitse **Kohdista koko ottelu**. Toiminto kohdistaa kyseisen joukkueen tavallisen pelin torjunnat ja päästetyt maalit valitulle numerolle; tyhjän maalin maalit ja voittolaukauskilpailun tapahtumat säilyvät erillisinä. Numero 0 käy myös.

Torjuntaprosentti = **100 × torjunnat / (torjunnat + päästetyt maalit)**. Prosentti näytetään vasta riittävillä tiedoilla. Nollan laukauksen peli näyttää **—**. Päivän pelaajarivit yhdistyvät vain saman joukkueen, numeron ja sukunimen perusteella; tarkista puuttuvat nimet ja numeroristiriidat otteluiden kokoonpanoista.

**Tallenna tekstikooste** avaa kielivalinnan joka kerta. Suomen-, englannin- ja ruotsinkieliset koosteet voi kopioida tai tallentaa ilman verkkoyhteyttä.

### Yksi ottelukuva ja monikielinen katselulinkki

Valitse **Jaa ottelu**, sitten kuvan kieli **Suomi / English / Svenska**. Samasta ottelun tilanteesta valmistuvat PNG-kuva ja linkki katselusivulle. Jaa kuva ja linkki esimerkiksi WhatsApp-ryhmään. Jos jakokohde ei liitä linkkiä kuvan mukaan, **Kopioi linkki** mahdollistaa sen liittämisen viestiin erikseen. Kuvan voi myös tallentaa **Tallenna kuva** -painikkeesta tai avata esikatseluun kuvaa napauttamalla.

Vastaanottaja avaa linkin ja valitsee koostesivun näkyvistä kielipainikkeista suomen, englannin tai ruotsin. Katselusivu ei tarvitse tunnusta eikä muuta vastaanottajan oman kirjaussovelluksen ottelua tai kieliasetusta. Sivulta voi myös ladata kuvan tai tekstikoosteen valitulla kielellä.

Linkki näyttää **jakamishetken tilanteen**, eikä se päivity myöhempien korjausten mukana. Korjatusta ottelusta jaetaan uusi linkki. Linkin saanut voi lukea ottelun tiedot ja välittää linkin edelleen. Ottelun yleisiä muistiinpanoja, arkistoa tai sovelluksen asetuksia ei sisällytetä katselulinkkiin.

Kuva, tekstikooste ja linkki muodostuvat laitteessa myös ilman verkkoyhteyttä. Viestin lähettäminen ja vastaanottajan ensimmäinen käynti koostesivulla tarvitsevat yhteyden. Sovellus tallentaa myös katselusivun ja sen kielitiedostot offline-käyttöä varten.

Teknisesti linkki sisältää versioidun, pakatun ottelun tiedot URL-fragmentissa. Erillistä tietokantaa tai julkaisupalvelua ei käytetä, joten linkki voi olla tavallista pidempi. Tiedot validoidaan ennen näyttämistä, ja liian suuri kooste hylätään selkeällä virheellä: tapahtumia ei jätetä pois linkin lyhentämiseksi. Koostesivu on erillinen sovellus, joka ei lataa ottelukirjaimen `app.js`-moduulia.

### Kieli: Suomi, English tai Svenska

Version 0.7.0 käyttöliittymä, käyttöohje, palautteen esikatselu, tekstikooste ja PNG-ottelukooste toimivat suomeksi, englanniksi ja ruotsiksi. Vaihda kieli yläpalkin kielipainikkeesta tai asetusten kielivalinnasta. Valinta tallentuu laitteeseen erilliseen avaimeen `kiekkokirjuri-language-v1`; se ei muuta otteluiden, pelaajien, joukkueiden eikä muistiinpanojen tietoja.

Ensimmäisellä avauksella sovellus käyttää laitteen ensisijaista tuettua kieltä. Jos laitteen kielistä mikään ei ole suomi, englanti tai ruotsi, oletuskieli on englanti. Oma tallennettu valinta ohittaa laitteen kielen. Kaikki kolme kieliversiota sisältyvät samaan offline-asennukseen, joten kielen vaihtaminen ei tarvitse verkkoyhteyttä tai uutta sovelluspäivitystä.

Ottelutiedostojen tapahtumatyypit ja valmiit jäähytiedot säilyvät alkuperäisessä muodossa. Niiden näyttöteksti käännetään valitulle kielelle; omia kuvauksia ja nimiä ei konekäännetä. Kuvaa tai tekstikoostetta avattaessa valitaan erikseen suomi, englanti tai ruotsi joka kerta; valinta ei muuta sovelluksen käyttökieltä. Jaetun katselulinkin avaaja valitsee oman kielensä koostesivulla. Sovelluksen nimi pysyy kaikilla kielillä **Kiekkokirjuri**.

### Torjunta yhdellä painalluksella

Paina ottelunäkymässä torjuneen joukkueen värillistä **Torjunta**-painiketta. Torjunta tallentuu heti, ja vastustajalle kertyy yksi laukaus maalia kohti. Aikaleima otetaan painalluksesta. Myös ensimmäinen torjunta toimii näin ilman erillistä joukkuevalintaa tai tallennuspainiketta.

Maalivahdin numero voidaan antaa ennen peliä **Uusi ottelu**-lomakkeessa tai **Ottelun asetuksissa**. Sen voi valita tai vaihtaa myös ottelunäkymän **Maalivahdit**-painikkeesta tai **Pelaajat**-välilehdellä. Kummallakin joukkueella on oma valinta. Jos numero puuttuu, torjunta kirjataan joukkueelle ilman pelaajanumeroa.

Maalivahdin vaihto koskee tuleviin torjuntoihin ja maaleihin tallennettavaa maalivahtitietoa. Aikaisemmin ilman numeroa kirjatut tapahtumat eivät siirry automaattisesti myöhemmin valitulle maalivahdille; niitä voi korjata tapahtumarivin kynästä tai päiväkoosteen maalivahtitiedoista. Viimeisimmän torjunnan voi perua **Kumoa**-painikkeella. Uusi ottelu aloitetaan omilla kokoonpanoilla, väreillä ja maalivahtivalinnoilla.

### Laukaukset ja torjunnat

**Laukaukset maalia kohti = joukkueen maalit + vastustajan maalivahdin torjunnat.**

Torjunta kirjataan torjuneen maalivahdin joukkueelle. Sama tapahtuma lisää vastustajalle laukauksen maalia kohti. Ohi menneitä tai blokattuja yrityksiä ei kirjata. Pelaajakohtaisia laukausmääriä tai maalivahtien torjuntaprosentteja ei päätellä puutteellisista tiedoista.

Vanhojen versioiden `Laukaus`-tapahtumat säilyvät historiassa ja tekstiviennissä, mutta eivät kuulu laukaukset maalia kohti -lukuun. Rangaistukset ovat kirjaustietoja; sovellus ei ratkaise jäähyjen samanaikaisuutta, päättymistä maalista tai sarjakohtaisia sääntötulkintoja.

### Lisää puhelimen aloitusnäyttöön

**iPhone:** avaa sovellus Safarissa ja valitse **Jaa → Lisää Koti-valikkoon**. Ota **Avaa verkkoappina** käyttöön, jos valinta näkyy. Tarkista nimeksi **Kiekkokirjuri** ja paina **Lisää**.

**Android:** avaa sovellus Chromessa ja valitse **⋮ → Asenna ja luo pikakuvake → Asenna**. Joissakin selainversioissa valinta on **Lisää aloitusnäyttöön**.

Avaa uusi **Kiekkokirjuri**-kuvake kerran verkkoyhteydellä. Odota, että sovelluksen asetuksissa lukee **Valmis myös ilman yhteyttä**. Sen jälkeen ottelun kirjaaminen onnistuu ilman verkkoa. Ensimmäinen asennus, uudet kokoonpanot ja sovelluspäivitykset tarvitsevat verkkoyhteyden.

Version 0.6.3 asennusnimi on kokonainen **Kiekkokirjuri**, ja kuvakkeessa on **KK**. Jo lisätty iPhonen kuvake ei välttämättä vaihda nimeään tai kuvaansa itsestään. Vie otteluista JSON-varmuuskopio vanhassa sovelluksessa tai selainikkunassa ennen uuden kuvakkeen lisäämistä. Jos uusi kuvake avaa tyhjän ottelun, palauta varmuuskopio siinä. Säilytä vanha sovellus, kunnes ottelut näkyvät uudessa; sivustotietoja ei tarvitse tyhjentää päivitystä varten.

Asennusohjeiden lähteet: [Apple: sivuston muuttaminen apiksi iPhonessa](https://support.apple.com/fi-fi/guide/iphone/iphea86e5236/ios) ja [Google: verkkoappien käyttö Androidissa](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=fi).

### Jaettavat kuvat

Version 0.6.3 kolme kuvaa on luotu erillisillä kuvanluontipyynnöillä. Kuvakkeen lähtökohtana on seuran tunnus; **KK** erottaa tämän epävirallisen työkalun seuran omista sovelluksista.

- [WhatsApp-ohjekuva](media/kiekkokirjuri-whatsapp-ohje.png): käyttö, asennus molempiin puhelimiin ja valmistelu offline-käyttöön.
- [Neliömainos](media/kiekkokirjuri-neliomainos.png): lyhyt esittely ja sovelluksen osoite.
- [KK-kuvakkeen alkuperäinen kuva](media/kiekkokirjuri-kk-master.png): sama kuva on viety sovelluksen tarvitsemiin 180, 192 ja 512 pikselin kokoihin.

Mainoskuvat eivät kuulu sovelluksen offline-lataukseen, joten ne eivät kasvata puhelimeen asennettavaa sovelluspakettia.

### Ohje ja palaute

Avaa yläpalkin **?** tai valikon **Ohje ja palaute**. Käyttöohje kattaa ottelun luomisen, kokoonpanot, kellon, tapahtumien kirjaamisen ja korjaamisen, koosteet, varmuuskopiot ja offline-käytön. Ohje on mukana asennetussa sovelluksessa ja avautuu ilman verkkoyhteyttä.

Valitse **Ilmoita bugista**, **Ehdota ominaisuutta** tai ohjeen lopusta **Kysy kehittäjältä**. Kirjoita aihe ja kuvaus; bugiin voi lisätä toistamisen vaiheet. Luonnos säilyy laitteessa erillään otteluista, avaimella `kiekkokirjuri-feedback-v1`. Sitä voi jatkaa myöhemmin ja sen voi tyhjentää erikseen.

Palaute valmistellaan osoitteeseen **henri.haho@gmail.com**. Esikatselun jälkeen sähköpostilinkki avaa käyttäjän oman sähköpostisovelluksen valmiilla vastaanottajalla, aiheella ja lyhyen viestin sisällöllä. Käyttäjä lähettää viestin siinä. Sovellus ei lähetä palautetta automaattisesti, saa toimitusvahvistusta eikä väitä viestiä lähetetyksi sähköpostilinkin avaamisen perusteella. Sähköpostin lähettäminen tarvitsee verkkoyhteyden; palautteen kirjoittaminen ja luonnoksen säilyttäminen eivät.

Viestin voi myös kopioida. Tämä toimii varatapana, jos laitteella ei ole sähköpostilinkkejä avaavaa sovellusta tai viesti on pitkä. Pitkän viestin avaaminen täyttää vastaanottajan ja aiheen; koko teksti kopioidaan tai ladataan erikseen. Sovellus ei tyhjennä luonnosta sähköpostin avaamisen tai kopioinnin jälkeen.

Käyttäjä voi valita mukaan sovelluksen version ja laitteen/selaimen perustiedot sekä verkko- ja offline-valmiuden. Automaattiset lisätiedot eivät sisällä otteluita, pelaajien nimiä, kokoonpanoja tai varmuuskopioita. Lähetettävä teksti on nähtävissä ennen sähköpostin avaamista.

### Tallennus ja päivitykset

- Tallennusavain pysyy samana: `ke-match-v1`. Vanhojen versioiden ottelut ja arkistot normalisoidaan niitä poistamatta.
- Ottelut eivät synkronoidu automaattisesti laitteiden välillä. Vie säännöllisesti JSON-varmuuskopio. Selaimen sivustotietojen tyhjentäminen poistaa myös paikalliset ottelut.
- Kirjausta ei merkitä tallennetuksi, jos selaintallennus epäonnistuu. Virheellinen aiempi tallennus jätetään koskemattomaksi ja sen voi viedä alkuperäisenä tiedostona.
- Toisen selainikkunan uudempi tallennus estää vanhan lomakkeen ylikirjoituksen. Sulje lomake tai lataa uudemmat tiedot ilmoituksen painikkeesta.
- Päivitys lataa koko sovellusversion ennen sen käyttöönottoa. Avoin ottelu ei lataudu automaattisesti uudelleen. Päivityspainike odottaa pysäytettyä kelloa ja tallennettua/suljettua lomaketta.
- Versiosta 0.5 siirtyminen tarvitsee normaalin sivun päivityksen verkkoyhteydellä. Sivustotietoja ei tarvitse tyhjentää.

## Kehittäminen

Buildless HTML/CSS/JavaScript. Käynnistä esimerkiksi projektin yläkansiosta:

```sh
python -m http.server 4173
```

Avaa `/kiekkokirjuri/` localhost-osoitteessa. Service worker toimii localhostissa tai HTTPS-yhteydellä. Julkaisu säilyttää alihakemistopolut.

| Tiedosto | Vastuu |
| --- | --- |
| `index.html`, `styles.css` | Rakenne, responsiivinen ulkoasu ja saavutettavat kontrollit |
| `app.js` | Kirjausnäkymät, lomakkeet, paikallinen tallennus ja viennit |
| `model.js` | Ajanlaskenta, tilastot, validointi ja vanhojen tietojen siirto |
| `tournament.js` | Päiväryhmät, joukkue- ja pelaajatunnistus sekä päivän tilastojen laskenta |
| `tournament-view.js`, `tournament.css`, `tournament-messages.js` | Päiväkoosteen näkymä, tekstit ja monikielinen tekstivienti |
| `i18n.js`, `*-messages.js` | Kielivalinta ja paikalliset suomi–englanti–ruotsi-käännökset |
| `reports.js` | Täydellinen tekstiraportti ja paikallisesti luotu PNG-kooste |
| `shared-link.js` | Sallitun otteludatan pakkaus katselulinkkiin ja linkin rajattu validointi |
| `kooste.html`, `shared-viewer.js`, `shared-viewer.css` | Erillinen vain katseluun tarkoitettu monikielinen ottelukooste |
| `help.js`, `help.css` | Offline-käyttöohje ja palautteen aloitusvalinnat |
| `feedback.js` | Palauteluonnoksen validointi, viestin muodostus ja sähköpostilinkin koodaus |
| `pwa.js`, `sw.js` | Offline-valmius, versioidut resurssit ja hallittu päivitys |
| `assets/`, `manifest.json` | Paikalliset tunnukset ja asennuskuvakkeet |

### Tarkistukset

```sh
node --test tests/*.test.mjs
node --check app.js
```

Versiolle 0.6.3 ajettiin 25 automaattista testiä hyväksytysti sekä JavaScriptin syntaksitarkistukset. Testit kattavat laukauslaskennan, pelaajan numeron 0, syöttäjät, vanhat varmuuskopiot, arkistojen eristyksen, kellon toistuvien pysäytysten tarkkuuden, raportit sekä offline-välimuistin ja päivityksen eheystarkistukset.

Versiolle 0.6.4 ajettiin kaikki 33 automaattista testiä hyväksytysti. Kahdeksan uutta palautetestiä kattavat luonnoksen validoinnin, ääkköset ja erikoismerkit, vastaanottajan ja sähköpostilinkin turvallisen muodostamisen, pitkän tekstin säilymisen sekä teknisten tietojen rajauksen ja pois jättämisen. Offline-tarkistuksiin lisättiin käyttöohjeen, palautemoduulin ja ohjeen tyylien välimuistitus sekä tarkan version käyttö verkkoyhteyden puuttuessa. Puuttuva ohje- tai palautemoduuli estää keskeneräisen päivityksen käyttöönoton.

Version 0.6.4 palaute testattiin Chromiumissa myös 320 px:n levyisessä selainkehyksessä: ohje ja palautelomake mahtuivat näkymään, bugiraportin vastaanottaja ja sisältö täsmäsivät, tekstin kopiointi onnistui, kehitysidean valinta poisti bugikohtaiset lisätiedot viestistä ja tekniset tiedot sai jätettyä pois. Pitkän viestin kopiointivaihtoehto säilytti koko tekstin. Esikatselupalvelin pysäytettiin ja asennettu sovellus ladattiin uudelleen: ohje ja tallennettu palauteluonnos toimivat edelleen. Luonnoksen tyhjentäminen testattiin erikseen. Testiviestiä ei lähetetty sähköpostilla; varsinainen lähetys tehdään käyttäjän omassa sähköpostisovelluksessa.

Versiolle 0.7.0 ajettiin kaikki 57 automaattista testiä hyväksytysti. Tarkistukset kattavat lisäksi kielivalinnan, käännetyt virheilmoitukset, muuttumattomat ottelutiedot, kielikohtaiset koosteet sekä kaikkien käännöstiedostojen offline-välimuistituksen. Puuttuva käännöstiedosto estää keskeneräisen päivityksen asentamisen. PWA-tilan kieli vaihtuu ilman verkkohakua tai sivun uudelleenlatausta. Selaintestissä tarkistettiin englanninkielinen aloitus, kielivalinta kaikilla kolmella kielellä, kielivalinnan säilyminen uudelleenlatauksessa, keskeneräisen pelaajarivin ja palauteluonnoksen säilyminen sekä käynnissä olevan kellon jatkuminen kielenvaihdossa. Ruotsiksi kirjattiin maali numerolle 0, syöttö, 2 + 2 minuutin jäähy ja vastustajan torjunta. Koosteen tilastot olivat oikein ja rangaistuksen tallennusarvo säilyi suomenkielisenä näyttötekstin vaihtuessa. Tekstikooste ja PNG-kooste avattiin ruotsiksi ja palautteen esikatselu englanniksi. 320 px:n näkymässä korjattiin tilastosivun leveyttä; sivu ja dialogit mahtuvat leveyteen myös pitkillä ruotsinkielisillä teksteillä. Esikatselupalvelin pysäytettiin, sovellus ladattiin uudelleen ja kieli vaihdettiin ruotsista englantiin: tallennettu ottelu, kielivalinta ja englanninkielinen ohje toimivat palvelimen ollessa pois käytöstä. Fyysistä iPhonea tai Android-laitetta ei testattu.

Aiemman version 0.6.0 käyttö tarkistettiin Chromium-selaimessa: maalit ja kaksi syöttäjää, torjunnat, jäähyt, tilastot, kellon korjaus ja nollaraja, seuraava erä, uuden ottelun tyhjät kokoonpanot, arkiston säilyminen, kahden ikkunan ristiriidan esto, PNG-kuvakoosteen renderöinti ja JSON-vienti. Sen responsiivinen ulkoasu tarkistettiin 390 px:n ja 320 px:n levyisissä selainkehyksissä sekä työpöytäkoossa. Nämä historialliset tarkistukset eivät ole uuden version selaintestituloksia. Fyysistä iPhonea ei testattu. Tiedostovalitsimen päästä päähän -palautustesti jäi testiselaimen työkaluaikakatkaisun vuoksi vahvistamatta; varmuuskopion validointi testattiin automaattisesti.

`tests/pwa-browser.mjs` on erillinen, valinnainen Playwright-integraatiotesti versiosta 0.5 siirtymiseen ja verkkoyhteyden katkaisuun. Se tarvitsee Playwrightin ja Chromiumin. Tätä testiä ei ajettu kehitysympäristössä, jossa paikallista selainbinääriä ei ollut saatavilla.

Seuraavassa julkaisussa päivitä versionumero yhtenäisesti HTML-metatietoon, moduulien URL-parametreihin, malliin, PWA-ohjaimeen ja service workeriin. Julkaise kaikki resurssit yhdessä commitissa.

## Visuaalisten aineistojen lähteet

Kiekko-Espoon virallinen tunnus ja väripaletti ovat seuran omalta sivustolta. SVG ja PNG säilytetään paikallisina offline-käyttöä varten. Sovellus on epävirallinen ottelutyökalu.

- [Virallinen SVG-tunnus](https://kiekko-espoo.fi/wp-content/themes/uudesti-syntynyt/img/favicon/favicon.svg)
- [Virallinen PNG-tunnus](https://kiekko-espoo.fi/wp-content/themes/uudesti-syntynyt/img/logos/1368624751.png)
- [Visuaalisen ilmeen uudistus](https://kiekko-espoo.fi/uudesti-syntyneena-liigaan/)
- [IIHF:n tilastoraportti: SOG = G + SSG](https://stats.iihf.com/Hydra/415/IHM415000_85A_23_0.pdf)
- [IIHF Official Rule Book 2026/27](https://blob.iihf.com/iihf-media/iihfmvc/media/downloads/rule%20book/2026-27_iihf_rule_book.pdf): englanninkielinen rangaistussanasto.
- [Svenska Ishockeyförbundet: Spelregler för ishockey 2025/26](https://www.swehockey.se/media/abxoat2y/spelregler-foer-ishockey-2025-2026-1.pdf): ruotsinkielisen rangaistussanaston vertailu. Kielipäivitys ei muuta rangaistusten sääntöjä tai tilastointia.

### EKS-kokoonpanot

`rosters.json` sisältää vain sukunimet, annetut pelinumerot ja maalivahdin roolin sekä ottelun ja ryhmän tiedot. Se on julkinen. Ryhmän valinnainen `goalkeeper`-kenttä sisältää `name`-sukunimen ja `number`-numeron; puuttuva numero on `null`. Usean maalivahdin roolit merkitään vaihtoehtoisella `goalkeepers`-listalla. Tällaisen ryhmän numeroidut maalivahdit pidetään myös `players`-listassa, jotta aiemmat sovellusversiot tuovat kaikki pelaajat. Uusi sovellus yhdistää pelaajat numeron perusteella ilman kaksoiskappaleita. Yhden maalivahdin vanha muoto säilyy tuettuna. Päivitä tiedosto ja sen `updated`-päivämäärä seuraavan ottelutapahtuman yhteydessä. Sovellusjulkaisussa päivitä myös `app.js`:n sisäinen kokoonpano, jotta uusi asennus sisältää saman offline-kopion. Sovellus hakee uudemman tiedoston taustalla verkkoyhteyden aikana ja käyttää offline-tilassa viimeisintä onnistuneesti ladattua kopiota päivämäärineen tai sovellukseen sisältyvää kokoonpanoa. Uuden ottelun lomake ei odota verkkohakua. Valittu kokoonpano kopioidaan otteluun; vanhoja otteluita ei muuteta. Sama numero eri ryhmissä on sallittu, ryhmän sisällä ei. Älä lisää etunimiä tai muita henkilötietoja.

### Offline ensin (0.6.2)
Sovelluksen avaus käyttää asennettua versiota heti. Kokoonpano on mukana myös sovelluksen asennetussa varakopiossa; uudempi onnistuneesti haettu JSON säilytetään paikallisesti. Uuden ottelun lomake ei odota verkkoa eikä muuta valintaa taustapäivityksen aikana. Päivitykset vaativat verkon, ottelun kirjaaminen ei. Käyttäjä hyväksyy sovelluspäivityksen erikseen.
