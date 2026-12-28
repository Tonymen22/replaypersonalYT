// Netflix entrega un título y una fecha por fila. Se conserva el texto antes de agrupar.
const Viewing = (() => {
  const clean = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  const fail = (msg) => {
    throw new Error(msg);
  };
  function csv(text) {
    const source = text.replace(/^\uFEFF/, "").trim();
    const header = source.split(/\r?\n/, 1)[0];
    const sep = header.includes("\t") ? "\t" : header.includes(";") ? ";" : ",";
    let cells = [],
      cell = "",
      quoted = false;
    const output = [];
    for (let i = 0; i <= source.length; i++) {
      const c = source[i] ?? "\n";
      if (c === '"' && (quoted || !cell.trim())) {
        if (quoted && source[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = !quoted;
      } else if (!quoted && (c === sep || c === "\n" || c === "\r")) {
        cells.push(cell);
        cell = "";
        if (c !== sep) {
          if (cells.some((x) => x.trim())) output.push(cells);
          cells = [];
        }
      } else cell += c;
    }
    if (quoted) fail("El archivo parece incompleto. Descarga otra vez el historial de Netflix.");
    const names = (output.shift() || []).map(clean);
    const title = names.findIndex((v) =>
      ["titulo", "title", "titre", "titel", "titolo"].includes(v),
    );
    const date = names.findIndex((v) =>
      ["fecha", "date", "datum", "data", "start time", "hora de inicio"].includes(v),
    );
    if (title < 0 || date < 0 || !output.length)
      fail(
        "Busca el CSV de Netflix que contiene títulos y fechas. Descárgalo con la opción «Descargar todo».",
      );
    return output.map((line, index) => ({
      title: line[title] || "",
      raw: line[date] || "",
      index,
    }));
  }
  function iso(s, mode) {
    const m = s.trim().match(/^(\d{1,4})[.\/-](\d{1,2})[.\/-](\d{2,4})(?:[ T]|$)/);
    if (!m) return "";
    const [a, b, c] = m.slice(1).map(Number);
    let [year, month, day] = m[1].length === 4 ? [a, b, c] : mode === "dmy" ? [c, b, a] : [c, a, b];
    if (year < 100) year += 2000;
    const d = new Date(Date.UTC(year, month - 1, day));
    return year >= 1900 &&
      d.getUTCFullYear() === year &&
      d.getUTCMonth() + 1 === month &&
      d.getUTCDate() === day
      ? d.toISOString().slice(0, 10)
      : "";
  }
  function detect(rows) {
    let us = 0,
      intl = 0,
      ambiguous = false;
    for (const r of rows) {
      const a = iso(r.raw, "mdy"),
        b = iso(r.raw, "dmy");
      if (a && !b) us++;
      if (b && !a) intl++;
      if (a && b && a !== b) ambiguous = true;
    }
    if ((us && intl) || (!us && !intl && ambiguous)) return "";
    return intl ? "dmy" : "mdy";
  }
  function group(rows, key) {
    const out = new Map();
    for (const r of rows) {
      const k = key(r);
      if (!out.has(k)) out.set(k, []);
      out.get(k).push(r);
    }
    return out;
  }
  function rank(rows, key) {
    return [...group(rows, key)].sort(
      (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "es"),
    );
  }
  const season =
    /^(?:(?:temporada|season|parte|part|volumen|volume|libro|book|coleccion|collection|serie|series|saison|staffel|stagione)\s+\d|limited series$|miniserie[s]?$|serie limitada$|.*\barco\b|.*\barc$)/;
  const chapter = /^(?:episodio|episode|capitulo|chapter)\s+\S/;
  function annotate(rows, format, changes = new Map()) {
    const labels = new Set(),
      patterns = new Map();
    for (const r of rows) {
      r.day = iso(r.raw, format);
      const parts = r.title.split(/:\s+/).map((s) => s.trim());
      r.parts = parts;
      const pos = parts.findIndex((x, i) => i > 0 && i < parts.length - 1 && season.test(clean(x)));
      r.name = pos > 0 ? parts.slice(0, pos).join(": ") : "";
      r.season = r.name ? parts[pos] : "";
      r.estimated = false;
      if (r.name) labels.add(r.name);
      for (let i = 1; i < parts.length && parts[0]; i++) {
        const prefix = parts.slice(0, i).join(": ");
        if (!patterns.has(prefix)) patterns.set(prefix, new Set());
        patterns.get(prefix).add(parts[i]);
      }
    }
    // Coincidencia más larga para evitar cortar series que tienen dos puntos en su propio nombre.
    for (const r of rows) {
      const p = r.parts;
      if (!r.name && p[0]) {
        for (let i = p.length - 1; i > 0; i--) {
          const prefix = p.slice(0, i).join(": ");
          if (i > 1 && clean(p[i - 1]).replace(/\s+\d+$/, "") === clean(p[i - 2])) {
            r.name = p.slice(0, i - 1).join(": ");
            r.season = p[i - 1];
            r.estimated = true;
            break;
          }
          if (labels.has(prefix) || chapter.test(clean(p[i])) || patterns.get(prefix)?.size >= 4) {
            r.name = prefix;
            r.estimated = !labels.has(prefix);
            break;
          }
        }
      }
      r.cluster = r.name || p[0] || "";
      if (changes.has(r.cluster)) {
        r.name = changes.get(r.cluster);
        r.estimated = false;
        if (!r.name) r.season = "";
      }
      r.kind = !p[0] ? "unknown" : r.name ? "series" : "other";
      if (r.kind === "unknown") r.name = "";
      r.words = clean([r.title, r.name, r.raw, r.day].join(" "));
      delete r.parts;
    }
    return rows;
  }
  function stats(rows) {
    const dated = rows
      .filter((r) => r.day)
      .sort((a, b) => a.day.localeCompare(b.day) || b.index - a.index);
    const episodes = rows.filter((r) => r.name);
    const series = rank(episodes, (r) => r.name);
    const days = group(dated, (r) => r.day),
      dates = [...days.keys()];
    let longest = 0,
      run = 0,
      start,
      end,
      marathon,
      marathons = 0,
      returning;
    const last = new Map();
    dates.forEach((date, i) => {
      run = i && Date.parse(date) - Date.parse(dates[i - 1]) === 86400000 ? run + 1 : 1;
      if (run > longest) {
        longest = run;
        start = dates[i - run + 1];
        end = date;
      }
      for (const [name, items] of group(
        days.get(date).filter((r) => r.name),
        (r) => r.name,
      )) {
        const count = new Set(items.map((r) => r.title)).size;
        if (count >= 3) {
          marathons++;
          if (!marathon || count > marathon.count) marathon = { name, count, date };
        }
        const gap = (Date.parse(date) - Date.parse(last.get(name))) / 86400000;
        if (gap >= 90 && gap > (returning?.gap || 0))
          returning = { name, gap, date, from: last.get(name) };
        last.set(name, date);
      }
    });
    const busiest = rank(dated, (r) => r.day)[0];
    const repeats = rank(
      rows.filter((r) => r.kind !== "unknown"),
      (r) => r.title,
    ).filter(([, items]) => items.length > 1);
    const active = series
      .map(([name, list]) => [
        name,
        new Set(list.filter((r) => r.day).map((r) => r.day.slice(0, 4))).size,
      ])
      .sort((a, b) => b[1] - a[1])[0];
    return {
      dated,
      episodes,
      series,
      days,
      dates,
      longest,
      start,
      end,
      marathons,
      marathon,
      returning,
      busiest,
      repeats,
      active,
    };
  }
  function demo() {
    const titles = [
      "Luz de neón",
      "La estación polar",
      "Hotel del lago",
      "Barrio lunar",
      "Ruta del sur",
    ];
    const rows = [];
    const year = new Date().getFullYear();
    for (let y = year - 5; y <= year; y++) {
      for (let i = 0; i < 90; i++) {
        const date = new Date(Date.UTC(y, 0, 1 + Math.floor(i / 6) * 24 + (i % 6)));
        for (let j = 0; j <= i % 5; j++) {
          const title = titles[(i % 4 === 0 ? i : y) % titles.length];
          rows.push({
            title: title + ": Temporada " + (1 + (i % 4)) + ": Episodio " + (1 + j + (i % 5)),
            raw: date.toISOString().slice(0, 10),
          });
        }
        if (i % 6 === 0)
          rows.push({ title: "Una tarde de verano", raw: date.toISOString().slice(0, 10) });
      }
    }
    return rows
      .filter((r) => r.raw <= new Date().toISOString().slice(0, 10))
      .sort((a, b) => b.raw.localeCompare(a.raw))
      .map((r, index) => ({ ...r, index }));
  }
  return { csv, iso, detect, annotate, stats, group, rank, clean, demo };
})();
