# Lleida Viva

> Un any de convivència als carrers de Lleida. Tu decideixes; el barri respon.

## Què ens va inspirar

Tots dos som de Lleida i hem passat moltes tardes d'estiu esperant l'autobús a l'avinguda de Blondel, sota un sol que no perdona i sense ni un pam d'ombra. Un dia, a la parada, una senyora gran va dir en veu alta que «algú hauria de posar arbres aquí». Un conductor que buscava aparcament li va contestar que, si treien places, on aparcaria ell. Tots dos tenien raó. Aquella conversa de trenta segons és, de fet, el primer escenari del joc: *Esperar el bus al sol*.

Quan vam llegir el repte de l'Ajuntament, una frase ens va fer clic: **«Una mateixa decisió no afecta tothom de la mateixa manera.»** Ens hi vam reconèixer de seguida. A la ciutat, la terrassa que dona vida a una plaça és el soroll que no deixa dormir el veí del primer pis; el carrer il·luminat que fa sentir segura una noia que torna de nit és el lloc on els joves ja no poden quedar. El repte no demanava trobar la resposta correcta, sinó **entendre que conviure és triar i assumir-ne les conseqüències**.

Vam descartar de seguida fer un qüestionari sobre normes de civisme. El repte mateix ho deia: res de trivials. Volíem que qui jugués sentís el pes d'una decisió com el sent qui governa una ciutat: amb un pressupost que no arriba a tot, amb gent concreta que se'n ressent i amb problemes que, quan els treus d'una plaça, reapareixen a la del costat.

## Què és

**Lleida Viva** és un joc web en què governes la convivència de Lleida durant un any, setmana a setmana (52 setmanes).

- **La ciutat en viu.** Un mapa real de Lleida (carrers d'OpenStreetMap, el Segre i els 15 consells de barri) per on caminen els veïns. Cada punt és una persona amb nom, perfil, personalitat i estat d'ànim, i el seu color canvia segons com li va: verd, ambre o vermell.
- **Una situació cada setmana.** Botellots, terrasses, patinets, parcs a les fosques, parades sense ombra... Cada opció mostra qui hi guanya i qui hi perd abans de triar-la. No n'hi ha cap de perfecta.
- **1.240 veïns amb fitxa pròpia.** Quaranta protagonistes amb història escrita a mà i 1.200 residents generats amb les mateixes fórmules. Pots obrir la fitxa de qualsevol i veure què necessita i què pensa.
- **Conseqüències que es mouen.** Les decisions tenen efectes immediats i diferits, se saturen si les repeteixes i poden desplaçar el problema a un consell veí.
- **Mode infantil.** El mateix barri vist per nenes i nens de 8 a 12 anys, amb sis personatges i un llenguatge pensat per a ells.
- **Visita guiada.** Tretze passos que ensenyen el joc en pocs minuts, amb un botó «Fes-ho per mi».

## Com l'hem construït

### Un motor que decideix i una IA que explica

La decisió d'arquitectura més important va ser separar **qui calcula** de **qui explica**:

- El **motor** és TypeScript pur i determinista (amb un generador pseudoaleatori amb llavor, *mulberry32*). La mateixa partida amb la mateixa llavor dona sempre el mateix resultat, i és el motor qui decideix tots els números.
- La **IA** (Claude, d'Anthropic) dona veu al que passa: les reaccions dels veïns, la crònica setmanal de *La Veu del Barri*, l'informe final i les converses amb els veïns protagonistes. Les respostes es validen amb esquemes Zod i passen per un filtre abans d'arribar a la pantalla.

Ho vam fer així perquè un joc sobre decisions públiques ha de ser **just i reproduïble**: si la IA pogués moure els indicadors, dues persones que prenen la mateixa decisió podrien obtenir resultats diferents, i el joc deixaria d'ensenyar res. La IA hi aporta el que els números no saben dir: que la Núria, de 85 anys, ja no baixa a la plaça perquè els patinets li fan por. Si no hi ha connexió, un mode sense IA genera textos automàtics i el joc segueix funcionant.

### Com «sent» un veí

Cada veí té necessitats (descans, seguretat, vida social, entorn, pertinença...) que surten dels indicadors dels llocs per on passa la seva rutina, ajustades pels seus trets de personalitat. El seu ànim és una mitjana ponderada d'aquestes necessitats, més la memòria de les decisions que l'han afectat, més un petit contagi de la gent amb qui es relaciona:

$$
a_v = \operatorname{clip}_{[0,100]}\Big(\sum_i w_i\, n_{v,i} \;+\; m_v \;+\; c_v\Big)
$$

Quan una decisió afecta el perfil d'un veí, la seva memòria canvia:

$$
\Delta m_v = p \cdot f_{\text{zona}} \cdot \lambda^{[\,p<0\,]} \cdot r_v, \qquad \lambda = 2
$$

on $p$ és l'efecte de la decisió, $f_{\text{zona}}$ val 1 si el veí viu o passa per aquell consell i 0,5 si no, i $r_v$ depèn de la seva paciència (per a les pèrdues) o de la seva confiança en les institucions (per als guanys). El factor $\lambda = 2$ és l'**aversió a la pèrdua**: inspirats en Tversky i Kahneman (que van mesurar $\lambda \approx 2{,}25$), una mala notícia pesa el doble que una de bona.

La memòria s'esvaeix setmana a setmana, $m_{t+1} = 0{,}8\, m_t$, de manera que una decisió perd la meitat del seu pes en

$$
t_{1/2} = \frac{\ln 0{,}5}{\ln 0{,}8} \approx 3{,}1 \text{ setmanes.}
$$

I si repeteixes la mateixa mena de mesura al mateix consell, cada vegada fa menys efecte:

$$
\text{factor} = \frac{1}{1 + 0{,}5\,n},
$$

on $n$ és el nombre de vegades que l'has fet servir a les últimes sis setmanes. Sancionar una vegada funciona; sancionar cada setmana, gairebé no.

### Les dades

El repte no donava cap conjunt de dades, així que vam construir el nostre amb una regla: **no inventar res de Lleida que es presenti com a real**. El mapa ve d'OpenStreetMap. Com que no vam trobar els límits oficials dels consells de barri publicats amb geometria, els vam aproximar amb un diagrama de Voronoi i ho indiquem a la pantalla («límits aproximats»). La població de cada consell es reparteix segons els metres de carrer residencial, perquè no hi ha xifres públiques per consell. Les situacions són versemblants, no mesurades, i ho marquem així a les dades.

Tot el contingut del joc (15 consells, 17 perfils, 104 situacions per a adults i 24 per a infants, 60 polítiques, 35 esdeveniments i 40 regles) viu en fitxers JSON amb un validador que comprova cada referència.

### La pila

Next.js 16 i React 19, TypeScript, Tailwind CSS 4, Zustand per a l'estat, d3 per a la geografia i el zoom, i un `<canvas>` propi per al mapa. Vitest per als 258 tests del motor i de la lògica, i vuit guions de Playwright que recorren la web com ho faria una persona: la visita guiada, una partida sencera de 52 setmanes, el mode infantil, el teclat i cinc amplades de pantalla en mode clar i fosc.

També ens hem fet la nostra pròpia marca: la Seu Vella dalt del turó, el Segre als seus peus i tres personetes amb els colors d'ànim del mapa.

## Els reptes que ens hem trobat

**1.200 persones caminant sense que la pàgina s'encalli.** La primera versió del mapa pintava cada carrer i cada persona a cada fotograma. Vam passar a capes en memòria cau: el mapa fix es dibuixa una sola vegada, els noms de carrer van en una capa a part per sobre de la gent, i durant el zoom reaprofitem la imatge escalada. A la visita guiada vam passar de 13–17 fotogrames llargs per pas a entre 0 i 3.

**«Les meves decisions no es noten».** En provar el joc, la sensació era que tot canviava poc. Tenien raó: els pesos eren massa tous. D'aquí ve l'aversió a la pèrdua i que tots els 1.240 veïns tinguin memòria de les decisions. Vam escriure un guió per mesurar l'impacte de cada opció i comprovar que ara sí que es nota.

**Que la IA sumi i no decori.** El repte demanava una IA real, no decorativa. El risc era el contrari: que la IA prengués el control i el joc deixés de ser just. La separació entre motor i narració ens va costar diverses iteracions, i hem hagut de controlar que els textos siguin coherents amb el que ha passat (un veí que ha sortit perdent no pot donar les gràcies) i que les respostes que arriben tard no es colin en una altra setmana.

**Dades que no existeixen.** Els límits oficials dels consells no els vam trobar publicats amb geometria i L'Horta no té carrers residencials a les dades. Cada forat l'hem omplert amb una estimació explicada, mai amb una xifra inventada.

**Que ho pugui fer servir tothom.** Vam passar una auditoria d'accessibilitat, disseny i textos que va trobar 122 problemes: colors de barri amb poc contrast, un mapa que només es podia fer servir amb el ratolí, una fitxa que no gestionava el focus... Ara el joc es pot jugar sencer amb el teclat, té un panell de configuració (tema clar, fosc o del sistema, text gran, moviment reduït) i una regió d'avisos per a lectors de pantalla.

**Parlar a infants sense infantilitzar.** El mode infantil no és el mode adult amb lletra més grossa: té situacions pròpies, sense pressupost ni xat, i textos que parlen de com se sent cadascú, no de polítiques.

## Què hem après

- **Que conviure és un problema d'equilibris, no d'optimització.** Hem jugat centenars de setmanes de proves i no hem trobat cap estratègia que deixi tothom content. Ni n'hi ha d'haver.
- **Que la psicologia importa tant com el codi.** Un mateix $-2$ i $+2$ no es viuen igual, i el joc no es va entendre fins que no ho va reflectir.
- **Que la IA és més útil quan té límits clars.** Donar-li veu i no vot ens va permetre aprofitar el que fa bé (explicar, posar cara) sense perdre el control del que ha de ser exacte.
- **Que la documentació és part del producte.** Hem mantingut una documentació on es pot seguir tot el projecte, i ens ha estalviat més d'una discussió.
- **A rendir el navegador:** capes de canvas, `requestIdleCallback`, escriptura directa al DOM a les animacions i mesurar abans d'optimitzar.

## I ara què

Ens agradaria provar-lo amb alumnes reals i amb docents, traduir-lo al català (ara és en castellà), i que, si l'Ajuntament publica els límits oficials dels consells, el mapa els faci servir. Sobretot, ens agradaria que algú que hi jugui, la propera vegada que esperi l'autobús al sol a l'avinguda de Blondel, pensi també en el conductor que busca aparcament.

*XI14: David i Jan.*
