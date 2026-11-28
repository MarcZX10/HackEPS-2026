// Intérprete del campo si_expr de docs/datos/reglas.json.
//
// Gramática:
//   expr    := or
//   or      := and ("||" and)*
//   and     := unario ("&&" unario)*
//   unario  := "!" unario | comp
//   comp    := valor (("<"|"<="|">"|">="|"=="|"!=") valor)?
//   valor   := numero | ident ("." ident)* ("(" args ")")? | "(" expr ")"
//   args    := arg ("," arg)*      arg := ident "=" valor | valor
//
// Variables: zona.<indicador>, zona.id, global.<indicador>, global.mantenimiento_total, turnos.
// Funciones: accion.activa(Axxx), evento.activo(Exxx), historial.tipo(t, ultimos=N),
//            historial.accion_repetida(ultimos=N), historial.zonas(Axxx).
// Un identificador suelto (Z13, A021, sancion) se evalúa como texto.

export type Valor = number | string | boolean;

export interface Contexto {
  variable(ruta: string[]): Valor;
  funcion(nombre: string, args: Valor[], nombrados: Record<string, Valor>): Valor;
}

type Token = { t: "num" | "id" | "op" | "par"; v: string };

function tokenizar(src: string): Token[] {
  const tokens: Token[] = [];
  const re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(&&|\|\||<=|>=|==|!=|[<>!=,.])|([()]))/y;
  let m: RegExpExecArray | null;
  re.lastIndex = 0;
  while (re.lastIndex < src.length) {
    if (/^\s*$/.test(src.slice(re.lastIndex))) break;
    m = re.exec(src);
    if (!m) throw new Error(`si_expr no válido cerca de «${src.slice(re.lastIndex)}»`);
    if (m[1]) tokens.push({ t: "num", v: m[1] });
    else if (m[2]) tokens.push({ t: "id", v: m[2] });
    else if (m[3]) tokens.push({ t: "op", v: m[3] });
    else if (m[4]) tokens.push({ t: "par", v: m[4] });
  }
  return tokens;
}

export type Nodo =
  | { k: "lit"; v: Valor }
  | { k: "var"; ruta: string[] }
  | { k: "fn"; nombre: string; args: Nodo[]; nombrados: Record<string, Nodo> }
  | { k: "no"; a: Nodo }
  | { k: "bin"; op: string; a: Nodo; b: Nodo };

export function analizar(src: string): Nodo {
  const tk = tokenizar(src);
  let i = 0;
  const ver = () => tk[i];
  const tomar = (v?: string) => {
    const x = tk[i];
    if (!x || (v !== undefined && x.v !== v)) throw new Error(`Se esperaba «${v}» en «${src}»`);
    i++;
    return x;
  };

  const expr = (): Nodo => or();
  const or = (): Nodo => {
    let a = and();
    while (ver()?.v === "||") { tomar(); a = { k: "bin", op: "||", a, b: and() }; }
    return a;
  };
  const and = (): Nodo => {
    let a = unario();
    while (ver()?.v === "&&") { tomar(); a = { k: "bin", op: "&&", a, b: unario() }; }
    return a;
  };
  const unario = (): Nodo => {
    if (ver()?.v === "!") { tomar(); return { k: "no", a: unario() }; }
    return comp();
  };
  const comp = (): Nodo => {
    const a = valor();
    const op = ver();
    if (op && op.t === "op" && ["<", "<=", ">", ">=", "==", "!="].includes(op.v)) {
      tomar();
      return { k: "bin", op: op.v, a, b: valor() };
    }
    return a;
  };
  const valor = (): Nodo => {
    const x = ver();
    if (!x) throw new Error(`Expresión incompleta: «${src}»`);
    if (x.t === "num") { tomar(); return { k: "lit", v: Number(x.v) }; }
    if (x.v === "(") { tomar("("); const e = expr(); tomar(")"); return e; }
    if (x.t === "id") {
      const ruta = [tomar().v];
      while (ver()?.v === ".") { tomar("."); ruta.push(tomar().v); }
      if (ver()?.v === "(") {
        tomar("(");
        const args: Nodo[] = [];
        const nombrados: Record<string, Nodo> = {};
        while (ver() && ver().v !== ")") {
          if (ver().t === "id" && tk[i + 1]?.v === "=") {
            const n = tomar().v; tomar("="); nombrados[n] = valor();
          } else args.push(valor());
          if (ver()?.v === ",") tomar(",");
        }
        tomar(")");
        return { k: "fn", nombre: ruta.join("."), args, nombrados };
      }
      return { k: "var", ruta };
    }
    throw new Error(`Token inesperado «${x.v}» en «${src}»`);
  };

  const n = expr();
  if (i < tk.length) throw new Error(`Sobra «${tk[i].v}» en «${src}»`);
  return n;
}

export function evaluar(n: Nodo, ctx: Contexto): Valor {
  switch (n.k) {
    case "lit":
      return n.v;
    case "var":
      // Identificador suelto sin punto: texto (Z13, sancion), salvo "turnos".
      if (n.ruta.length === 1 && n.ruta[0] !== "turnos") return n.ruta[0];
      return ctx.variable(n.ruta);
    case "fn": {
      // Argumentos identificador sueltos se pasan como texto.
      const args = n.args.map((a) => evaluar(a, ctx));
      const nombrados: Record<string, Valor> = {};
      for (const [k, v] of Object.entries(n.nombrados)) nombrados[k] = evaluar(v, ctx);
      return ctx.funcion(n.nombre, args, nombrados);
    }
    case "no":
      return !evaluar(n.a, ctx);
    case "bin": {
      if (n.op === "&&") return Boolean(evaluar(n.a, ctx)) && Boolean(evaluar(n.b, ctx));
      if (n.op === "||") return Boolean(evaluar(n.a, ctx)) || Boolean(evaluar(n.b, ctx));
      const a = evaluar(n.a, ctx);
      const b = evaluar(n.b, ctx);
      switch (n.op) {
        case "<": return Number(a) < Number(b);
        case "<=": return Number(a) <= Number(b);
        case ">": return Number(a) > Number(b);
        case ">=": return Number(a) >= Number(b);
        case "==": return String(a) === String(b);
        case "!=": return String(a) !== String(b);
      }
    }
  }
  throw new Error("Nodo desconocido");
}

/** ¿Usa la expresión variables de zona? Entonces la regla se evalúa zona por zona. */
export function usaZona(n: Nodo): boolean {
  switch (n.k) {
    case "var": return n.ruta[0] === "zona" && n.ruta.length > 1;
    case "fn": return n.args.some(usaZona) || Object.values(n.nombrados).some(usaZona);
    case "no": return usaZona(n.a);
    case "bin": return usaZona(n.a) || usaZona(n.b);
    default: return false;
  }
}

/**
 * Separa la condición «turnos >= N» del resto. Devuelve el resto de la expresión y N
 * (0 si no hay). «turnos >= N» significa: el resto se cumple N turnos seguidos.
 */
export function separarTurnos(n: Nodo): { resto: Nodo | null; minimo: number } {
  if (n.k === "bin" && n.op === ">=" && n.a.k === "var" && n.a.ruta[0] === "turnos" && n.b.k === "lit") {
    return { resto: null, minimo: Number(n.b.v) };
  }
  if (n.k === "bin" && n.op === "&&") {
    const a = separarTurnos(n.a);
    const b = separarTurnos(n.b);
    const minimo = Math.max(a.minimo, b.minimo);
    const resto = a.resto && b.resto ? { k: "bin" as const, op: "&&", a: a.resto, b: b.resto } : a.resto ?? b.resto;
    return { resto, minimo };
  }
  return { resto: n, minimo: 0 };
}
