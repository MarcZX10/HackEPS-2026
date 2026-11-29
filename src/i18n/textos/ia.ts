// Textos de la IA que ve la persona: el modo sin conexión (src/ia/offline.ts) y la lectura de la semana
// que se manda a la IA (src/ia/contexto.ts). Los prompts de Claude son instrucciones aparte (src/ia/prompts.ts).
// El castellano es el texto de siempre. Catalán y English siguen docs/juego/idiomas.md (glosario y nombres propios).
// Las claves cerradas del juego (postura, animo_percibido, ids) no se traducen: van en los esquemas.

import { definir } from "../textos";

export const ia = definir({
  es: {
    // Adultos
    necesidades: {
      descanso: "dormir bien", seguridad: "sentirme a salvo", social: "ver a gente",
      movilidad: "moverme sin obstáculos", entorno: "vivir en un barrio cuidado", pertenencia: "sentirme parte del barrio",
    },
    cierres: [
      "Lo que más echo en falta es {x}.",
      "Necesito {x}.",
      "Me gustaría {x}, nada más.",
      "Ojalá pudiera {x}.",
      "Solo pido {x}.",
      "Lo que de verdad me falta es {x}.",
    ],
    tendencia: {
      mejor: ["Esta semana algo ha mejorado.", "Hoy se respira mejor por aquí.", "Parece que las cosas van a mejor.", "Por fin una semana tranquila.", "Algo ha cambiado, y para bien."],
      peor: ["Esta semana ha ido a peor.", "Cada día cuesta un poco más.", "No sé cuánto más voy a aguantar así.", "Vaya semana llevo.", "Esto no mejora, la verdad."],
      igual: ["Todo sigue igual.", "Otra semana más, sin grandes cambios.", "Ni mejor ni peor, la verdad.", "Nada nuevo por aquí.", "La rutina de siempre."],
    },
    frases: {
      aFavor: [
        "Por fin alguien piensa en gente como yo.", "Esto sí se nota en el día a día.", "Mira, no me lo esperaba, pero bien hecho.",
        "Ya era hora. Ojalá dure.", "Así da gusto bajar a la calle.", "Hacía falta, y mucha.",
        "Bien pensado. Se nota que alguien ha escuchado.", "No lo arregla todo, pero ayuda.",
      ],
      enContra: [
        "Otra vez decidiendo sin contar con nosotros.", "Y a mí, ¿quién me pregunta?", "Esto lo pagaremos los de siempre.",
        "No sé quién lo ha pensado, pero no vive aquí.", "Pues nada, a aguantarse toca.", "Siempre nos toca ceder a los mismos.",
        "Así no se arreglan las cosas.", "Me siento fuera de esta decisión.",
      ],
      dividida: [
        "Ya veremos. Hay cosas buenas y cosas que no me convencen.", "Ni fu ni fa. Habrá que ver cómo acaba.",
        "Entiendo la idea, pero tengo mis dudas.", "Puede salir bien o mal; depende de cómo se haga.",
        "A mí ni me va ni me viene, pero ya veremos.",
      ],
    },
    animo: { desbordada: "desbordada", harta: "harta", expectativa: "a la expectativa", gusto: "a gusto", encantada: "encantada" },
    preocupacion: (texto: string) => `Con lo que me preocupa ${texto}…`,
    respuestaAdulto: (animo: string, necesidad: string) => `Ahora mismo estoy ${animo}. Lo que más me preocupa es ${necesidad}.`,
    // Modo infantil (8 a 12 años)
    necesidadesInfantiles: {
      descanso: "dormir bien", seguridad: "sentir calma en la calle", social: "estar con otras personas",
      movilidad: "moverme sin obstáculos", entorno: "tener un barrio limpio y bonito", pertenencia: "formar parte del barrio",
    },
    pensamientosInfantiles: {
      mejor: ["¡Hoy he podido jugar en la plaza!", "¡Qué bien, la calle está más tranquila!", "Hoy el barrio se siente más alegre."],
      peor: ["Echo de menos jugar fuera.", "Hoy el barrio no se siente tan bien.", "Ojalá todo vuelva a estar como antes."],
      igual: ["Hoy todo está como siempre.", "Un día más, sin cambios grandes.", "Ni mejor ni peor, la verdad."],
    },
    meGustaria: (x: string) => `Me gustaría ${x}.`,
    frasesInfantiles: {
      aFavor: ["¡Qué bien! Esto sí me gusta.", "¡Genial, por fin algo bueno en el barrio!", "¡Qué alegría! Así da gusto salir a la calle.", "¡Gracias! Espero que dure mucho."],
      enContra: ["Uy, esto no me gusta nada.", "Hmm, yo no lo habría elegido.", "Esto me pone un poco triste.", "¿Y a mí quién me pregunta?"],
      dividida: ["Hmm, hay cosas buenas y otras no tanto.", "Ya veremos cómo sale.", "Me gusta una parte, pero la otra no tanto."],
    },
    animoInfantil: {
      bajo: "Hoy todo me cuesta mucho.", medioBajo: "Hoy no es un buen día.", normal: "Hoy es un día normal.",
      bien: "Hoy me siento bastante bien.", genial: "¡Hoy es un día genial!",
    },
    respuestaInfantil: (animo: string, necesidad: string) => `${animo} Lo que más me gustaría es ${necesidad}.`,
    // Crónica
    indicadores: {
      convivencia: "la convivencia", satisfaccion: "la satisfacción", seguridad_dia: "la seguridad de día",
      seguridad_noche: "la seguridad de noche", inclusion: "la inclusión", actividad: "la actividad", ruido: "el ruido",
      limpieza: "la limpieza", coste: "el coste", uso_espacio: "el uso del espacio", confianza: "la confianza",
    },
    indicadoresInfantiles: {
      convivencia: "cómo nos llevamos", satisfaccion: "lo contentos que estamos", seguridad_dia: "la calma de día",
      seguridad_noche: "la calma de noche", inclusion: "la participación de todos", actividad: "la vida en la calle",
      ruido: "el ruido", limpieza: "la limpieza", coste: "el dinero", uso_espacio: "el reparto de espacios",
      confianza: "la confianza entre vecinos",
    },
    titular: (n: number, frase: string) => `Semana ${n}: preocupa ${frase}`,
    titularInfantil: (n: number, frase: string) => `Semana ${n}: el barrio se fija en ${frase}`,
    entradillaVacia: "Una semana tranquila en Lleida.",
    entradillaInfantil: "Esta semana el barrio ha estado tranquilo.",
    pista: (convivencia: number, confianza: number) => `La convivencia está en ${convivencia} y la confianza en ${confianza}.`,
    // Informe
    titulosFinal: { convivial: "Ciudad convivial", fracturada: "Ciudad fracturada", equilibrio: "Equilibrio difícil", vigilada: "Ciudad vigilada", sinFinal: "Un año en Lleida" },
    retrato: (semanas: number, convivencia: number) =>
      `Después de ${semanas} ${semanas === 1 ? "semana" : "semanas"}, la convivencia media está en ${convivencia}.`,
    porQue: (animo: number) => `Ánimo medio de ${animo}.`,
    desplazados: "Las flechas rojas del mapa marcan los problemas que se han movido de un consell a otro.",
    preguntaFinal: "¿A quién dejarías de lado la próxima vez, y por qué?",
    tituloInfantil: "Lo que ha pasado en tu barrio",
    retratoInfantil: (semanas: number, convivencia: number, confianza: number) =>
      `Después de ${semanas} ${semanas === 1 ? "semana" : "semanas"}, el barrio se ha quedado así. La convivencia está en ${convivencia} y la confianza en ${confianza}.`,
    porQueAlto: "Su ánimo ha sido de los más altos.",
    porQueBajo: "Su ánimo ha sido de los más bajos.",
    desplazadosInfantil: "Las flechas rojas del mapa enseñan qué problemas se han ido a otro barrio en vez de arreglarse.",
    preguntaFinalInfantil: "Para pensar en clase: ¿qué te gustaría cambiar en tu barrio y a quién le preguntarías primero?",
    // Lo que pasó en la semana, en frases (solo para la IA sin lo que escribe el motor)
    resumen: {
      decision: (titulo: string, texto: string) => `Decisión en ${titulo}: ${texto}`,
      activada: (nombre: string) => `Activada: ${nombre}`,
      evento: (nombre: string) => `Evento: ${nombre}`,
      regla: (nombre: string, texto: string) => `${nombre}: ${texto}`,
    },
  },

  ca: {
    necesidades: {
      descanso: "dormir bé", seguridad: "sentir-me a salvo", social: "veure gent",
      movilidad: "moure'm sense obstacles", entorno: "viure en un barri ben cuidat", pertenencia: "sentir que formo part del barri",
    },
    cierres: [
      "El que més trobo a faltar és {x}.",
      "Necessito {x}.",
      "M'agradaria {x}, res més.",
      "Ojalà pogués {x}.",
      "Només demano {x}.",
      "El que de veritat em falta és {x}.",
    ],
    tendencia: {
      mejor: ["Aquesta setmana alguna cosa ha millorat.", "Avui es respira millor per aquí.", "Sembla que les coses van a millor.", "Per fi una setmana tranquil·la.", "Alguna cosa ha canviat, i per bé."],
      peor: ["Aquesta setmana ha anat a pitjor.", "Cada dia costa una mica més.", "No sé quant més aguantaré així.", "Quina setmana porto.", "Això no millora, la veritat."],
      igual: ["Tot segueix igual.", "Una setmana més, sense grans canvis.", "Ni millor ni pitjor, la veritat.", "Res de nou per aquí.", "La rutina de sempre."],
    },
    frases: {
      aFavor: [
        "Per fi algú pensa en gent com jo.", "Això sí que es nota en el dia a dia.", "Mira, no m'ho esperava, però ben fet.",
        "Ja era hora. Que duri.", "Així dóna gust baixar al carrer.", "Feia falta, i molta.",
        "Ben pensat. Es nota que algú ha escoltat.", "No ho arregla tot, però ajuda.",
      ],
      enContra: [
        "Un altre cop decidint sense comptar amb nosaltres.", "I a mi, qui em pregunta?", "Això ho pagarem els de sempre.",
        "No sé qui ho ha pensat, però no viu aquí.", "Doncs res, toca aguantar-se.", "Sempre ens toca cedir als mateixos.",
        "Així no s'arreglen les coses.", "Em sento fora d'aquesta decisió.",
      ],
      dividida: [
        "Ja veurem. Hi ha coses bones i coses que no em convencen.", "Ni fu ni fa. Caldrà veure com acaba.",
        "Entenc la idea, però tinc els meus dubtes.", "Pot sortir bé o malament; depèn de com es faci.",
        "A mi ni em va ni em ve, però ja veurem.",
      ],
    },
    animo: { desbordada: "desbordada", harta: "farta", expectativa: "a l'expectativa", gusto: "a gust", encantada: "encantada" },
    preocupacion: (texto: string) => `Amb el que em preocupa, ${texto}…`,
    respuestaAdulto: (animo: string, necesidad: string) => `Ara mateix estic ${animo}. El que més em preocupa és ${necesidad}.`,
    necesidadesInfantiles: {
      descanso: "dormir bé", seguridad: "sentir calma pel carrer", social: "estar amb altres persones",
      movilidad: "moure'm sense obstacles", entorno: "tenir un barri net i bonic", pertenencia: "formar part del barri",
    },
    pensamientosInfantiles: {
      mejor: ["Avui he pogut jugar a la plaça!", "Quina alegria, el carrer està més tranquil!", "Avui el barri se sent més alegre."],
      peor: ["Trobo a faltar jugar fora.", "Avui el barri no se sent tan bé.", "Ojalà tot torni a ser com abans."],
      igual: ["Avui tot està com sempre.", "Un dia més, sense grans canvis.", "Ni millor ni pitjor, la veritat."],
    },
    meGustaria: (x: string) => `M'agradaria ${x}.`,
    frasesInfantiles: {
      aFavor: ["Que bé! Això sí que m'agrada.", "Genial, per fi alguna cosa bona al barri!", "Quina alegria! Així dóna gust sortir al carrer.", "Gràcies! Espero que duri molt."],
      enContra: ["Uf, això no m'agrada gens.", "Hmm, jo no ho hauria triat.", "Això em posa una mica trist.", "I a mi qui em pregunta?"],
      dividida: ["Hmm, hi ha coses bones i altres no tant.", "Ja veurem com surt.", "M'agrada una part, però l'altra no tant."],
    },
    animoInfantil: {
      bajo: "Avui tot em costa molt.", medioBajo: "Avui no és un bon dia.", normal: "Avui és un dia normal.",
      bien: "Avui em sento bastant bé.", genial: "Avui és un dia genial!",
    },
    respuestaInfantil: (animo: string, necesidad: string) => `${animo} El que més m'agradaria és ${necesidad}.`,
    indicadores: {
      convivencia: "la convivència", satisfaccion: "la satisfacció", seguridad_dia: "la seguretat de dia",
      seguridad_noche: "la seguretat de nit", inclusion: "la inclusió", actividad: "l'activitat", ruido: "el soroll",
      limpieza: "la neteja", coste: "el cost", uso_espacio: "l'ús de l'espai", confianza: "la confiança",
    },
    indicadoresInfantiles: {
      convivencia: "com ens portem", satisfaccion: "com n'estem de contents", seguridad_dia: "la calma de dia",
      seguridad_noche: "la calma de nit", inclusion: "la participació de tothom", actividad: "la vida al carrer",
      ruido: "el soroll", limpieza: "la neteja", coste: "els diners", uso_espacio: "el repartiment dels espais",
      confianza: "la confiança entre veïns",
    },
    titular: (n: number, frase: string) => `Setmana ${n}: preocupa ${frase}`,
    titularInfantil: (n: number, frase: string) => `Setmana ${n}: el barri es fixa en ${frase}`,
    entradillaVacia: "Una setmana tranquil·la a Lleida.",
    entradillaInfantil: "Aquesta setmana el barri ha estat tranquil.",
    pista: (convivencia: number, confianza: number) => `La convivència està en ${convivencia} i la confiança en ${confianza}.`,
    titulosFinal: { convivial: "Ciutat convivial", fracturada: "Ciutat fracturada", equilibrio: "Equilibri difícil", vigilada: "Ciutat vigilada", sinFinal: "Un any a Lleida" },
    retrato: (semanas: number, convivencia: number) =>
      `Després de ${semanas} ${semanas === 1 ? "setmana" : "setmanes"}, la convivència mitjana està en ${convivencia}.`,
    porQue: (animo: number) => `Ànim mitjà de ${animo}.`,
    desplazados: "Les fletxes vermelles del mapa marquen els problemes que s'han mogut d'un consell a un altre.",
    preguntaFinal: "A qui deixaries de banda la pròxima vegada, i per què?",
    tituloInfantil: "Què ha passat al teu barri",
    retratoInfantil: (semanas: number, convivencia: number, confianza: number) =>
      `Després de ${semanas} ${semanas === 1 ? "setmana" : "setmanes"}, el barri ha quedat així. La convivència està en ${convivencia} i la confiança en ${confianza}.`,
    porQueAlto: "El seu ànim ha estat dels més alts.",
    porQueBajo: "El seu ànim ha estat dels més baixos.",
    desplazadosInfantil: "Les fletxes vermelles del mapa mostren quins problemes han marxat a un altre barri en lloc d'arreglar-se.",
    preguntaFinalInfantil: "Per pensar a classe: què t'agradaria canviar del teu barri i a qui li preguntaries primer?",
    resumen: {
      decision: (titulo: string, texto: string) => `Decisió sobre ${titulo}: ${texto}`,
      activada: (nombre: string) => `Activada: ${nombre}`,
      evento: (nombre: string) => `Esdeveniment: ${nombre}`,
      regla: (nombre: string, texto: string) => `${nombre}: ${texto}`,
    },
  },

  en: {
    necesidades: {
      descanso: "a good night's sleep", seguridad: "feeling safe", social: "seeing people",
      movilidad: "getting around without obstacles", entorno: "a well-kept neighbourhood", pertenencia: "feeling part of the neighbourhood",
    },
    cierres: [
      "What I miss most is {x}.",
      "Honestly, {x} is all I want.",
      "I'd give anything for {x}.",
      "All I ask for is {x}.",
      "What I really lack is {x}.",
      "Just {x}, really.",
    ],
    tendencia: {
      mejor: ["Things have improved a bit this week.", "It feels easier to breathe around here today.", "Things seem to be getting better.", "Finally, a quiet week.", "Something has changed, and for the better."],
      peor: ["This week has got worse.", "Every day is a bit harder than the last.", "I don't know how much longer I can put up with this.", "What a week.", "It isn't getting better, to be honest."],
      igual: ["Everything is still the same.", "Another week, with no big changes.", "Neither better nor worse, to be honest.", "Nothing new around here.", "The same old routine."],
    },
    frases: {
      aFavor: [
        "Finally, someone is thinking about people like me.", "You can really tell this in everyday life.", "Well, I didn't expect that, but it's well done.",
        "About time. I hope it lasts.", "It's a pleasure to step out onto the street like this.", "It was needed, and badly.",
        "Well thought out. You can tell someone has listened.", "It doesn't fix everything, but it helps.",
      ],
      enContra: [
        "Deciding again without asking us.", "And who's asking me?", "We're the ones who always end up paying for this.",
        "I don't know who thought this up, but they don't live here.", "Well, we'll just have to put up with it.",
        "It's always the same people who have to give way.", "That's no way to fix things.", "I feel left out of this decision.",
      ],
      dividida: [
        "We'll see. There are good things and some I'm not convinced by.", "Mixed feelings. We'll have to see how it turns out.",
        "I get the idea, but I have my doubts.", "It could go well or badly; it depends how it's done.",
        "It doesn't really affect me either way, but we'll see.",
      ],
    },
    animo: { desbordada: "overwhelmed", harta: "fed up", expectativa: "waiting to see", gusto: "content", encantada: "delighted" },
    preocupacion: (texto: string) => `What worries me is ${texto}…`,
    respuestaAdulto: (animo: string, necesidad: string) => `Right now I'm ${animo}. What I need most is ${necesidad}.`,
    necesidadesInfantiles: {
      descanso: "to sleep well", seguridad: "to feel calm in the street", social: "to be with other people",
      movilidad: "to move around without obstacles", entorno: "to have a clean and pretty neighbourhood", pertenencia: "to be part of the neighbourhood",
    },
    pensamientosInfantiles: {
      mejor: ["I got to play in the square today!", "Great, the street is calmer!", "The neighbourhood feels happier today."],
      peor: ["I miss playing outside.", "The neighbourhood doesn't feel so good today.", "I wish everything could be like before."],
      igual: ["Everything is just like always today.", "One more day, with no big changes.", "Neither better nor worse, to be honest."],
    },
    meGustaria: (x: string) => `I'd like ${x}.`,
    frasesInfantiles: {
      aFavor: ["Great! I like this.", "Brilliant, finally something good in the neighbourhood!", "What a relief! It's nice to go out on the street like this.", "Thanks! I hope it lasts a long time."],
      enContra: ["Oof, I really don't like this.", "Hmm, I wouldn't have picked this.", "This makes me a bit sad.", "And who's asking me?"],
      dividida: ["Hmm, there are good things and not so good ones.", "We'll see how it turns out.", "I like one part, but not the other."],
    },
    animoInfantil: {
      bajo: "Today everything is really hard for me.", medioBajo: "Today isn't a good day.", normal: "Today is an ordinary day.",
      bien: "Today I feel pretty good.", genial: "Today is a brilliant day!",
    },
    respuestaInfantil: (animo: string, necesidad: string) => `${animo} What I'd most like is ${necesidad}.`,
    indicadores: {
      convivencia: "coexistence", satisfaccion: "satisfaction", seguridad_dia: "safety by day", seguridad_noche: "safety at night",
      inclusion: "inclusion", actividad: "activity", ruido: "noise", limpieza: "cleanliness", coste: "cost",
      uso_espacio: "use of space", confianza: "trust",
    },
    indicadoresInfantiles: {
      convivencia: "how well we get along", satisfaccion: "how happy we are", seguridad_dia: "the calm by day",
      seguridad_noche: "the calm at night", inclusion: "everyone taking part", actividad: "life on the street",
      ruido: "the noise", limpieza: "how clean it is", coste: "money", uso_espacio: "how space is shared",
      confianza: "trust between neighbours",
    },
    titular: (n: number, frase: string) => `Week ${n}: concern over ${frase}`,
    titularInfantil: (n: number, frase: string) => `Week ${n}: the neighbourhood is looking at ${frase}`,
    entradillaVacia: "A quiet week in Lleida.",
    entradillaInfantil: "The neighbourhood has been quiet this week.",
    pista: (convivencia: number, confianza: number) => `Coexistence stands at ${convivencia} and trust at ${confianza}.`,
    titulosFinal: { convivial: "A neighbourly city", fracturada: "A divided city", equilibrio: "A difficult balance", vigilada: "A watched city", sinFinal: "A year in Lleida" },
    retrato: (semanas: number, convivencia: number) =>
      `After ${semanas} ${semanas === 1 ? "week" : "weeks"}, average coexistence stands at ${convivencia}.`,
    porQue: (animo: number) => `Average mood of ${animo}.`,
    desplazados: "The red arrows on the map mark problems that have moved from one neighbourhood council to another.",
    preguntaFinal: "Who would you leave out next time, and why?",
    tituloInfantil: "What has happened in your neighbourhood",
    retratoInfantil: (semanas: number, convivencia: number, confianza: number) =>
      `After ${semanas} ${semanas === 1 ? "week" : "weeks"}, the neighbourhood has ended up like this. Coexistence is at ${convivencia} and trust at ${confianza}.`,
    porQueAlto: "Their mood has been among the highest.",
    porQueBajo: "Their mood has been among the lowest.",
    desplazadosInfantil: "The red arrows on the map show which problems have moved to another neighbourhood instead of being fixed.",
    preguntaFinalInfantil: "Something to think about in class: what would you like to change in your neighbourhood, and who would you ask first?",
    resumen: {
      decision: (titulo: string, texto: string) => `Decision on ${titulo}: ${texto}`,
      activada: (nombre: string) => `Activated: ${nombre}`,
      evento: (nombre: string) => `Event: ${nombre}`,
      regla: (nombre: string, texto: string) => `${nombre}: ${texto}`,
    },
  },
});
