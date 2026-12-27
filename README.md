# Planer doma

Program za crtanje i uređenje kuće ili stana: plac, zidovi, sobe, vrata i prozori,
stepeništa, stubovi, trem i terase, materijali zidova i izolacija, grejanje, nameštaj, podovi i zidne obrade, plan struje
i vode, dvorište i prostor ispred placa, krov po delovima, fasada i ograda, predmer sa troškovima,
3D prikaz sa šetnjom i krečenjem, i izvoz u PDF koji može ponovo da se otvori.

Radi u pregledaču, bez instalacije, bez interneta i bez dodatnih biblioteka.

## Pokretanje

1. Raspakuj ZIP (nemoj ga pokretati direktno iz arhive).
2. Dvaput klikni na `index.html`. Preporuka: Chrome ili Edge.

Iz VS Code-a: otvori folder `planer-doma`, instaliraj dodatak **Live Server**,
desni klik na `index.html` → *Open with Live Server*.

Ako imaš Python: `python -m http.server 8000`, pa otvori `http://localhost:8000`.

> Otvaraj program uvek na isti način: automatski sačuvan rad vezan je za adresu
> sa koje je pokrenut (dupli klik i Live Server vode odvojene kopije).

**Prelazak sa starije verzije:** pre zamene foldera klikni **Sačuvaj** u staroj
verziji. Novu raspakuj preko stare ili pored nje, pa po potrebi otvori sačuvani
fajl. Projekti i PDF fajlovi iz ranijih verzija mogu da se otvore. U njima debljine
zidova ostaju kakve su bile dok u koraku **Zidovi** ne uključiš **Debljine na crtežu
se računaju same**.

## Redosled rada

| Korak | Šta se radi |
|---|---|
| **Novi projekat** | Kuća ili stan, orijentacija, dimenzije placa i objekta |
| **Plac** (kuća) | Oblik i dužine ivica placa, ivica ka ulici, položaj i rotacija kuće |
| **Raspored** | Zidovi (tačna dužina i ugao), sobe, hodnici, vrata, prozori, spratovi, stepeništa, stubovi, trem i terase |
| **Krov** (kuća) | Glavni krov, delovi krova (garaža, parking...), krov nad tremovima i terasama |
| **Zidovi** | Osnova zidova, izolacija po stranama kuće, izolacija krova, pod, prozori |
| **Grejanje** | Sistem, izvor toplote, automatski raspored i proračun |
| **Enterijer** | Nameštaj, podovi, zidne obrade, plafoni, gotovi stilovi |
| **Instalacije** | Utičnice, prekidači, svetla, voda i odvod |
| **Dvorište** (kuća) | Staze, terasa, bašta, parking, drveće, bazen, vozila, ograda... |
| **Predmer** | Količine iz crteža, tvoje cene i ukupan trošak |
| **3D prikaz** | Pogled spolja, maketa, šetnja, krečenje klikom, krov i fasada |
| **Izvezi PDF** | Situacija, plan krova, osnove, zidovi, grejanje, instalacije, 3D slike, tabele, predmer |

U projektu za stan nema koraka Plac, Krov i Dvorište. Kratko uputstvo i prečice su i u
programu: dugme **?** gore desno (ili F1).

### Krov

Korak **Krov** prikazuje kuću odozgo, sa strelicama niz vodu, nagibima i površinama.
Isprekidane linije su zidovi i stubovi ispod krova (**Zidovi ispod** ih isključuje).

**Glavni krov** prati spoljne zidove najviše etaže. Dok ništa nije izabrano, desno se
bira vrsta, nagib, streha, sleme, pokrivač, boja, dimnjaci, krovni prozori i solari.

**Deo krova (npr. nad garažom ili parkingom)**

1. Izaberi **Deo krova (K)** i prevuci pravougaonik preko tog mesta.
2. Program sam određuje etažu i visinu donje ivice. Gde ispod nema zidova, dodaje
   stubove.
3. Desno menjaš vrstu (jednovodni, dvovodni, četvorovodni, ravan, zeleni, terasa sa
   ogradom, pergola, staklena nadstrešnica i drugo), nagib, stranu na koju pada voda,
   širinu, dubinu, prepust, rotaciju, visinu, zabate, pokrivač i boju.
4. Deo prevlačiš mišem, a mere menjaš kvadratićima na ivicama.

- Deo nacrtan preko najviše etaže **iseca glavni krov** na tom mestu (npr. niži krov
  nad prizemnom garažom koja je deo kuće).
- Kada sprat ne pokriva celo prizemlje (donji sprat je širi), levo se pojavi upozorenje.
  Izabereš **vrstu krova nad nižim delom** (jednovodni, dvovodni, ravan, terasa...), pa
  klikneš pojedinačan deo ili **Pokrij sve niže delove**. Dobijeni krov dalje menjaš kao
  svaki drugi deo krova.
- Krov se pravi i za sprat sa blago iskrivljenim zidovima (par cm odstupanja se poravnava) i za kose zidove
  (kosa ivica se pokriva pravouglim stepenikom). Četvorovodni i ostali tipovi rade i na takvom spratu.
- Mali stepenici u obrisu kuće (do 1 m) više ne cepaju krov na krila sa različitim
  slemenima.
- Krilo krova koje ulazi u glavni krov sada se odseca po dolini, pa krov više ne prolazi
  kroz prostorije ispod njega ni u 3D prikazu ni u šetnji.

### Telefon i tablet

Na ekranima užim od 900 px (i telefonima u širini) leva i desna tabla postaju donji
paneli: dugmad **Alati** i **Svojstva** u donjem uglu crteža ih otvaraju, a dodir crteža
ih zatvara. U 2D planu jedan prst pomera crtež, dva prsta zumiraju i pomeraju. U 3D
prikazu jedan prst okreće pogled, dva prsta zumiraju, a u **Šetnji** su na ekranu dugmad
za kretanje i okretanje. Dugmad i polja su veća na ekranima osetljivim na dodir.
Rad se i dalje čuva u pregledaču; za Android je plan da se kasnije upakuje kao aplikacija.

### Balkonska vrata i balkonski prozor

Među vratima i prozorima su sada **Balkonska vrata** (jedno krilo sa staklom, otvaraju se
kao vrata) i **Balkonski prozor** (visok prozor do poda, više polja). Ulaze u predmer,
troškove i toplotne gubitke kao staklene površine.

### Zid kroz stepenište

U predmeru (dužina i površina zidova, blokovi, izolacija, cena) deo zida koji prolazi kroz
prostor stepeništa, ili kroz otvor u ploči iznad njega, ne računa se. Crtež i 3D prikaz
zida se ne menjaju.

### Prozor preko dva sprata

Kada na spratu iznad ili ispod postoji zid na istom mestu (npr. uz stepenište), klikni
prozor i uključi **Prozor preko dva sprata**. Polje **Zalazi u drugi sprat** određuje
koliko se prozor nastavlja u susedni sprat. Na drugom spratu otvor se vidi plavom bojom. Polje **Bez ploče ispred prozora (svetlarnik)** uklanja
međuspratnu ploču ispred prozora (podrazumevano 120 cm; 0 zadržava ploču), pa nastaje
visok prostor kao kod zasebnog stepeništa.

**Da li krov ide preko trema ili terase**

Klikni na trem ili terasu (u koraku **Krov** ili **Raspored**) i izaberi polje
**Krov**:

| Izbor | Rezultat |
|---|---|
| **Bez krova** | Otvoreno |
| **Ravna nadstrešnica** | Tanka ravna ploča na stubovima |
| **Poseban krov** | Svoj krov (vrsta, nagib i boja po želji) koji prati mere trema |
| **Produžetak glavnog krova** | Glavni krov kuće se širi i preko trema; samo za najvišu etažu |

Trem koji iznad sebe već ima terasu je natkriven njom. Stubovi se dodaju sami, a
**Ukloni njene stubove** ih briše ako ti ne trebaju.

### Zidovi i sobe

- **Soba (S)**: prevuci pravougaonik. Zajednički zidovi se ne dupliraju.
- **Soba po dimenzijama**: unesi unutrašnju širinu i dužinu.
- **Zid (Z)**: klik po klik, uz tačnu dužinu i ugao (vidi dole). Desni klik ili Esc
  završava.
- Soba se prepoznaje čim zidovi zatvore prostor. Hodnik je soba kojoj izabereš namenu „Hodnik“.
- Klik na zid: prevlačenje, ili dužina, ugao i debljina u desnom panelu.

### Dužina i ugao zida

**Dok crtaš** (posle prvog klika) dole se pojavljuje traka **Dužina / Ugao**:

- Ukucaj dužinu (npr. `3,45`) i pritisni **Enter**. Pravac određuje miš.
- **Tab** prelazi na polje **Ugao**. Ugao se meri od zida na koji se nastavljaš:
  **180°** je pravo produženje, **90°** prav ugao.
- Ako se u toj tački sastaje više zidova, dugme sa nazivom zida u traci menja od
  kog se meri. **⇅** prebacuje zid na drugu stranu.
- Prazno polje znači da tu vrednost zadaje miš. Pravci na 45° i 90° „hvataju“ se
  i u odnosu na kos zid.

**Za već nacrtan zid** (klik na zid u koraku Raspored):

- Promeni **Dužinu (osa)** ili **Ugao**: menja se **samo taj zid**. Jedan kraj
  ostaje na mestu (na crtežu pun kružić „fiksno“), a pomera se drugi. Ostali zidovi
  i dimenzije postojećih soba ne diraju se.
- Program kao fiksni bira kraj vezan za ostatak crteža. Možeš ga zameniti dugmadima
  **Kraj koji ostaje na mestu**.
- Ako želiš da se spojeni zidovi pomere zajedno sa krajem, uključi **Povuci i zidove
  spojene na pokretni kraj**. Bez toga se kraj odvaja, pa program to javi.
- Mišem: prevlačenje kraja zida vuče i spojene zidove, a uz **Alt** samo taj zid.
- Dužina se meri po osi zida (od sredine do sredine spojnih zidova), pa je unutrašnja
  mera sobe manja za debljinu zida.

Primer: na sobu 4 × 4 m nacrtaj hodnik mišem, zatim klikni taj zid i upiši `3,45`.
Soba ostaje ista, menja se samo taj zid.

### Stepenište

1. U koraku **Raspored** izaberi etažu **sa koje** se penje.
2. Levo, u odeljku **Stepenište**, izaberi **Pravo**, **Ugaono**, **Dvokrako** ili
   **Zavojno**.
3. **R** ga rotira pre postavljanja, a klik ga postavlja (lepi se uz zid).
4. Ako iznad nema etaže, program pita da li da je doda sa spoljnim zidovima.

Klik na stepenište otvara podešavanja: oblik, širina kraka, gazište, broj stepenika,
rotacija, zaokret na drugu stranu, ograda i boja. Broj i visina stepenika računaju
se iz visine etaže, a program upozorava ako mere nisu udobne ili preko stepeništa
prolazi zid. Na gornjoj etaži se vidi otvor sa oznakom **DOLE**, u 3D-u je otvor u
ploči sa ogradom, u šetnji se penje i silazi, a stepeništa ulaze u predmer i PDF.

Stare ukrasne stepenice iz ranijih projekata dugmetom **Pretvori u stepenište koje
vodi na sprat** postaju prava.

### Trem, terasa i stubovi

Primer: trem ispred dnevne sobe i terasa iznad njega.

1. **Raspored → Prizemlje → Nacrtaj trem**: prevuci pravougaonik uz zid kuće. Ivice
   se lepe uz zid.
2. Desno klikni **Terasa iznad (sa stubovima)**. Ako nema sprata, program pita da li
   da ga doda sa spoljnim zidovima. Nastaje terasa istih mera sa metalnom ogradom,
   a stubovi se postavljaju na spoljnim uglovima (i između njih, na najviše 4,5 m).
3. Na spratu dodaj **vrata** na zidu prema terasi (program podseća dok ih nema).

- **Trem bez terase**: u polju **Krov** izaberi kakav krov ima (vidi gore) ili samo
  postavi stubove.
- **Terasa bez trema**: na spratu **Nacrtaj terasu**, pa **Postavi stubove ispod**.
- **Pojedinačni stubovi**: **Stub: četvrtast** ili **okrugli**, pa klik. Poravnavaju
  se sa zidovima, ivicama trema i drugim stubovima. **Shift+klik** ih ređa jedan za
  drugim.
- **Stub** (klik na njega): oblik, širina i dubina ili prečnik, visina (sama ide do
  ploče iznad), materijal (beton, cigla, kamen, drvo, čelik), boja, stopa i kapitel.
  **Isti izgled za sve stubove** prenosi podešavanje na ostale.
- **Trem / terasa** (klik na površinu): mere, rotacija, pod, ograda (metalna,
  staklena, drvena, zidana ili bez nje), razmak stubova. Mere se menjaju i
  prevlačenjem kvadratića na ivicama.
- Trem i terasa iznad njega su povezani: pomeraju se i menjaju zajedno, sa stubovima
  (**Razdvoji** to prekida). Ručno pomeren stub više ne prati terasu.
- Posle velike promene mera klikni **Rasporedi stubove ponovo**.

Program upozorava ako spoljni uglovi terase nemaju oslonac ili je razmak stubova
veliki. To je samo pomoć pri crtanju: **presek stubova, ploču i temelje mora da
odredi statičar.**

### Cele sobe

U koraku **Raspored** klikni sobu, pa:

- **prevuci je** na drugo mesto, zajedno sa nameštajem, vratima i prozorima;
- **Rotiraj 90°**, **Dupliraj** ili **Obriši sobu** (desni panel).

Stepenište unutar sobe pomera se i rotira zajedno sa njom (ne duplira se i ne briše
se sa sobom).

Zid koji soba deli sa susedom ostaje susedu, a pomerena soba dobija svoju kopiju.
Kad sobu spustiš uz drugu, preklopljeni zidovi se spajaju. Posle pomeranja proveri
vrata; ako rezultat nije dobar, Ctrl+Z vraća prethodno stanje.

### Zidovi i izolacija

- Svaka vrsta zida ima **stalnu debljinu**: spoljni (osnova: blok i unutrašnji
  malter), unutrašnji noseći i pregradni. Spoljnom zidu se na osnovu **dodaje
  izolacija** i spoljni sloj, i toliko je deblji na crtežu.
- **Izolacija po stranama** (levo): za sve spoljne zidove odjednom, ili za svaku
  stranu (Sever, Istok...) posebno biraš vrstu i debljinu. Program za svaku stranu
  prikazuje debljinu i koeficijent **U**. Stranu možeš izabrati i klikom na zid.
- **Debljine na crtežu se računaju same** (uključeno u novim projektima). Biraš da li
  se pri promeni kuća širi upolje (sobe zadržavaju meru) ili spoljne mere ostaju.
- Kada crtaš zid, menjaš mu dužinu ili ugao, prevlačiš ga, odnosno pomeraš, rotiraš
  ili brišeš sobu, ose zidova ostaju gde si ih ostavio, a menja se samo debljina.
- Ako dogradnjom spoljni zid postane unutrašnji, zadržava debljinu da postojeća soba
  ostane iste veličine (sastav mu menjaš u koraku Zidovi). Posle pomeranja ili
  brisanja sobe debljina se prilagođava novoj ulozi zida, pa se unutrašnja mera
  može promeniti za nekoliko centimetara.
- Blokovi: giter, termo blok, siporeks (Ytong), puna cigla, šuplja opeka, betonski i
  keramzit blok, armirani beton, drveni skelet, CLT, gips-karton.
- **Slojevi za svaki zid posebno** (desno, kad izabereš zid → „Slojevi izolacije samo za ovaj zid“):
  spoljna izolacija (vrsta i debljina), unutrašnja izolacija i **zvučna izolacija** (akustična kamena
  ili staklena vuna, pluta, akustični gips-karton; sa unutrašnje ili spoljne strane). Radi za bilo koji
  zid, i spoljni i pregradni. Slojevi ulaze u debljinu zida, U-vrednost, grejanje i predmer.
- Izolacija: beli i grafitni stiropor, kamena i staklena vuna, stirodur (XPS), PIR,
  drvena vlakna. U odeljku **O materijalima** su i hidroizolacija, parna brana,
  fasadni sistem, zvučna i protivpožarna zaštita (kao objašnjenje, ne crtaju se).
- Pojedinačan zid može da dobije drugu vrstu, drugu stranu (sused, negrejan prostor)
  ili poseban sastav.

### Enterijer i krečenje

- Više od 40 vrsta poda (parket, riblja kost, laminat, vinil, pločice, mermer, kamen,
  tepisi, industrijski), sa nijansom i smerom slaganja.
- Zidne obrade: boja, dekorativne strukture, tapete, drvene i kamene obloge, zidne
  pločice. Za celu sobu ili za jedan zid, do pune visine ili do zadate visine sa
  bojom iznad. Boja plafona po sobi.
- **Krečenje iz 3D prikaza:** u 3D prikazu klikni **Uključi četku**, izaberi karticu
  (Zidovi, Podovi, Plafon, Nameštaj, Fasada i krov), izaberi boju ili obradu i klikni
  na zid, pod, plafon ili komad nameštaja. **Pipeta** preuzima izgled sa onoga što
  klikneš.

### Grejanje

- Izaberi sistem za ceo objekat: radijatori, vodeno ili električno podno grejanje,
  klima uređaji, električni paneli, TA peći ili peć na pelet / kamin. Za vodeno
  grejanje bira se i izvor: gas, toplotna pumpa, pelet, čvrsto gorivo, električni
  kotao ili daljinsko grejanje.
- Program računa potrebnu snagu po sobi iz zidova, izolacije, prozora, krova i poda,
  i sam raspoređuje grejna tela (ispod prozora, na slobodne zidove). Kad promeniš
  zid, prozor ili nameštaj, raspored se menja.
- Klik na sobu: drugi sistem ili temperatura samo za nju. Grejna tela se ne pomeraju
  ručno.
- Proračun je uprošćen i služi za planiranje. Za izvođenje treba mašinski projekat.

### Prostor ispred placa

U koraku **Plac** ili **Dvorište** klikni **+ Dodaj prostor ispred placa**, pa zadaj
dubinu i produženja levo i desno. Ulica se pomera iza njega. Na njega slobodno
postavljaš staze, parking, drveće, klupe i ostalo; ima i dugme **Dodaj trotoar uz
ulicu**. Za nepravilan oblik prevuci tačke u koraku Plac (dvoklik na ivicu dodaje
tačku). Potrebno je da na placu bude označena ivica ka ulici.

### Više elemenata odjednom

- **Shift+klik** dodaje element u izbor, **Shift+prevlačenje** bira sve u okviru,
  **Ctrl+A** bira sve.
- Izabrane elemente možeš zajedno da pomeraš, rotiraš, dupliraš, kopiraš, brišeš,
  bojiš i poravnavaš ili ravnomerno rasporediš (desni panel).
- Element iz kataloga može i da se **prevuče mišem** na crtež.
- Za izabrani element mogu da se zadaju naziv, visina i podignutost od poda
  (npr. za viseće elemente). Za vrata i prozore: visina i visina parapeta.

### Krov, fasada, stolarija, ograda

Panel **Spoljašnost** je desno u koracima **Plac** i **3D prikaz**, a krov se
podešava i u koraku **Krov**.

- **Gotovi izgledi**: sedam kombinacija (klasična, moderna, rustična...).
- **Krov**: ravan (šljunak, zeleni, prohodni), jednovodni, dvovodni, asimetrični,
  četvorovodni, šatorasti, poluvalmovani, lomljeni, mansardni, leptir ili bez krova.
  13 pokrivača, 18 boja i svoja boja, nagib, streha i pravac slemena.
- Oluci, dimnjaci, krovni prozori i solarni paneli.
- **Fasada**: 14 materijala, boja, posebno po stranama kuće, drugačija na spratu,
  sokla.
- **Stolarija**: boja okvira, podela prozora, kapci ili roletne, boje vrata.
- **Ograda** (žičana, drvena, metalna, zidana, živa), visina, boja i strane placa na
  kojima stoji. Gde postaviš kapiju iz kataloga, ograda se prekida.

### Instalacije (struja i voda)

- **Predloži za celu etažu** (ili za jednu sobu) postavlja svetla, prekidače,
  utičnice, priključke za TV i internet, razvodnu tablu, vodu i odvod. Predlog prati
  vrstu sobe, vrata i opremu koju si postavio, pa prvo uredi enterijer.
- Ručno: izaberi simbol levo pa klikni. Zidne tačke se lepe na lice zida. Tačku
  možeš prevući, promeniti joj vrstu i visinu ili je obrisati (Delete).
- Ponovni predlog zamenjuje samo predložene tačke; one koje si dodao ili pomerio ostaju.
- Ovo je skica za dogovor sa majstorom, nije projekat instalacija.

### Predmer i troškovi

- Količine se računaju iz crteža: blokovi, izolacija, obrade zidova i plafona, podovi,
  krov, fasada, prozori i vrata, grejanje, tačke instalacija, dvorište, nameštaj.
- **Cene upisuješ ti**, po jedinici mere. Program ne dolazi sa cenama.
- Valuta (promena valute ne preračunava upisane iznose), rezerva za otpad,
  nepredviđeni troškovi, isključivanje stavki i sopstvene stavke (rad, temelj,
  priključci...).
- **Preuzmi tabelu (CSV)** za Excel; predmer ulazi i u PDF.
- Količine su okvirne. Temelji, ploče, serklaži, armatura, vezni materijal i rad nisu
  uračunati ako ih sam ne dodaš.

### 3D prikaz

| Pogled | Upravljanje |
|---|---|
| **Spolja** | Prevlačenje okreće, točkić zumira, desno dugme (ili Shift) pomera |
| **Maketa odozgo** | Isto; bira se etaža, a zidovi mogu biti spušteni |
| **Šetnja** | W A S D (ili strelice gore/dole) za kretanje, strelice levo/desno i prevlačenje za gledanje, Shift brže. Hodom uz stepenište prelaziš na drugu etažu |

**Krov** i **Drveće u okolini** mogu da se isključe (okolina je samo ukras za kuću,
ne ulazi u crtež ni u predmer). Klizač **Doba dana** pomera sunce prema orijentaciji
objekta. **Sačuvaj sliku**
pravi PNG trenutnog pogleda. Izmene rasporeda i nameštaja rade se u 2D koracima.

## Čuvanje i učitavanje

- Rad se **automatski čuva** u pregledaču, ali brisanjem podataka pregledača nestaje.
- **Sačuvaj** (Ctrl+S) pravi fajl `.planer.json` - ovo je sigurna kopija.
- **Izvezi PDF** ugrađuje ceo projekat u PDF.
- **Otvori** (ili prevlačenje fajla u prozor) učitava `.planer.json` ili izvezeni PDF.
  Ako PDF ponovo sačuvaš drugim programom ili „odštampaš u PDF“, projekat u njemu
  može da se izgubi.

## Prečice

| Taster | Radnja |
|---|---|
| Točkić | Zum |
| Desno dugme / Space + prevlačenje | Pomeranje prikaza |
| F | Uklopi crtež |
| V, M | Izbor, merenje |
| Z, S, D, P | Zid, soba, vrata, prozor (u koraku Raspored) |
| K | Deo krova (u koraku Krov) |
| F1 ili ? | Pomoć |
| Tab, Enter (dok crtaš zid) | Dužina ↔ ugao, postavi zid |
| R / Shift+R | Rotiraj za 90° / 15° |
| Strelice (Shift) | Pomeri za 1 cm (10 cm) |
| Ctrl+D, Ctrl+C, Ctrl+V | Dupliraj, kopiraj, nalepi |
| Ctrl+A, Shift+klik, Shift+prevlačenje | Izbor više elemenata |
| Delete | Obriši |
| Ctrl+Z / Ctrl+Y | Poništi / ponovi |
| Alt pri prevlačenju | Bez prislanjanja uz zid; na kraju zida: samo taj zid |

## Trenutna ograničenja

- 3D traži pregledač sa WebGL2 (noviji Chrome, Edge ili Firefox).
- 3D modeli su pojednostavljeni, a osvetljenje i senke su orijentacioni. Simboli
  instalacija vide se samo na 2D planu.
- U šetnji se prolazi kroz nameštaj. Na stepenište se staje i sa njega silazi samo
  na donjem i gornjem kraju.
- Stepenište povezuje dve susedne etaže. Konstrukciju, statiku i propise o širini,
  ogradi i visini prolaza program ne proverava.
- Zidovi su pravi (nema lukova).
- Trem i terasa su pravougaonici (složeniji oblik dobijaš sa više njih, jedne uz druge).
- Vrednosti λ materijala su tipične, a računske spoljne temperature približne; za
  konkretan proizvod i mesto proveri podatke proizvođača i projektanta.
- Proračun zidova ne obuhvata statiku, kondenzaciju ni energetski pasoš.
- Proizvodnju solarnih panela i nosivost krova program ne procenjuje.
- Kosi krov radi nad osnovom sa pravim uglovima (uključujući L i T oblik, gde se
  spojevi krovnih ploha prikazuju približno). Za osnovu sa kosim zidovima crta se
  ravan krov, osim kod jednovodnog.
- Delovi krova su pravougaonici (složeniji oblik dobijaš sa više njih). Spojevi
  delova sa glavnim krovom, uvale i opšivke se ne projektuju, a glavni krov se iseca
  samo za delove koji nisu zarotirani ukoso. Nosivost grada i stubova određuje
  statičar.
- Namenjen je računaru sa mišem.
- Crteži služe za planiranje, nisu zamena za projektnu dokumentaciju arhitekte.

## Struktura koda

```
index.html        stranica i dijalozi
css/style.css     izgled
js/geometry.js    geometrija i prepoznavanje soba
js/catalog.js     nameštaj, dvorište, stilovi  ← ovde se dodaju novi elementi
js/decor.js       podovi, boje i zidne obrade  ← ovde se dodaju novi podovi i obrade
js/exterior.js    krov, pokrivači, fasade i ograda  ← ovde se dodaju novi krovovi i fasade
js/model.js       podaci projekta, undo/redo, primer
js/rooms.js       pomeranje, rotiranje, dupliranje i brisanje soba
js/walls.js       tačna dužina i ugao pojedinačnog zida
js/stairs.js      stepeništa: oblici, mere, 2D, 3D i penjanje
js/porch.js       stubovi, trem, terase i ograde
js/roofs.js       delovi krova, krov nad tremom i terasom, spoj sa glavnim krovom
js/roofui.js      paneli koraka Krov
js/build.js       blokovi, izolacija, koeficijent U, količine  ← ovde se dodaju materijali
js/heating.js     gubici toplote i automatski raspored grejanja
js/install.js     plan struje i vode
js/costs.js       količine za predmer i CSV
js/render.js      2D crtanje
js/editor.js      miš i tastatura
js/gl.js          WebGL2 crtač
js/models3d.js    3D modeli nameštaja i elemenata dvorišta
js/scene3d.js     3D scena iz projekta
js/view3d.js      kamera, šetnja i 3D slike
js/ui.js          paneli i čarobnjak
js/panels.js      paneli za zidove, grejanje i prostor ispred placa
js/paint.js       panel sobe i četka u 3D prikazu
js/extui.js       panel spoljašnosti
js/planui.js      koraci Instalacije i Predmer
js/export.js      PDF, PNG, čuvanje i učitavanje
js/main.js        pokretanje
```

## Gde je kotao ili toplotna pumpa
U koraku **Grejanje → Izvor toplote** izaberi sobu u kojoj stoji kotao (gasni, el., pelet…) ili
unutrašnja jedinica toplotne pumpe, na bilo kom spratu; dugme **Sledeće mesto u sobi** prebacuje ga
na sledeći slobodan zid. „Automatski“ vraća izbor prema nameni prostorija. Spoljna jedinica pumpe
se postavlja na spoljni zid iste sobe, a možeš da je **prevučeš mišem** (u koraku Grejanje) na bilo koje mesto
duž spoljnog zida; isto važi za spoljne jedinice klima. Dugme „Spoljne jedinice na automatsko mesto“ vraća raspored.

## Novi nameštaj
Puf, TV stalak, sanduk, plakar, ladičar, side-by-side frižider, element sa rernom, sto za dvoje,
trpezarijska klupa, tuš 120×80, slobodnostojeća kada, ormarići, sto za sastanke, tabla, vešalica,
drvarnica, zidani roštilj, plato, motocikl i kombi.

## Podignuta kuća
U **Zidovi → Spoljašnost kuće → Podignuta kuća** podesi koliko je pod prizemlja iznad terena
(npr. 15 cm = jedan stepenik) i koliko je trem/terasa niži od poda kuće. Ispred ulaznih vrata
pojavljuju se stepenici, a garaža ostaje na nivou terena zbog parkiranja (zidovi garaže idu do tla,
a vrata garaže su u nivou tla). U šetnji se visina oka menja prema mestu na kome stojiš.
Dugme „Jedan stepenik (15 cm)“ podešava sve odjednom. Stariji projekti ostaju kakvi su bili (12 cm).

## Pomeranje grejnih tela
U koraku Grejanje prevuci radijator, el. panel, TA peć, peć na pelet ili unutrašnju jedinicu klime
na drugo mesto duž zidova iste prostorije; širina i snaga ostaju iste. Spoljna jedinica klime
prati unutrašnju. „Vrati ručno pomerene uređaje na automatsko“ poništava sva ručna pomeranja.

## Moji projekti (biblioteka)
Svaka izmena se sama čuva u pregledaču (localStorage), pa posle zatvaranja ili osvežavanja stranice
nastavljaš tamo gde si stao. Dugme **Otvori** otvara listu svih projekata pod imenima koja si im dao:
Otvori, Obriši, „Sačuvaj kopiju“ (nov zapis od trenutnog stanja) i „Otvori fajl…“ za .planer.json ili PDF.
Napomena: podaci su vezani za ovaj pregledač i ovu putanju fajla; brisanje podataka sajta ih briše.
Za sigurnu kopiju koristi „Sačuvaj“ (fajl) ili izvoz u PDF.

Biblioteka može i u jedan fajl: u prozoru „Otvori“ dugme **Izvezi sve projekte** pravi
`Planer-doma-svi-projekti.biblioteka.json` (svi projekti sa svim podešavanjima: plac, spratovi, sobe,
dvorište, krov, grejanje, predmer). Taj fajl otvaraš istim dugmetom „Otvori fajl…“ ili ga prevučeš u prozor;
projekti se dodaju u biblioteku. Pojedinačni „Sačuvaj“ (.planer.json) i PDF sadrže isti ceo projekat.
Zid koji prolazi kroz stepenište (greda iznad prolaza) se u 3D ne crta u delu stepeništa.

## Grejanje po etaži

U režimu „Grejanje“, ispod izbora za ceo objekat, nalazi se „Grejanje ove etaže“. Tako može npr. podno u prizemlju i radijatori na spratu. Prednost: izbor za sobu → izbor za etažu → sistem celog objekta. Čuva se u projektu kao `floors[i].heat`. „Vrati sve sobe na ovaj izbor“ briše i izbore po etažama. PDF proračun navodi sistem za svaku etažu.

## Krov dela uz kuću (garaža, aneks)

Ako se pravougaonik krova nižeg dela (npr. garaže) preklapa sa etažom iznad, preklopljeni deo krova se automatski odseče na spoljnu ivicu zida, pa krov više ne ulazi u sobe na spratu.

## Slivnici (oluk-cevi)

Mesta slivnika se računaju automatski: na krajevima svakog oluka, na svakih ~10 m kod dugih oluka i uz zid ispod svakog nižeg dela krova (garaža, aneks). U koraku „Krov“ prikazani su kao plave tačke na oluku. Prevuci tačku da je pomeriš (priljubi se uz oluk), Delete briše izabranu, a u panelu „Na krovu“ ima dugme „Dodaj slivnik“ i „Vrati automatski raspored“. Ručni raspored se čuva kao `house.spouts` (lista tačaka), a automatski kao `null`. Visina cevi ulazi u predmer.

## Krov trema ispod terase

Kada je terasa na spratu iznad trema sa krovom, deo krova ispod terase (sa prepustom do 40 cm) se odseče, a na liniji reza se dodaje zabat. Krov tako više ne prolazi kroz ploču terase.

## Čelična konstrukcija (LSF) - korak „Konstrukcija“

Zidovi mogu biti **zidani** (blok, cigla, ...) ili **čelična konstrukcija** (hladno oblikovani C i U profili sa vunom, iznutra gips-karton 2 × 12,5 mm, spolja cementna ploča). Sistem se bira po vrsti zida (spoljni, noseći, pregradni), za celu kuću jednim klikom („Cela kuća čelična“ / „Sve zidano“) ili za pojedini zid (klik na zid, „Sistem ovog zida“). Čelični zid je i u koraku „Zidovi“ pravi sastav sa slojevima, U-vrednošću i debljinom koja prati sastav. Spolja skoro uvek treba neprekidna izolacija zbog toplotnog mosta čelika.

Raspored profila (`js/frame.js`) za svaki čelični zid:
- vođice (U) dole i gore, stubovi (C) na 40 ili 60 cm;
- dupli stubovi na uglovima i na mestima gde se priključuje drugi zid;
- uz svaki prozor i vrata: noseći stub + 1 ili 2 pomoćna stuba (zavisno od raspona), nadvratnik (sandučast za raspon preko 1 m), kratki stubići iznad otvora i ispod prozora, parapetna vođica;
- uz otvor za stepenište: dupli stubovi na ivici;
- dijagonalne X-trake za ukrućenje u punim poljima (krajevi zida i bar na svakih ~3 m), ravna traka na pola visine za visoke zidove.

Plan u koraku „Konstrukcija“ prikazuje stubove u osnovi i grede poda (plavo isprekidano; idu preko kraće strane sobe, dupla greda narandžasto uz otvor stepeništa). Klik na zid otvara njegov izgled sa profilima, bojama po ulozi, objašnjenjem ojačanja i količinom čelika. Desno je pregled: ukupno metara profila, masa čelika i upozorenja (zid sprata koji nema zid ispod, prevelik raspon grede).

Pod sprata (`build.floor`): čelične grede C, drvene grede ili AB ploča; visina, razmak, izolacija između greda i gornji slojevi. Krov (`build.rafter`): čelični ili drveni rogovi, visina i razmak, sa slojevima krova. Sve ide u Predmer (grupa „Čelična konstrukcija“: profili, nadvratnici, trake, ploče, grede, rogovi, zavrtnji) i u PDF (strana po etaži).

Važno: ovo je **orijentacioni raspored** za razgovor sa projektantom i za predmer. Dimenzije profila, debljinu lima, spojeve, ankerisanje i ukrućenje (vetar, sneg, seizmika) određuje statičar. Teži čelični skelet sa I profilima (stubovi i grede) nije posebno modelovan.

### Čelični skelet sa I profilima (IPE / HEA) i slojevi redom

Pored lake LSF konstrukcije, spoljni i noseći zidovi mogu biti **čelični skelet od I profila** (sistem „Čelični skelet (I profili) + slojevi“; u „Konstrukcija“ za celu kuću, vrstu zida ili jedan zid). Stubovi (IPE 100 do 300 ili HEA 100 do 200) idu na razmaku 3 do 6 m, a ostalo je lista slojeva od unutra ka fasadi koju slažeš sam: gips-karton, parna brana, instalacioni vazdušni sloj, kamena vuna, ploče (OSB, cementna), spoljna izolacija, folija, ventilisani sloj, fasada (malter, fibrocement, HPL, aluminijum, lim, drvo, opeka, kamen) ili sendvič paneli. Svaki sloj ima izbor materijala, debljinu, strelice za redosled i ✕ za uklanjanje, a gotovi sastavi (ETICS, ventilisana fasada, opeka, drvo, sendvič) se biraju jednim klikom. U izračun U ne ulazi ništa iza ventilisanog sloja. Dugme „Dodaj još X cm kamene vune“ dovodi zid na U ≤ 0,30.

Raspored (`js/frame.js`, `skeletonModel`): stubovi na krajevima, priključcima zidova i uz svaki otvor, greda (IPE) iznad otvora prema rasponu, venac na vrhu zida, parapetne rigle ispod prozora, horizontalne C rigle za oblogu na ~1,2 m (2 m za sendvič panele), podnožne ploče sa ankerima i X-dijagonale u punim poljima. Pod sprata može biti **I nosači (IPE) + spregnuta betonska ploča**, a krov **I rogovi** na razmaku 1 do 2 m. Sve ulazi u predmer (profili po tipu, rigle, ankeri, svaki sloj zida u m²) i u PDF.

Napomena: pregradni zidovi ostaju laki (LSF), jer I profili nemaju smisla u pregradi. Statiku (profile, spojeve, ankere, ukrućenje) mora da odredi statičar.

**Ispuna unutar I profila.** U kartici skeleta biraš šta ide između nožica profila (kamena ili staklena vuna, EPS, PIR, vazduh i dr.), i to u više slojeva (npr. 4 cm vazduha + 12 cm vune). Poslednji red uvek popunjava ostatak visine profila, pa ispuna ne dodaje debljinu zidu. U U-vrednost ulazi sa umanjenjem od oko 13 % zbog toplotnog mosta čelika. Gotovi sastavi su tanji: oko 28 do 40 cm ukupno umesto 54 cm.
