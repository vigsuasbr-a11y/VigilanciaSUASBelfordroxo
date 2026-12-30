"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Home, MapPinned, Phone, Search, UsersRound } from "lucide-react";

type UnitType = "CRAS" | "CREAS" | "Centro POP";

type TerritorialUnit = {
  id: string;
  name: string;
  type: UnitType;
  address: string;
  phone?: string;
  lat: number;
  lon: number;
};

// Coordenadas iniciais do cadastro territorial. Os pontos podem ser refinados
// posteriormente com a coordenada oficial de cada equipamento.
const UNITS: TerritorialUnit[] = [
  { id: "cras-1", name: "CRAS I - Xavantes", type: "CRAS", address: "R. Felipe Antônio Lopes Pinto, 8 - Xavantes", phone: "(21) 99967-4758 | (21) 99899-2731", lat: -22.741, lon: -43.421 },
  { id: "cras-2", name: "CRAS II - Santa Marta", type: "CRAS", address: "R. Dr. Armando Resende, 88 - Sta. Marta", phone: "(21) 99742-6432", lat: -22.742, lon: -43.397 },
  { id: "cras-3", name: "CRAS III - Nova Aurora", type: "CRAS", address: "Av. Nova Aurora, 36 - S. Jorge", phone: "(21) 99774-8215 | (21) 99770-4439", lat: -22.735, lon: -43.414 },
  { id: "cras-4", name: "CRAS IV - Lote XV", type: "CRAS", address: "R. Ademério Ferreira da Silva, 33 - Lote XV", phone: "(21) 99921-1786 | (21) 99895-3438", lat: -22.708, lon: -43.385 },
  { id: "cras-5", name: "CRAS V - Shangrilá", type: "CRAS", address: "R. Araticum, 1005 - Shangri-lá", phone: "(21) 99939-5941 | (21) 97221-8296", lat: -22.704, lon: -43.443 },
  { id: "cras-6", name: "CRAS VI - Bom Pastor", type: "CRAS", address: "R. Marinalva Souza da Silva, 120 - Bom Pastor", phone: "(21) 99746-2505 | (21) 99750-3654", lat: -22.7525993, lon: -43.3685523 },
  { id: "cras-7", name: "CRAS VII - Sargento Roncalli", type: "CRAS", address: "Av. Ten. Cel. José dos Santos Rodrigues, 84 - Sgt. Roncalli", phone: "(21) 99598-1101 | (21) 99893-9082", lat: -22.716, lon: -43.408 },
  { id: "cras-8", name: "CRAS VIII - Parque Suécia", type: "CRAS", address: "Est. da Ligação, 799 - Pq. Suécia", phone: "(21) 99662-6877 | (21) 97179-3511", lat: -22.717, lon: -43.374 },
  { id: "cras-9", name: "CRAS IX - Jardim do Ipê", type: "CRAS", address: "R. Isitiba, s/n - CIEP Vinícius de Moraes, Pq. Colonial", phone: "(21) 99582-2359 | (21) 97248-3489", lat: -22.699, lon: -43.357 },
  { id: "cras-10", name: "CRAS X - Centro", type: "CRAS", address: "Av. Augusto Vasco Aranha, 215 - Areia Branca", phone: "(21) 99691-6213 | (21) 97226-0892", lat: -22.7496329, lon: -43.4099633 },
  { id: "cras-11", name: "CRAS XI - Wona", type: "CRAS", address: "R. Cromita, Lt. 30, Qd. 01 - Jd. Piedade", phone: "(21) 99950-0470 | (21) 99851-0918", lat: -22.741, lon: -43.377 },
  { id: "cras-12", name: "CRAS XII - Babi", type: "CRAS", address: "Av. Atlântica, 850 - Xavantes", phone: "(21) 99856-3287 | (21) 99959-1243", lat: -22.7296766, lon: -43.389161 },
  { id: "cras-13", name: "CRAS XIII - Santa Tereza", type: "CRAS", address: "Est. do Sarapuí, 200 - Sta. Tereza", phone: "(21) 99913-1143 | (21) 99536-2330", lat: -22.765, lon: -43.382 },
  { id: "cras-14", name: "CRAS XIV - Jardim Redentor", type: "CRAS", address: "Av. Automóvel Clube, Lt. 27 - Qd. 2, Jd. Redentor", phone: "(21) 97131-8846 | (21) 99952-0795", lat: -22.7473161, lon: -43.3565876 },
  { id: "cras-15", name: "CRAS XV - Parque São José", type: "CRAS", address: "R. Manoel Oliveira, 96 - Parque São José", phone: "(21) 99686-3943 | (21) 99898-2056", lat: -22.755, lon: -43.359 },
  { id: "creas-1", name: "CREAS 1 - Centro", type: "CREAS", address: "Est. Dr. Plínio Casado, 3968 - Centro", phone: "(21) 99732-2316", lat: -22.765015, lon: -43.40871 },
  { id: "creas-2", name: "CREAS 2 - Santa Amélia", type: "CREAS", address: "Av. Joaquim da Costa Lima, 2723 - Sta. Amélia", phone: "(21) 99943-5784 | (21) 99620-9194", lat: -22.7471736, lon: -43.3917411 },
  { id: "creas-3", name: "CREAS 3 - Parque Amorim", type: "CREAS", address: "R. Alameda Argentina, 10 - Pq. Amorim", phone: "(21) 99942-3536 | (21) 99872-5605", lat: -22.735, lon: -43.374 },
  { id: "centro-pop", name: "Centro POP", type: "Centro POP", address: "R. Itaiara, 176 - Bairro das Graças", phone: "(21) 99862-8457", lat: -22.7595291, lon: -43.4005264 },
];

const typeMeta: Record<UnitType, { color: string; light: string; icon: typeof Home }> = {
  CRAS: { color: "#167be7", light: "#e8f2ff", icon: Home },
  CREAS: { color: "#dc2626", light: "#fff0f0", icon: Building2 },
  "Centro POP": { color: "#7c3aed", light: "#f3edff", icon: UsersRound },
};

export function TerritorialMap() {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<import("leaflet").Map | null>(null);
  const markerLayer = useRef<import("leaflet").LayerGroup | null>(null);
  const [typeFilter, setTypeFilter] = useState<"Todos" | UnitType>("Todos");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<TerritorialUnit | null>(null);

  const filteredUnits = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    return UNITS.filter((unit) => {
      const matchesType = typeFilter === "Todos" || unit.type === typeFilter;
      const matchesQuery = !normalized || `${unit.name} ${unit.address}`.toLocaleLowerCase("pt-BR").includes(normalized);
      return matchesType && matchesQuery;
    });
  }, [query, typeFilter]);

  useEffect(() => {
    let disposed = false;

    async function createMap() {
      if (!mapElement.current || mapInstance.current) return;
      const leaflet = (await import("leaflet")).default;
      if (disposed || !mapElement.current) return;

      const map = leaflet.map(mapElement.current, { zoomControl: false, attributionControl: true }).setView([-22.745, -43.395], 12);
      leaflet.control.zoom({ position: "bottomright" }).addTo(map);
      leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);
      mapInstance.current = map;
      markerLayer.current = leaflet.layerGroup().addTo(map);
      window.setTimeout(() => map.invalidateSize(), 50);
    }

    void createMap();
    return () => { disposed = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function drawMarkers() {
      if (!mapInstance.current || !markerLayer.current) return;
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !markerLayer.current) return;
      markerLayer.current.clearLayers();
      const bounds = leaflet.latLngBounds([]);

      filteredUnits.forEach((unit) => {
        const meta = typeMeta[unit.type];
        const isSelected = selected?.id === unit.id;
        const marker = leaflet.marker([unit.lat, unit.lon], {
          icon: leaflet.divIcon({
            className: isSelected ? "territorial-marker-wrapper territorial-marker-wrapper-selected" : "territorial-marker-wrapper",
            html: `<span class="territorial-marker${isSelected ? " territorial-marker-selected" : ""}" style="--marker-color:${meta.color};--marker-light:${meta.light}">${unit.type === "CRAS" ? "C" : unit.type === "CREAS" ? "E" : "P"}</span>`,
            iconSize: isSelected ? [46, 46] : [34, 34],
            iconAnchor: isSelected ? [23, 23] : [17, 17],
          }),
        });
        marker.bindTooltip(unit.name, { direction: "top", offset: [0, -15] });
        marker.on("click", () => setSelected(unit));
        marker.addTo(markerLayer.current!);
        if (isSelected) {
          marker.openTooltip();
          marker.setZIndexOffset(1000);
        }
        bounds.extend([unit.lat, unit.lon]);
      });

      if (filteredUnits.length && mapInstance.current && bounds.isValid()) {
        mapInstance.current.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
      }
    }

    void drawMarkers();
    return () => { cancelled = true; };
  }, [filteredUnits, selected]);

  function focusUnit(unit: TerritorialUnit) {
    setSelected(unit);
    mapInstance.current?.setView([unit.lat, unit.lon], 15, { animate: true });
  }

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[24px] border border-blue-100 bg-[linear-gradient(135deg,#06285f,#1269d4)] p-6 text-white shadow-[0_22px_54px_rgba(0,61,122,0.17)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200">Vigilância socioassistencial</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Mapa territorial</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">Localização dos equipamentos da rede socioassistencial de Belford Roxo.</p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold backdrop-blur">{UNITS.length} equipamentos cadastrados</div>
        </div>
      </section>

      <section className="grid gap-3 rounded-[20px] border border-blue-100 bg-white p-4 shadow-[0_14px_34px_rgba(15,23,42,0.06)] lg:grid-cols-[1fr_auto] lg:items-center">
        <label className="flex min-h-11 items-center gap-3 rounded-xl border border-blue-100 bg-slate-50 px-3 text-sm text-slate-500 focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100">
          <Search className="h-4 w-4 shrink-0" />
          <input aria-label="Buscar unidade" className="w-full bg-transparent outline-none placeholder:text-slate-400" onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por unidade ou endereço" value={query} />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar tipo de unidade">
          {(["Todos", "CRAS", "CREAS", "Centro POP"] as const).map((type) => (
            <button className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${typeFilter === type ? "bg-blue-700 text-white shadow-lg shadow-blue-700/20" : "bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-800"}`} key={type} onClick={() => setTypeFilter(type)} type="button">{type}</button>
          ))}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.75fr)]">
        <div className="relative min-h-[520px] overflow-hidden rounded-[22px] border border-blue-100 bg-[#dceaf5] shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
          <div className="absolute left-4 top-4 z-[500] rounded-xl border border-white/70 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-600 shadow-lg backdrop-blur">Belford Roxo · mapa real</div>
          <div className="h-[520px] w-full" ref={mapElement} />
          <div className="absolute bottom-4 left-4 z-[500] flex flex-wrap gap-2 rounded-xl border border-white/70 bg-white/95 p-2 text-xs font-semibold text-slate-600 shadow-lg backdrop-blur">
            {(Object.keys(typeMeta) as UnitType[]).map((type) => <span className="inline-flex items-center gap-1.5" key={type}><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: typeMeta[type].color }} />{type}</span>)}
            {selected ? <span className="inline-flex items-center gap-1.5 border-l border-slate-200 pl-2 text-blue-700"><i className="h-2.5 w-2.5 rounded-full border-2 border-blue-600 bg-white" />Selecionada</span> : null}
          </div>
        </div>

        <div className="rounded-[22px] border border-blue-100 bg-white p-4 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
          <div className="mb-3 flex items-center justify-between gap-3 px-1"><div><p className="text-sm font-bold text-blue-950">Equipamentos da rede</p><p className="mt-0.5 text-xs text-slate-500">{filteredUnits.length} unidade(s) no filtro</p></div><MapPinned className="h-5 w-5 text-blue-600" /></div>
          <div className="max-h-[464px] space-y-2 overflow-y-auto pr-1">
            {filteredUnits.map((unit) => {
              const meta = typeMeta[unit.type];
              const Icon = meta.icon;
              return <button className={`w-full rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${selected?.id === unit.id ? "border-blue-400 bg-blue-50 shadow-sm" : "border-slate-100 bg-slate-50/70 hover:border-blue-200"}`} key={unit.id} onClick={() => focusUnit(unit)} type="button"><div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: meta.light, color: meta.color }}><Icon className="h-4 w-4" /></span><span className="min-w-0"><span className="flex flex-wrap items-center gap-2 text-sm font-bold text-blue-950"><span>{unit.name}</span><span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase" style={{ backgroundColor: meta.light, color: meta.color }}>{unit.type}</span></span><span className="mt-1 block text-xs leading-5 text-slate-500">{unit.address} - Belford Roxo</span></span></div></button>;
            })}
          </div>
        </div>
      </section>

      {selected ? <section className="rounded-[20px] border border-blue-100 bg-white p-5 shadow-[0_14px_34px_rgba(15,23,42,0.06)]"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">Unidade selecionada</p><h2 className="mt-1 text-xl font-extrabold text-blue-950">{selected.name}</h2></div><span className="rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: typeMeta[selected.type].light, color: typeMeta[selected.type].color }}>{selected.type}</span></div><div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2"><p className="flex items-start gap-2"><MapPinned className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />{selected.address} - Belford Roxo/RJ</p>{selected.phone ? <p className="flex items-start gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />{selected.phone}</p> : null}</div></section> : null}
    </div>
  );
}
