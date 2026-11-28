"use client";
// Vista 2D de una plaza del Centre Històric (PixiJS v8). Los vecinos que pasan por Z01 en la franja
// actual caminan por la plaza; el color indica su ánimo. Pulsar a uno abre su ficha.
// Arte provisional: círculos y formas simples. Sustituir por sprites CC0 (ver docs/juego/arte-y-sonido.md).

import { useEffect, useRef, useState } from "react";
import { DATOS, type Franja } from "@/motor";
import { usePartida } from "@/estado/partida";

const FRANJAS: Franja[] = ["manana", "tarde", "noche", "madrugada"];
const NOMBRE_FRANJA: Record<Franja, string> = { manana: "Mañana", tarde: "Tarde", noche: "Noche", madrugada: "Madrugada" };
const FONDO: Record<Franja, number> = { manana: 0xe9dcc4, tarde: 0xe2c9a0, noche: 0x3a4660, madrugada: 0x232a3b };
const ZONA = "Z01";
const W = 640, H = 360;

function colorAnimo(a: number): number {
  return a < 35 ? 0xb3261e : a < 60 ? 0xc98a1b : 0x4f7d3a;
}

export function Plaza() {
  const caja = useRef<HTMLDivElement>(null);
  const [franja, setFranja] = useState<Franja>("tarde");
  const estado = usePartida((p) => p.estado);
  const pensamientos = usePartida((p) => p.pensamientos);
  const elegirVecino = usePartida((p) => p.elegirVecino);
  const presentes = DATOS.vecinos.filter((v) => v.rutina.some((r) => r.zona === ZONA && r.franja === franja));

  useEffect(() => {
    let destruida = false;
    let app: import("pixi.js").Application | null = null;
    (async () => {
      const PIXI = await import("pixi.js");
      const a = new PIXI.Application();
      await a.init({ width: W, height: H, background: FONDO[franja], antialias: true });
      if (destruida) { a.destroy(true); return; }
      app = a;
      caja.current?.replaceChildren(a.canvas);
      a.canvas.style.width = "100%";
      a.canvas.style.height = "auto";
      a.canvas.setAttribute("aria-hidden", "true");

      // Escenario: plaza, bancos, árboles, farolas (formas simples).
      const g = new PIXI.Graphics();
      g.roundRect(40, 40, W - 80, H - 80, 24).fill(franja === "noche" || franja === "madrugada" ? 0x58627a : 0xd8c7a6);
      for (const [x, y] of [[120, 90], [520, 90], [120, 270], [520, 270]]) g.circle(x, y, 26).fill(0x4f7d3a);
      for (const [x, y] of [[250, 70], [390, 70], [250, 290], [390, 290]]) g.rect(x - 22, y - 5, 44, 10).fill(0x7a5b3a);
      if (franja === "noche" || franja === "madrugada") for (const [x, y] of [[80, 180], [560, 180], [320, 60]]) g.circle(x, y, 40).fill({ color: 0xffe9a8, alpha: 0.18 });
      a.stage.addChild(g);

      const caminantes = presentes.map((v, i) => {
        const c = new PIXI.Container();
        const animo = estado.vecinos[v.id].animo;
        const cuerpo = new PIXI.Graphics().circle(0, 0, 13).fill(colorAnimo(animo)).stroke({ width: 2, color: 0xfffdf8 });
        const inicial = new PIXI.Text({ text: v.nombre[0], style: { fontSize: 13, fill: 0xffffff, fontWeight: "700" } });
        inicial.anchor.set(0.5);
        const emoji = new PIXI.Text({ text: pensamientos[v.id]?.emoji ?? "", style: { fontSize: 16 } });
        emoji.anchor.set(0.5);
        emoji.y = -24;
        c.addChild(cuerpo, inicial, emoji);
        c.x = 80 + ((i * 97) % (W - 160));
        c.y = 80 + ((i * 53) % (H - 160));
        c.eventMode = "static";
        c.cursor = "pointer";
        c.on("pointertap", () => elegirVecino(v.id));
        a.stage.addChild(c);
        // Los que están peor se mueven menos: el ánimo se ve también en el ritmo.
        const velocidad = 0.3 + animo / 120;
        return { c, dx: Math.cos(i * 1.7) * velocidad, dy: Math.sin(i * 2.3) * velocidad };
      });

      a.ticker.add((t) => {
        for (const w of caminantes) {
          w.c.x += w.dx * t.deltaTime;
          w.c.y += w.dy * t.deltaTime;
          if (w.c.x < 60 || w.c.x > W - 60) w.dx *= -1;
          if (w.c.y < 60 || w.c.y > H - 60) w.dy *= -1;
        }
      });
    })();
    return () => { destruida = true; app?.destroy(true); };
  }, [franja, estado, pensamientos, presentes.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="tarjeta p-3" aria-label="Plaza del Centre Històric">
      <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
        <h2 className="font-semibold">Una plaza del Centre Històric</h2>
        <div className="flex gap-1" role="group" aria-label="Franja del día">
          {FRANJAS.map((f) => (
            <button key={f} onClick={() => setFranja(f)} aria-pressed={franja === f}
              className={`text-xs rounded px-2 py-0.5 border ${franja === f ? "bg-tinta text-white border-tinta" : "border-borde"}`}>{NOMBRE_FRANJA[f]}</button>
          ))}
        </div>
      </div>
      <div ref={caja} className="rounded-lg overflow-hidden" style={{ aspectRatio: `${W}/${H}` }} />
      <p className="text-xs text-suave mt-1">
        {presentes.length ? `En la plaza: ${presentes.map((v) => v.nombre.split(" ")[0]).join(", ")}.` : "Ahora no pasa nadie por aquí."} Pulsa a alguien para ver su ficha.
      </p>
    </section>
  );
}
