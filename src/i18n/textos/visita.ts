// Textos de la visita guiada: la tarjeta y sus botones (Recorrido.tsx) y los 13 pasos (VisitaGuiada.tsx).
// Los nombres de situaciones, opciones y zonas que citan los pasos salen de useDatos(), no de aquí.
// En una frase en otro idioma, lo catalán va entre [ca] y [/ca]: se marca con lang="ca".
import { definir } from "../textos";

export const visita = definir({
  es: {
    paso: (n: number, total: number) => `Paso ${n} de ${total}`,
    progreso: "Progreso de la visita",
    salir: "Salir de la visita",
    atras: "Atrás",
    siguiente: "Siguiente",
    terminar: "Terminar",
    jugarLibremente: "Jugar libremente",
    hazloPorMi: "Hazlo por mí",
    pistaElegir: "Pulsa la opción resaltada o «Hazlo por mí».",
    unaSituacion: "Una situación",
    unaSituacionNueva: "una nueva situación",
    laSancion: "la sanción",
    mediar: "mediar",
    unaOpcion: "una opción",
    motivoSancion: "Sanción:",
    aJugar: "¡A jugar! Partida nueva en modo adulto",
    pasos: {
      bienvenida: {
        titulo: "Lleida Viva, paso a paso",
        texto: (residentes: string) => `Decides en la [ca]Paeria[/ca] y ${residentes} vecinos de los 15 [ca]consells de barri[/ca] lo viven, cada uno a su manera. Te enseñamos cómo funciona con una partida real.`,
        pista: "Usa «Siguiente», las flechas del teclado o pulsa Esc para salir cuando quieras.",
      },
      mapa: {
        titulo: "Esta es Lleida, en vivo",
        texto: "Calles reales y vecinos caminando según su rutina. El color de cada punto es su ánimo: verde a gusto, ámbar regular, rojo mal. Los barrios se colorean según el indicador elegido.",
        pista: "Puedes acercarte con la rueda o pellizcando.",
      },
      situacion: {
        titulo: "Algo pasa en un barrio",
        texto: (titulo: string, zona: string) => `${titulo} en ${zona}. Fíjate en el mapa: los vecinos implicados se juntan en una plaza.`,
      },
      opciones: {
        titulo: "No hay respuesta correcta",
        texto: "Cada opción dice quién gana, quién pierde y qué cambia en el barrio. Siempre hay alguien que sale perdiendo.",
      },
      sancion: {
        titulo: "Probemos a sancionar",
        texto: (opcion: string) => `Elige «${opcion}». Tiene efecto inmediato. Mira qué pasa después.`,
      },
      dispersion: {
        titulo: "El problema se mueve",
        texto: "La gente perjudicada se va al consell vecino más tranquilo (la flecha roja). Sancionar no resuelve el problema: lo cambia de sitio.",
      },
      resultado: {
        titulo: "Cada vecino lo vive distinto",
        texto: "Aquí ves cómo cambia el barrio y qué dice cada vecino afectado. Pulsa a cualquiera para ver su ficha y hablar con él o ella.",
      },
      mediacion: {
        titulo: "Segunda semana: prueba a mediar",
        texto: (zona: string, titulo: string, opcion: string) => `Ahora en ${zona}: ${titulo}. Esta vez prueba a «${opcion}».`,
      },
      calle: {
        titulo: "La calle responde",
        texto: "Con la mediación se forma un grupo mixto: vecinos y jóvenes hablan en la plaza. Este panel cuenta en tiempo real lo que pasa en la calle.",
      },
      informe: {
        titulo: "El balance de tus decisiones",
        texto: "Al final, el informe cuenta quién ha ganado y quién ha perdido con tus decisiones, qué problemas se han movido de sitio y una pregunta para pensar.",
      },
      infantil: {
        titulo: "Y visto por niñas y niños",
        texto: (pregunta: string) => `El modo infantil cuenta el barrio con personajes y palabras sencillas. ${pregunta}`,
        pista: "Elige una opción o pulsa «Hazlo por mí».",
      },
      sienten: {
        titulo: "¿Cómo se sienten?",
        texto: (opcion: string) => `Has elegido «${opcion}». Cada personaje dice cómo le afecta: casi nunca todo el mundo está contento. Sirve para debatir en clase.`,
      },
      fin: {
        titulo: "¡Ya lo tienes!",
        texto: "Ahora juega tú: 52 semanas en los 15 [ca]consells de barri[/ca]. Puedes cambiar de modo arriba y volver a ver esta visita cuando quieras.",
      },
    },
  },
  ca: {
    paso: (n, total) => `Pas ${n} de ${total}`,
    progreso: "Progrés de la visita",
    salir: "Surt de la visita",
    atras: "Enrere",
    siguiente: "Següent",
    terminar: "Acaba",
    jugarLibremente: "Jugar lliurement",
    hazloPorMi: "Fes-ho per mi",
    pistaElegir: "Prem l'opció ressaltada o «Fes-ho per mi».",
    unaSituacion: "Una situació",
    unaSituacionNueva: "una situació nova",
    laSancion: "la sanció",
    mediar: "mediar",
    unaOpcion: "una opció",
    motivoSancion: "Sanció:",
    aJugar: "A jugar! Partida nova en mode adult",
    pasos: {
      bienvenida: {
        titulo: "Lleida Viva, pas a pas",
        texto: (residentes) => `Decideixes a la Paeria i ${residentes} veïns dels 15 consells de barri ho viuen, cadascú a la seva manera. T'ensenyem com funciona amb una partida real.`,
        pista: "Fes servir «Següent», les fletxes del teclat o prem Esc per sortir quan vulguis.",
      },
      mapa: {
        titulo: "Aquesta és Lleida, en directe",
        texto: "Carrers reals i veïns que caminen segons la seva rutina. El color de cada punt és l'ànim del veí: verd a gust, ambre regular, vermell malament. Els barris es pinten segons l'indicador que triïs.",
        pista: "Pots apropar-te amb la roda del ratolí o pessigant.",
      },
      situacion: {
        titulo: "Passa alguna cosa en un barri",
        texto: (titulo, zona) => `${titulo} a ${zona}. Fixa't en el mapa: els veïns implicats s'ajunten en una plaça.`,
      },
      opciones: {
        titulo: "No hi ha resposta correcta",
        texto: "Cada opció diu qui guanya, qui perd i què canvia al barri. Sempre hi ha algú que surt perdent.",
      },
      sancion: {
        titulo: "Provem de sancionar",
        texto: (opcion) => `Tria «${opcion}». Té efecte immediat. Mira què passa després.`,
      },
      dispersion: {
        titulo: "El problema es mou",
        texto: "La gent perjudicada se'n va al consell veí més tranquil (la fletxa vermella). Sancionar no resol el problema: el canvia de lloc.",
      },
      resultado: {
        titulo: "Cada veí ho viu diferent",
        texto: "Aquí veus com canvia el barri i què diu cada veí afectat. Tria qualsevol per veure'n la fitxa i parlar-hi.",
      },
      mediacion: {
        titulo: "Segona setmana: prova de mediar",
        texto: (zona, titulo, opcion) => `Ara a ${zona}: ${titulo}. Aquesta vegada prova «${opcion}».`,
      },
      calle: {
        titulo: "El carrer respon",
        texto: "Amb la mediació es forma un grup mixt: veïns i joves parlen a la plaça. Aquest panell mostra en temps real què passa al carrer.",
      },
      informe: {
        titulo: "El balanç de les teves decisions",
        texto: "L'informe final explica qui n'ha guanyat i qui n'ha perdut amb les teves decisions, quins problemes s'han mogut de lloc i una pregunta per pensar.",
      },
      infantil: {
        titulo: "I vist per nenes i nens",
        texto: (pregunta) => `El mode infantil explica el barri amb personatges i paraules senzilles. ${pregunta}`,
        pista: "Tria una opció o prem «Fes-ho per mi».",
      },
      sienten: {
        titulo: "Com se senten?",
        texto: (opcion) => `Has triat «${opcion}». Cada personatge diu com l'afecta: gairebé mai tothom acaba content. Serveix per debatre a classe.`,
      },
      fin: {
        titulo: "Ja ho tens!",
        texto: "Ara juga tu: 52 setmanes als 15 consells de barri. Pots canviar de mode a dalt i tornar a veure aquesta visita quan vulguis.",
      },
    },
  },
  en: {
    paso: (n, total) => `Step ${n} of ${total}`,
    progreso: "Tour progress",
    salir: "Leave the tour",
    atras: "Back",
    siguiente: "Next",
    terminar: "Finish",
    jugarLibremente: "Play freely",
    hazloPorMi: "Do it for me",
    pistaElegir: "Press the highlighted option or “Do it for me”.",
    unaSituacion: "A situation",
    unaSituacionNueva: "a new situation",
    laSancion: "the penalty",
    mediar: "mediating",
    unaOpcion: "an option",
    motivoSancion: "Penalty:",
    aJugar: "Let's play! New game in adult mode",
    pasos: {
      bienvenida: {
        titulo: "Lleida Viva, step by step",
        texto: (residentes) => `You make the decisions at the [ca]Paeria[/ca], and ${residentes} residents across the 15 neighbourhood councils live with them, each in their own way. We'll show you how it works with a real game.`,
        pista: "Use “Next”, the arrow keys or press Esc to leave whenever you like.",
      },
      mapa: {
        titulo: "This is Lleida, live",
        texto: "Real streets, with residents walking their daily routine. Each dot's colour shows the resident's mood: green is happy, amber so-so, red unhappy. Neighbourhoods are coloured by the indicator you pick.",
        pista: "You can zoom in with the scroll wheel or by pinching.",
      },
      situacion: {
        titulo: "Something is happening in a neighbourhood",
        texto: (titulo, zona) => `${titulo} in ${zona}. Look at the map: the residents involved gather in one square.`,
      },
      opciones: {
        titulo: "There is no right answer",
        texto: "Each option says who comes out ahead, who loses out and what changes in the neighbourhood. Someone is always worse off.",
      },
      sancion: {
        titulo: "Let's try a penalty",
        texto: (opcion) => `Choose “${opcion}”. It takes effect straight away. See what happens next.`,
      },
      dispersion: {
        titulo: "The problem moves",
        texto: "The people affected move to the calmest neighbouring council (the red arrow). A penalty doesn't solve the problem: it just moves it somewhere else.",
      },
      resultado: {
        titulo: "Every resident experiences it differently",
        texto: "Here you can see how the neighbourhood changes and what each affected resident says. Pick any resident to see their profile and talk to them.",
      },
      mediacion: {
        titulo: "Second week: try mediating",
        texto: (zona, titulo, opcion) => `Now in ${zona}: ${titulo}. This time try “${opcion}”.`,
      },
      calle: {
        titulo: "The street responds",
        texto: "Mediation creates a mixed group: residents and young people talk in the square. This panel shows in real time what is happening on the street.",
      },
      informe: {
        titulo: "The balance of your decisions",
        texto: "The final report shows who has come out ahead and who has lost out because of your decisions, which problems have moved elsewhere, and a question to think about.",
      },
      infantil: {
        titulo: "And seen by children",
        texto: (pregunta) => `Kids' mode tells the neighbourhood's story with characters and simple words. ${pregunta}`,
        pista: "Choose an option or press “Do it for me”.",
      },
      sienten: {
        titulo: "How do they feel?",
        texto: (opcion) => `You chose “${opcion}”. Each character says how it affects them: almost never does everyone end up happy. It's a good starting point for debate in class.`,
      },
      fin: {
        titulo: "You've got it!",
        texto: "Now it's your turn: 52 weeks across the 15 neighbourhood councils. You can switch mode at the top and replay this tour whenever you like.",
      },
    },
  },
});
