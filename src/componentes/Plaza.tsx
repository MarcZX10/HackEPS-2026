"use client";
// Vista 2D de una plaza del consell elegido (PixiJS v8). En overview se muestra el Centre Històric.
// Los vecinos que pasan por la zona en la franja elegida caminan; el color indica su ánimo y su
// velocidad también (quien está peor se mueve menos). Pulsar a alguien abre su ficha.
// Arte provisional: formas simples. Sustituir por sprites CC0 (ver docs/juego/arte-y-sonido.md).

import { useEffect, useRef, useState } from "react";
import { DATOS, type Franja } from "@/motor";
import { usePartida } from "@/estado/partida";
import { COLOR_CONSELL, nombreZona } from "@/lib/consells";
import { Tarjeta } from "./ui";

const FRANJAS: Franja[] = ["manana", "tarde", "noche", "madrugada"];
const NOMBRE_FRANJA: Record<Franja, string> = { manana: "🌅 Mañana", tarde: "🌇 Tarde", noche: "🌙 Noche", madrugada: "🌌 Madrugada" };
const CIELO: Record<Franja, number> = { manana: 0xeadfc8, tarde: 0xe6c99c, noche: 0x343f58, madrugada: 0x1f2535 };
const SUELO: Record<Franja, number> = { manana: 0xd9c8a5, tarde: 0xd2b98d, noche: 0x56607a, madrugada: 0x3b4357 };
const W = 720, H = 380;

const colorAnimo = (a: number) => (a < 35 ? 0xc8463d : a < 55 ? 0xd29a22 : 0x4f9a3a);
const hex = (c: string) => parseInt(c.replace("#", ""), 16);

export function Plaza() {
  const caja = useRef<HTMLDivElement>(null);
  const [franja, setFranja] = useState<Franja>("tarde");
  const estado = usePartida((p) => p.estado);
  const zonaSel = usePartida((p) => p.zona);
  const pensamientos = usePartida((p) => p.pensamientos);
  const elegirVecino = usePartida((p) => p.elegirVecino);
  const zona = zonaSel ?? "Z01";
  const presentes = DATOS.vecinos.filter((v) => v.rutina.some((r) => r.zona === zona && r.franja === franja));
  const clave = presentes.map((v) => `${v.id}:${estado.vecinos[v.id].animo}:${pensamientos[v.id]?.emoji ?? ""}`).join("|");

  useEffect(() => {
    let destruida = false;
    let app: import("pixi.js").Application | null = null;
    (async () => {
      const PIXI = await import("pixi.js");
      const a = new PIXI.Application();
      await a.init({ width: W, height: H, background: CIELO[franja], antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
      if (destruida) { a.destroy(true); return; }
      app = a;
      caja.current?.replaceChildren(a.canvas);
      Object.assign(a.canvas.style, { width: "100%", height: "100%", display: "block" });
      a.canvas.setAttribute("aria-hidden", "true");

      const noche = franja === "noche" || franja === "madrugada";
      const g = new PIXI.Graphics();
      // Suelo y borde con el color del consell.
      g.roundRect(30, 30, W - 60, H - 60, 28).fill(SUELO[franja]).stroke({ width: 6, color: hex(COLOR_CONSELL[zona]), alpha: 0.8 });
      // Baldosas.
      for (let x = 60; x < W - 60; x += 40) g.moveTo(x, 40).lineTo(x, H - 40).stroke({ width: 1, color: 0xffffff, alpha: 0.07 });
      // Fuente central.
      g.circle(W / 2, H / 2, 38).fill(noche ? 0x445069 : 0xc7b38a).circle(W / 2, H / 2, 26).fill(noche ? 0x2f6b8f : 0x7fb6d6);
      // Árboles, bancos y farolas.
      for (const [x, y] of [[110, 95], [W - 110, 95], [110, H - 95], [W - 110, H - 95]]) g.circle(x + 4, y + 6, 30).fill({ color: 0x000000, alpha: 0.12 }).circle(x, y, 30).fill(0x4f7d3a).circle(x - 8, y - 8, 12).fill({ color: 0xffffff, alpha: 0.08 });
      for (const [x, y] of [[260, 72], [W - 260, 72], [260, H - 72], [W - 260, H - 72]]) g.roundRect(x - 26, y - 6, 52, 12, 4).fill(0x7a5b3a);
      for (const [x, y] of [[70, H / 2], [W - 70, H / 2], [W / 2, 56]]) {
        g.circle(x, y, 5).fill(0x2b2622);
        if (noche) g.circle(x, y, 56).fill({ color: 0xffe9a8, alpha: 0.16 });
      }
      a.stage.addChild(g);

      const caminantes = presentes.map((v, i) => {
        const c = new PIXI.Container();
        const animo = estado.vecinos[v.id].animo;
        const sombra = new PIXI.Graphics().ellipse(0, 14, 12, 4).fill({ color: 0x000000, alpha: 0.2 });
        const cuerpo = new PIXI.Graphics().circle(0, 0, 14).fill(colorAnimo(animo)).stroke({ width: 3, color: hex(COLOR_CONSELL[v.zona_casa]) });
        const inicial = new PIXI.Text({ text: v.nombre[0], style: { fontSize: 13, fill: 0xffffff, fontWeight: "700" } });
        inicial.anchor.set(0.5);
        const emoji = new PIXI.Text({ text: pensamientos[v.id]?.emoji ?? "", style: { fontSize: 16 } });
        emoji.anchor.set(0.5);
        emoji.y = -26;
        const nombre = new PIXI.Text({ text: v.nombre.split(" ")[0], style: { fontSize: 11, fill: noche ? 0xf1ebe3 : 0x26211d, fontWeight: "600" } });
        nombre.anchor.set(0.5);
        nombre.y = 26;
        nombre.alpha = 0;
        c.addChild(sombra, cuerpo, inicial, emoji, nombre);
        c.x = 90 + ((i * 113) % (W - 180));
        c.y = 90 + ((i * 67) % (H - 180));
        c.eventMode = "static";
        c.cursor = "pointer";
        c.on("pointerover", () => { nombre.alpha = 1; c.scale.set(1.15); });
        c.on("pointerout", () => { nombre.alpha = 0; c.scale.set(1); });
        c.on("pointertap", () => elegirVecino(v.id));
        a.stage.addChild(c);
        const velocidad = 0.25 + animo / 110;
        return { c, dx: Math.cos(i * 1.7 + 0.3) * velocidad, dy: Math.sin(i * 2.3 + 0.7) * velocidad, fase: i };
      });

      let t = 0;
      a.ticker.add((tk) => {
        t += tk.deltaTime;
        for (const w of caminantes) {
          w.c.x += w.dx * tk.deltaTime;
          w.c.y += w.dy * tk.deltaTime + Math.sin((t + w.fase * 10) / 6) * 0.15; // pequeño balanceo al andar
          if (w.c.x < 70 || w.c.x > W - 70) w.dx *= -1;
          if (w.c.y < 70 || w.c.y > H - 70) w.dy *= -1;
          // Esquivar la fuente.
          const fx = w.c.x - W / 2, fy = w.c.y - H / 2;
          if (fx * fx + fy * fy < 55 * 55) { w.dx = Math.sign(fx) * Math.abs(w.dx); w.dy = Math.sign(fy) * Math.abs(w.dy); }
        }
      });
    })();
    return () => { destruida = true; app?.destroy(true); };
  }, [franja, zona, clave]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Tarjeta titulo={`Una plaza de ${zonaSel ? nombreZona(zona) : "Centre Històric"}`} icono="⛲" color={COLOR_CONSELL[zona]}
      acciones={
        <div className="flex gap-1 overflow-x-auto sin-barra" role="group" aria-label="Franja del día">
          {FRANJAS.map((f) => (
            <button key={f} onClick={() => setFranja(f)} aria-pressed={franja === f}
              className={`text-xs rounded-full px-2.5 py-1 border whitespace-nowrap ${franja === f ? "bg-tinta text-[var(--papel)] border-tinta" : "border-borde hover:bg-[var(--hundido)]"}`}>{NOMBRE_FRANJA[f]}</button>
          ))}
        </div>
      }>
      <div ref={caja} className="rounded-xl overflow-hidden bg-[var(--hundido)]" style={{ aspectRatio: `${W}/${H}` }} />
      <div className="mt-2 flex flex-wrap gap-1">
        {presentes.length === 0 && <span className="text-xs text-suave">A esta hora no pasa nadie por aquí. Prueba otra franja.</span>}
        {presentes.map((v) => (
          <button key={v.id} onClick={() => elegirVecino(v.id)} className="text-xs rounded-full border border-borde px-2 py-0.5 hover:bg-[var(--hundido)]">
            {pensamientos[v.id]?.emoji ?? "•"} {v.nombre.split(" ")[0]}
          </button>
        ))}
      </div>
    </Tarjeta>
  );
}
