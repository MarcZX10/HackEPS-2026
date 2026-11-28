"use client";

import { useState } from "react";
import { DATOS, mantenimientoTotal, puedeActivar } from "@/motor";
import { usePartida } from "@/estado/partida";

const AMBITOS = [...new Set(DATOS.acciones.map((a) => a.ambito))];

export function Acciones() {
  const { estado, activar, desactivar, zona } = usePartida();
  const [ambito, setAmbito] = useState(AMBITOS[0]);
  return (
    <section className="tarjeta p-3" aria-label="Políticas municipales">
      <div className="flex justify-between items-center mb-2">
        <h2 className="font-semibold">Políticas</h2>
        <span className="text-sm">Presupuesto <strong>{Math.round(estado.presupuesto)}</strong> · mantenimiento {mantenimientoTotal(estado, DATOS)}/sem.</span>
      </div>
      <div className="flex flex-wrap gap-1 mb-2">
        {AMBITOS.map((a) => (
          <button key={a} onClick={() => setAmbito(a)} aria-pressed={ambito === a}
            className={`text-xs rounded-full px-2 py-0.5 border ${ambito === a ? "bg-tinta text-white border-tinta" : "border-borde"}`}>
            {a.replace("_", " ")}
          </button>
        ))}
      </div>
      <ul className="space-y-1 max-h-72 overflow-auto">
        {DATOS.acciones.filter((a) => a.ambito === ambito).map((a) => {
          const activa = estado.activas.find((x) => x.id === a.id);
          const ok = puedeActivar(estado, DATOS, a.id);
          return (
            <li key={a.id} className="border border-borde rounded p-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="font-medium">{a.nombre} {a.real && <span className="text-[10px] bg-verde text-white rounded px-1" title="Acción real del Pacte 2026">Pacte</span>}</span>
                {activa ? (
                  <button onClick={() => desactivar(a.id)} className="text-xs underline">Retirar</button>
                ) : (
                  <button onClick={() => activar(a.id)} disabled={!ok.ok} title={ok.motivo} className="text-xs rounded bg-acento text-white px-2 disabled:opacity-40">
                    Activar{a.alcance === "zona" ? (zona ? " aquí" : " (zona más tensa)") : ""}
                  </button>
                )}
              </div>
              <p className="text-xs text-suave">{a.descripcion}</p>
              <p className="text-[11px] text-suave">Coste {a.coste} · mantenimiento {a.coste_mantenimiento} · {a.duracion}{!ok.ok && !activa ? ` · ${ok.motivo}` : ""}</p>
              <details className="text-[11px]"><summary className="cursor-pointer">Qué puede salir mal</summary>{a.efectos_secundarios}</details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
