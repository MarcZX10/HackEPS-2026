"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { DATOS, satisfaccionPerfiles } from "@/motor";
import { usePartida } from "@/estado/partida";

const LINEAS = [
  { id: "convivencia", color: "#4f7d3a" },
  { id: "ruido", color: "#b3261e" },
  { id: "seguridad_noche", color: "#3b5b8c" },
  { id: "inclusion", color: "#c98a1b" },
  { id: "confianza", color: "#7a4f8c" },
];

export function SatisfaccionPerfiles() {
  const estado = usePartida((p) => p.estado);
  const sat = satisfaccionPerfiles(estado, DATOS);
  const datos = Object.entries(sat).map(([id, v]) => ({ id, nombre: DATOS.perfiles.find((p) => p.id === id)?.nombre ?? id, v }));
  return (
    <section className="tarjeta p-3" aria-label="Ánimo por perfil">
      <h2 className="font-semibold mb-1">Ánimo por perfil</h2>
      <div className="h-[440px]">
        <ResponsiveContainer>
          <BarChart data={datos} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} fontSize={11} />
            <YAxis type="category" dataKey="nombre" width={170} fontSize={10} interval={0} />
            <Tooltip />
            <Bar dataKey="v" name="Ánimo">
              {datos.map((d) => <Cell key={d.id} fill={d.v < 35 ? "#b3261e" : d.v < 60 ? "#c98a1b" : "#4f7d3a"} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function Evolucion() {
  const historia = usePartida((p) => p.historia);
  return (
    <section className="tarjeta p-3" aria-label="Evolución de la ciudad">
      <h2 className="font-semibold mb-1">Evolución de Lleida</h2>
      <div className="h-56">
        <ResponsiveContainer>
          <LineChart data={historia}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="semana" fontSize={11} />
            <YAxis domain={[0, 100]} fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {LINEAS.map((l) => <Line key={l.id} dataKey={l.id} stroke={l.color} dot={false} strokeWidth={2} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
