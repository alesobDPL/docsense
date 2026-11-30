"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { AnalyticsDoc, AnalyticsPoint, AnalyticsTopic } from "@/lib/api/types";
import { colorDeTema } from "@/lib/graficos/colores";
import { escalaLineal, extension } from "@/lib/graficos/escala";
import { textos } from "@/lib/textos";
import { ChartTooltip } from "./ChartTooltip";

type TopicMapProps = {
  coleccion: string;
  puntos: AnalyticsPoint[];
  temas: AnalyticsTopic[];
  docs: AnalyticsDoc[];
  activos: ReadonlySet<number>;
  docResaltado: string | null;
};

const width = 640;
const height = 400;
const margin = 24;
const grid = Array.from({ length: 6 }, (_, index) => {
  const x = margin + index * (width - 2 * margin) / 5;
  const y = margin + index * (height - 2 * margin) / 5;
  return `M ${x} ${margin} V ${height - margin} M ${margin} ${y} H ${width - margin}`;
}).join(" ");

function visibleRows({ puntos, activos, docs, temas }: TopicMapProps) {
  const documents = new Map(docs.map(doc => [doc.doc_id, doc.doc_title]));
  const topics = new Map(temas.map(topic => [topic.id, topic]));
  return puntos.filter(point => activos.has(point.topic)).map(point => {
    const topic = topics.get(point.topic);
    return {
      point,
      document: documents.get(point.doc_id) ?? point.doc_id,
      topic: topic?.label ?? textos.analisis.otros,
      slot: topic?.color_slot ?? null,
    };
  });
}

export function TopicMap(props: TopicMapProps) {
  const { coleccion, puntos, docResaltado } = props;
  const prefix = useId();
  const container = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<SVGElement | null>(null);
  const restoringFocus = useRef(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const rows = visibleRows(props);
  const isVisible = (id: string) => rows.some(({ point }) => point.chunk_id === id);
  if (pinned !== null && !isVisible(pinned)) setPinned(null);
  if (hovered !== null && !isVisible(hovered)) setHovered(null);
  if (focused !== null && !isVisible(focused)) setFocused(null);
  const grouped = rows.length > 300;
  const activeIndex = Math.max(0, rows.findIndex(({ point }) => point.chunk_id === active));
  const activeId = grouped ? rows[activeIndex].point.chunk_id : null;
  const selected = rows.find(({ point }) => point.chunk_id === (pinned ?? hovered ?? focused));
  const toX = escalaLineal(extension(puntos.map(point => point.x)), [margin, width - margin]);
  const toY = escalaLineal(extension(puntos.map(point => point.y)), [height - margin, margin]);
  const pointId = (id: string) => `${prefix}-${encodeURIComponent(id)}`;

  function placeTooltip(id: string) {
    const bounds = container.current?.getBoundingClientRect();
    const target = document.getElementById(pointId(id))?.getBoundingClientRect();
    if (bounds && target) {
      setAnchor({ x: target.left + target.width / 2 - bounds.left, y: target.top - bounds.top });
    }
  }

  function pin(id: string, trigger: SVGElement) {
    placeTooltip(id);
    returnFocus.current = trigger;
    setPinned(id);
  }

  function close() {
    setPinned(null);
    setHovered(null);
    setFocused(null);
    if (pinned && returnFocus.current?.isConnected) {
      const trigger = returnFocus.current;
      requestAnimationFrame(() => {
        restoringFocus.current = true;
        trigger.focus({ preventScroll: true });
        restoringFocus.current = false;
      });
    }
  }

  function handleGroupKey(event: KeyboardEvent<SVGSVGElement>) {
    if (!grouped || event.target !== event.currentTarget || activeId === null) return;
    if (event.key === "Enter") {
      event.preventDefault();
      pin(activeId, event.currentTarget);
      return;
    }
    const next = event.key === "ArrowRight" || event.key === "ArrowDown";
    const previous = event.key === "ArrowLeft" || event.key === "ArrowUp";
    if (!next && !previous) return;
    event.preventDefault();
    const index = (activeIndex + (next ? 1 : -1) + rows.length) % rows.length;
    const id = rows[index].point.chunk_id;
    setActive(id);
    if (!pinned) {
      setHovered(null);
      setFocused(id);
      placeTooltip(id);
    }
  }

  return (
    <div ref={container} className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        className="h-[280px] bg-chart-surface focus-visible:outline-focus md:h-auto"
        role={rows.length ? "group" : "img"}
        aria-label={textos.analisis.mapaDeTemas}
        tabIndex={grouped ? 0 : undefined}
        aria-activedescendant={activeId === null ? undefined : pointId(activeId)}
        onKeyDown={handleGroupKey}
        onFocus={event => {
          if (event.target !== event.currentTarget || activeId === null || restoringFocus.current) return;
          setFocused(activeId);
          if (!pinned) placeTooltip(activeId);
        }}
        onBlur={event => {
          if (event.target === event.currentTarget) setFocused(null);
        }}
      >
        <title>{textos.analisis.mapaDeTemas}</title>
        <path d={grid} fill="none" stroke="var(--grid)" aria-hidden="true" />
        {rows.map(({ point, document: title, topic, slot }) => {
          const id = point.chunk_id;
          return (
            <g key={id} opacity={docResaltado !== null && point.doc_id !== docResaltado ? 0.25 : 1}>
              <circle
                cx={toX(point.x)}
                cy={toY(point.y)}
                r={4}
                fill={colorDeTema(slot, "relleno")}
                stroke={slot === null ? colorDeTema(slot, "anillo") : "var(--chart-surface)"}
                strokeWidth={2}
                aria-hidden="true"
              />
              <circle
                id={pointId(id)}
                cx={toX(point.x)}
                cy={toY(point.y)}
                r={12}
                fill="transparent"
                className={`cursor-pointer stroke-2 outline-none focus-visible:stroke-focus ${id === activeId && id === focused ? "stroke-focus" : ""}`}
                role="button"
                aria-label={textos.analisis.punto(title, point.page, topic)}
                tabIndex={grouped ? -1 : 0}
                onMouseEnter={() => {
                  if (pinned) return;
                  setHovered(id);
                  placeTooltip(id);
                }}
                onMouseLeave={() => {
                  setHovered(null);
                  if (!pinned && focused !== null) placeTooltip(focused);
                }}
                onFocus={() => {
                  if (restoringFocus.current) return;
                  if (grouped) setActive(id);
                  setHovered(null);
                  setFocused(id);
                  if (!pinned) placeTooltip(id);
                }}
                onBlur={() => setFocused(null)}
                onClick={event => pin(id, event.currentTarget)}
                onKeyDown={event => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    pin(id, event.currentTarget);
                  }
                }}
              />
            </g>
          );
        })}
      </svg>
      <ChartTooltip
        abierto={Boolean(selected)}
        fijado={pinned !== null}
        ancla={anchor}
        titulo={textos.analisis.mapaDeTemas}
        onCerrar={close}
      >
        {selected && (
          <>
            <p>{textos.analisis.punto(selected.document, selected.point.page, selected.topic)}</p>
            {pinned !== null && (
              <a
                className="inline-flex min-h-11 items-center rounded-control underline focus-visible:outline-focus"
                href={`/c/${encodeURIComponent(coleccion)}?doc=${encodeURIComponent(selected.point.doc_id)}&page=${selected.point.page}`}
              >
                {textos.analisis.abrirEnChat}
              </a>
            )}
          </>
        )}
      </ChartTooltip>
    </div>
  );
}

const { mapaDeTemas, columnaDocumento, columnaPagina, columnaTema } = textos.analisis;
const pageFormat = new Intl.NumberFormat("es");

export function TopicMapTabla(props: TopicMapProps) {
  return (
    <table className="w-full text-left text-ui text-ink">
      <caption>{mapaDeTemas}</caption>
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className="p-2">{columnaDocumento}</th>
          <th scope="col" className="p-2">{columnaPagina}</th>
          <th scope="col" className="p-2">{columnaTema}</th>
        </tr>
      </thead>
      <tbody>
        {visibleRows(props).map(({ point, document, topic }) => {
          const highlighted = point.doc_id === props.docResaltado;
          return (
            <tr
              key={point.chunk_id}
              className={highlighted ? "border-b border-line bg-side" : "border-b border-line"}
              data-resaltado={highlighted ? "true" : undefined}
            >
              <td className="p-2">{document}</td>
              <td className="p-2">{pageFormat.format(point.page)}</td>
              <td className="p-2">{topic}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

