(() => {
  const root = document.getElementById("replay");
  const get = (key) => root.querySelector('[data-yt="' + key + '"]');
  const body = get("body"),
    year = get("year"),
    zone = get("zone"),
    query = get("query"),
    kind = get("kind");
  const make = (tag, text = "", cls = "") =>
    Object.assign(document.createElement(tag), { textContent: text, className: cls });
  function btn(text, action, cls = "") {
    const b = make("button", text, cls);
    b.type = "button";
    b.onclick = action;
    return b;
  }
  function options(node, list) {
    node.replaceChildren(...list.map(([label, value]) => new Option(label, value)));
  }
  const clean = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const n = (x) => x.toLocaleString("es-GT");
  const dateFmt = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });
  const date = (d) => (d ? dateFmt.format(new Date(d + "T12:00:00Z")) : "Sin fecha");
  const decode = new TextDecoder();
  const fail = (message) => {
    throw new Error(message);
  };
  const limit = 320 * 1024 * 1024;
  async function readBytes(file, offset, size) {
    if (offset < 0 || offset + size > file.size)
      fail("El ZIP está incompleto. Descárgalo de nuevo.");
    return new Uint8Array(await file.slice(offset, offset + size).arrayBuffer());
  }
  function reader(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { u16: (i) => view.getUint16(i, true), u32: (i) => view.getUint32(i, true) };
  }
  function historyName(path) {
    const name = clean(path.split("/").pop());
    return /(?:historial|history|historique|historico|verlauf|cronologia|观看记录|履歴)/.test(name);
  }
  // Lee el directorio central del ZIP para extraer solo los historiales.
  async function zipEntries(file) {
    const tail = await readBytes(file, Math.max(0, file.size - 65557), Math.min(file.size, 65557));
    const end = reader(tail);
    let at = tail.length - 22;
    while (at >= 0 && end.u32(at) !== 0x06054b50) at--;
    if (at < 0) fail("No pude leer el ZIP. Extrae los archivos de historial y elige los JSON.");
    const size = end.u32(at + 12),
      offset = end.u32(at + 16);
    if (offset === 4294967295 || size > 16000000)
      fail("Este ZIP es demasiado grande. Selecciona los JSON del historial por separado.");
    const bytes = await readBytes(file, offset, size),
      dir = reader(bytes);
    const files = [];
    for (let i = 0; i < size; ) {
      if (dir.u32(i) !== 0x02014b50) fail("Directorio ZIP incompleto.");
      const len = dir.u16(i + 28);
      const name = decode.decode(bytes.subarray(i + 46, i + 46 + len));
      if (
        /\.json$/i.test(name) &&
        !name.includes("__MACOSX") &&
        !name.split("/").pop().startsWith("._")
      ) {
        files.push({
          name,
          file,
          compressed: dir.u32(i + 20),
          size: dir.u32(i + 24),
          method: dir.u16(i + 10),
          start: dir.u32(i + 42),
          flags: dir.u16(i + 8),
        });
      }
      i += 46 + len + dir.u16(i + 30) + dir.u16(i + 32);
    }
    const yt = files.filter((f) => /youtube/i.test(f.name) && historyName(f.name));
    const chosen = yt.length ? yt : files.filter((f) => historyName(f.name));
    if (!chosen.length)
      fail(
        "No encontré el historial en JSON. En Takeout, cambia el formato de Historial de HTML a JSON.",
      );
    return chosen;
  }
  async function unpack(entry) {
    if (entry.start === undefined) return entry.file.text();
    const { file, start, method, compressed, size, flags } = entry;
    if (flags & 1) fail("Extrae el ZIP protegido y elige sus archivos JSON.");
    const header = reader(await readBytes(file, start, 30));
    if (header.u32(0) !== 0x04034b50) fail("No se pudo abrir esta parte del ZIP.");
    const pos = start + 30 + header.u16(26) + header.u16(28);
    if (method === 0) return file.slice(pos, pos + size).text();
    if (method !== 8 || typeof DecompressionStream === "undefined")
      fail("Extrae el ZIP en Archivos y selecciona los JSON del historial.");
    try {
      const stream = file
        .slice(pos, pos + compressed)
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"))
        .getReader();
      const decoder = new TextDecoder();
      let total = 0;
      const text = [];
      while (true) {
        const { done, value } = await stream.read();
        if (done) break;
        total += value.length;
        if (total > size || total > limit) {
          await stream.cancel();
          fail("Tamaño inválido.");
        }
        text.push(decoder.decode(value, { stream: true }));
      }
      if (total !== size) fail("Archivo incompleto.");
      text.push(decoder.decode());
      return text.join("");
    } catch {
      fail(
        "No pude descomprimir este ZIP aquí. Tócalo en Archivos y selecciona los JSON extraídos.",
      );
    }
  }
  // Takeout puede incluir anuncios en ambos historiales. Clasificarlos antes de contar vistas.
  function normalize(row, source) {
    const raw = String(row.title || "");
    const ad = (Array.isArray(row.details) ? row.details : []).some((d) =>
      /anuncios de google|google ads|google advertisements|annonces google|google-anzeigen|publicite google/i.test(
        clean(String(d.name || "")),
      ),
    );
    let id = "",
      term = "",
      url;
    try {
      url = new URL(row.titleUrl);
    } catch {}
    if (url && /(^|\.)(youtube\.com|youtu\.be)$/i.test(url.hostname)) {
      const path = url.pathname.split("/");
      const candidate =
        url.searchParams.get("v") ||
        (url.hostname === "youtu.be"
          ? path[1]
          : ["shorts", "live", "embed"].includes(path[1])
            ? path[2]
            : "");
      if (/^[\w-]{11}$/.test(candidate || "")) id = candidate;
      term = url.searchParams.get("search_query") || "";
    }
    if (!term && /^(buscaste|has buscado|searched for|pesquisou por) /i.test(raw))
      term = raw.replace(/^(buscaste|has buscado|searched for|pesquisou por)\s+/i, "");
    const type = ad ? "ads" : term ? "search" : id ? "view" : "other";
    const channel = String(row.subtitles?.[0]?.name || "");
    const key = String(row.subtitles?.[0]?.url || channel);
    const title =
      type === "search" ? term : raw.replace(/^(has visto|viste|watched|assistiu a|visto)\s+/i, "");
    const display =
      type === "view" && (!title || /^https?:\/\//.test(title))
        ? "Video sin título · " + id
        : title || "Sin título";
    return {
      type,
      id,
      title: display,
      channel,
      key,
      stamp: Date.parse(row.time),
      raw: row,
      source,
    };
  }
  async function importFiles(files, progress) {
    const entries = [];
    for (const file of files) {
      if (/\.zip$/i.test(file.name)) entries.push(...(await zipEntries(file)));
      else entries.push({ file, name: file.name, size: file.size });
    }
    if (entries.reduce((sum, e) => sum + e.size, 0) > limit)
      fail("Carga menos de 320 MB de JSON por vez.");
    const result = [];
    for (const [i, entry] of entries.entries()) {
      progress("Leyendo historial " + (i + 1) + " de " + entries.length + "…");
      const text = await unpack(entry);
      let rows;
      try {
        rows = JSON.parse(text.replace(/^\uFEFF/, ""));
      } catch {
        fail("El archivo no contiene JSON válido. Elige la exportación original de Takeout.");
      }
      if (
        !Array.isArray(rows) ||
        rows.some((r) => !r || typeof r !== "object" || !("title" in r || "time" in r))
      )
        fail("Elige el historial de reproducciones o búsquedas de YouTube.");
      for (const row of rows) result.push(normalize(row, entry.name.split("/").pop()));
    }
    if (!result.length) fail("Este historial está vacío.");
    return result;
  }
  function group(rows, key) {
    const map = new Map();
    for (const r of rows) {
      const k = key(r);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    }
    return map;
  }
  function ranked(rows, key) {
    return [...group(rows, key)].sort((a, b) => b[1].length - a[1].length);
  }
  // La fecha local determina las rachas y los límites de cada año.
  function calendar(rows, tz) {
    const fmt = new Intl.DateTimeFormat("sv-SE", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    for (const r of rows) {
      const stamp = Number.isFinite(r.stamp) ? fmt.format(r.stamp) : "";
      r.day = stamp.slice(0, 10);
      r.clock = stamp.slice(-5);
    }
  }
  function stats(rows) {
    const views = rows.filter((r) => r.type === "view"),
      queries = rows.filter((r) => r.type === "search");
    const named = views.filter((r) => r.key);
    const days = ranked(
      views.filter((r) => r.day),
      (r) => r.day,
    );
    const timeline = days.map(([day]) => day).sort();
    let run = 0,
      best = 0,
      last = 0;
    timeline.forEach((d, i) => {
      run = i > 0 && Date.parse(d) - Date.parse(timeline[i - 1]) === 86400000 ? run + 1 : 1;
      if (run > best) {
        best = run;
        last = i;
      }
    });
    return {
      views,
      queries,
      days,
      first: views.at(-1),
      missing: views.length - named.length,
      channels: ranked(named, (r) => r.key),
      videos: ranked(views, (r) => r.id),
      terms: ranked(queries, (r) => r.title.trim().toLowerCase()),
      hours: ranked(
        views.filter((r) => r.clock),
        (r) => r.clock.slice(0, 2),
      ),
      best,
      from: timeline[last - best + 1],
      to: timeline[last],
    };
  }
  let data = [],
    active = [],
    summary,
    mode = "story",
    step = 0,
    start = 0,
    detail = null,
    backPage = 0;
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  options(zone, [
    ["Guatemala", "America/Guatemala"],
    ...(local && local !== "America/Guatemala" && local !== "UTC"
      ? [["Mi zona · " + local, local]]
      : []),
    ["UTC", "UTC"],
  ]);
  const tabs = [
    ["Resumen", "story"],
    ["Canales", "channels"],
    ["Videos", "videos"],
    ["Búsquedas", "terms"],
    ["Recuerdos", "past"],
    ["Historial", "log"],
  ];
  for (const [name, key] of tabs) {
    const b = btn(name, () => go(key));
    b.dataset.mode = key;
    get("nav").append(b);
  }
  function begin(rows, demo) {
    data = rows.sort((a, b) => (b.stamp || 0) - (a.stamp || 0));
    get("source").textContent = demo ? "Ejemplo ficticio" : "Mi historial";
    get("app").hidden = false;
    get("home").hidden = true;
    get("status").textContent = "";
    changeZone();
  }
  function changeZone() {
    calendar(data, zone.value);
    const years = [...new Set(data.filter((r) => r.day).map((r) => r.day.slice(0, 4)))]
      .sort()
      .reverse();
    options(year, [["Todos los años", "all"], ...years.map((y) => [y, y])]);
    selectYear();
  }
  function selectYear() {
    active = year.value === "all" ? data : data.filter((r) => r.day.startsWith(year.value));
    summary = stats(active);
    go(mode);
  }
  function go(next) {
    mode = next;
    detail = null;
    start = 0;
    step = 0;
    query.value = "";
    kind.value = summary.views.length ? "view" : summary.queries.length ? "search" : "all";
    render();
  }
  function status(text) {
    get("status").textContent = text;
  }
  get("file").onchange = async (event) => {
    const files = Array.from(event.target.files);
    if (!files.length) return;
    const input = event.target;
    input.disabled = true;
    get("demo").disabled = true;
    status("Abriendo Takeout…");
    try {
      const rows = await importFiles(files, status);
      status("Preparando tu resumen…");
      await new Promise((resolve) => setTimeout(resolve, 25));
      begin(rows, false);
    } catch (e) {
      status(e.message);
    } finally {
      input.value = "";
      input.disabled = false;
      get("demo").disabled = false;
    }
  };
  get("exit").onclick = () => {
    data = [];
    active = [];
    summary = null;
    detail = null;
    memoryDay = "";
    mode = "story";
    query.value = "";
    year.replaceChildren();
    body.replaceChildren();
    get("foot").textContent = "";
    get("app").hidden = true;
    get("home").hidden = false;
    get("file").value = "";
    status("");
  };
  get("demo").onclick = () => {
    const channels = [
      "Motor de bolsillo",
      "En órbita",
      "La cancha",
      "Café con código",
      "Planeta pixel",
      "Entre acordes",
    ];
    const titles = [
      "Cómo se toma una curva",
      "El último viaje a la Luna",
      "Los goles del domingo",
      "Mi primera aplicación",
      "Una ciudad en bloques",
      "Sesión en el jardín",
    ];
    const rows = [];
    for (let i = 0; i < 240; i++) {
      const j = i % 7 === 0 ? 0 : i % 6,
        time = new Date(
          Date.UTC(2023 + Math.floor(i / 80), i % 10, 1 + (i % 24), 12 + (i % 11)),
        ).toISOString();
      const row =
        i % 5 === 0
          ? { title: "Buscaste " + ["fútbol", "piano", "órbita"][i % 3], time }
          : {
              title: titles[j] + " · " + ((i % 11) + 1),
              subtitles: [{ name: channels[j] }],
              time,
              titleUrl:
                "https://www.youtube.com/watch?v=demo" +
                String(j * 100 + (i % 11)).padStart(7, "0"),
            };
      rows.push(normalize(row, "Ejemplo"));
    }
    begin(rows, true);
  };
  zone.onchange = changeZone;
  year.onchange = selectYear;
  query.oninput = kind.onchange = () => {
    start = 0;
    render();
  };
  function link(r) {
    if (!r.id || r.source === "Ejemplo" || r.type !== "view") return make("b", r.title);
    const a = make("a", r.title);
    a.href = "https://www.youtube.com/watch?v=" + r.id;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }
  function entry(r) {
    const node = make("div", "", "entry");
    node.append(
      link(r),
      make("div", [r.channel, date(r.day), r.clock].filter(Boolean).join(" · "), "tiny"),
    );
    const more = make("details");
    more.append(make("summary", "Detalle original", "tiny"));
    more.ontoggle = () => {
      if (!more.open || more.children.length > 1) return;
      more.append(
        make("div", r.source, "tiny"),
        make("div", JSON.stringify(r.raw, null, 2), "tiny"),
      );
    };
    node.append(more);
    return node;
  }
  function label(key, list) {
    if (key === "channels") return list[0].channel || "Canal sin nombre";
    return list[0].title;
  }
  function drill(key, list) {
    backPage = start;
    start = 0;
    detail = { key, list };
    render();
  }
  function rank(key, list, i, peak) {
    const row = btn("", () => drill(key, list), "ranking");
    const name = make("span", label(key, list));
    const meter = make("i", "", "meter");
    meter.style.width = (100 * list.length) / peak + "%";
    name.append(meter);
    row.append(
      make("span", String(i + 1).padStart(2, "0"), "rank"),
      name,
      make("b", n(list.length)),
    );
    return row;
  }
  function pages(items, unit, draw) {
    const size = 6;
    if (!items.length) {
      body.append(make("p", "Sin resultados para esta selección.", "empty"));
      return;
    }
    const total = Math.ceil(items.length / size);
    body.append(make("p", n(items.length) + " " + unit, "tiny"));
    if (total > 1) {
      const nav = make("div", "", "row pages");
      const prev = btn("Anterior", () => {
        start -= size;
        render();
      });
      prev.disabled = !start;
      const next = btn("Siguiente", () => {
        start += size;
        render();
      });
      next.disabled = start + size >= items.length;
      const jump = make("input");
      jump.type = "number";
      jump.min = "1";
      jump.max = String(total);
      jump.value = String(start / size + 1);
      jump.inputMode = "numeric";
      jump.setAttribute("aria-label", "Ir a página, máximo " + total);
      jump.onchange = () => {
        start = (Math.min(total, Math.max(1, Math.floor(+jump.value) || 1)) - 1) * size;
        render();
      };
      nav.append(prev, jump, make("span", "/ " + n(total), "tiny"), next);
      body.append(nav);
    }
    items.slice(start, start + size).forEach((item, i) => body.append(draw(item, start + i)));
  }
  function story() {
    const s = summary;
    const cards = [];
    const add = (heading, hero, sub, extra, shade) =>
      cards.push({ heading, hero, sub, extra, shade });
    if (s.views.length) {
      add(
        "Tu pantalla en cifras",
        n(s.views.length),
        "reproducciones de " +
          n(s.videos.length) +
          " videos distintos en " +
          n(s.days.length) +
          " días con actividad.",
        date(s.first.day) + " — " + date(s.views[0].day),
        "--pink",
      );
      add(
        "Donde empezó todo",
        date(s.first.day),
        "El primer video que aparece en este período.",
        link(s.first),
        "--sky",
      );
      if (s.channels.length) {
        const list = s.channels[0][1];
        add(
          "Tu canal número uno",
          list[0].channel,
          n(list.length) +
            " reproducciones de " +
            n(new Set(list.map((r) => r.id)).size) +
            " videos diferentes.",
          btn("Ver sus videos", () => drill("channels", list), "solid"),
          "--lime",
        );
      }
      const hit = s.videos[0][1];
      add(
        hit.length > 1 ? "En repetición" : "Un video de tu historial",
        n(hit.length),
        hit.length === 1
          ? "reproducción. Ningún video se repitió."
          : "veces aparece este video en tu historial.",
        link(hit[0]),
        "--violet",
      );
      if (s.days.length) {
        add(
          "Tu mejor racha",
          n(s.best),
          s.best === 1 ? "día con actividad." : "días seguidos en YouTube.",
          date(s.from) + " — " + date(s.to),
          "--sky",
        );
        add(
          "Tu día más intenso",
          n(s.days[0][1].length),
          "reproducciones el " + date(s.days[0][0]) + ".",
          btn("Volver a ese día", () => drill("day", s.days[0][1]), "solid"),
          "--pink",
        );
        add(
          "Hora punta",
          s.hours[0][0] + ":00",
          n(s.hours[0][1].length) +
            " reproducciones entre las " +
            s.hours[0][0] +
            ":00 y las " +
            s.hours[0][0] +
            ":59.",
          "Hora de " + zone.selectedOptions[0].textContent,
          "--lime",
        );
      }
    }
    if (s.terms.length)
      add(
        "Lo que más buscaste",
        s.terms[0][1][0].title,
        n(s.terms[0][1].length) + " de " + n(s.queries.length) + " búsquedas.",
        btn("Explorar búsquedas", () => go("terms"), "solid"),
        "--violet",
      );
    if (s.channels.length)
      add(
        "Tus cinco canales",
        "",
        n(s.channels.length) + " canales identificados.",
        null,
        "--lime",
      );
    if (!cards.length) {
      body.append(
        make("p", "Este período contiene otra actividad. Puedes consultarla en Historial."),
      );
      return;
    }
    const c = cards[step],
      card = make("div", "", "poster");
    card.style.background = "var(" + c.shade + ")";
    const progress = make("div", "", "steps");
    cards.forEach((_, i) => progress.append(make("i", "", i <= step ? "on" : "")));
    card.append(
      progress,
      make(
        "div",
        (year.value === "all" ? "Tu historia" : year.value) +
          " · " +
          (step + 1) +
          " de " +
          cards.length,
        "label",
      ),
      make("h2", c.heading, "storytitle"),
    );
    if (c.hero)
      card.append(make("div", c.hero, c.hero.length > 10 ? "storytitle compact" : "number"));
    card.append(make("p", c.sub, "statline"));
    if (c.extra) {
      const block = make("div", "", "award");
      block.append(c.extra);
      card.append(block);
    }
    if (!c.hero)
      for (const [i, [, list]] of s.channels.slice(0, 5).entries())
        card.append(rank("channels", list, i, s.channels[0][1].length));
    else card.append(make("div", "", "stripe"));
    const nav = make("div", "", "row pages");
    const back = btn("Anterior", () => {
      step--;
      render();
    });
    back.disabled = step === 0;
    nav.append(
      back,
      btn(
        step === cards.length - 1 ? "Otra vuelta" : "Siguiente",
        () => {
          step = (step + 1) % cards.length;
          render();
        },
        "solid",
      ),
    );
    body.append(card, nav);
    if (!step) {
      const all = year.value === "all",
        items = s.views.length ? s.views : s.queries;
      const bins = group(
        items.filter((r) => r.day),
        (r) => r.day.slice(0, all ? 4 : 7),
      );
      const peak = Math.max(1, ...[...bins.values()].map((v) => v.length));
      body.append(
        make(
          "h3",
          (s.views.length ? "Reproducciones" : "Búsquedas") + (all ? " por año" : " por mes"),
        ),
      );
      const keys = all
        ? [...bins.keys()].sort()
        : Array.from({ length: 12 }, (_, i) => year.value + "-" + String(i + 1).padStart(2, "0"));
      for (const key of keys) {
        const count = bins.get(key)?.length || 0;
        const line = make("div", "", "chartrow"),
          bar = make("span", "", "meter");
        bar.style.width = (100 * count) / peak + "%";
        line.append(
          make(
            "span",
            all
              ? key
              : [
                  "ene",
                  "feb",
                  "mar",
                  "abr",
                  "may",
                  "jun",
                  "jul",
                  "ago",
                  "sep",
                  "oct",
                  "nov",
                  "dic",
                ][Number(key.slice(5)) - 1],
          ),
          bar,
          make("b", n(count)),
        );
        body.append(line);
      }
    }
  }
  function past() {
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: zone.value }).format(new Date());
    const field = make("input", "", "date");
    field.type = "date";
    field.value = memoryDay || today;
    field.setAttribute("aria-label", "Día para recordar");
    field.onchange = () => {
      memoryDay = field.value;
      start = 0;
      render();
    };
    body.append(
      make("h3", "Un día como hoy"),
      field,
      make("p", "Mismo día y mes en los años seleccionados.", "tiny"),
    );
    const hits = summary.views.filter((r) => r.day && r.day.slice(5) === field.value.slice(5));
    pages(hits, "reproducciones", entry);
  }
  let memoryDay = "";
  function render() {
    body.replaceChildren();
    for (const b of get("nav").children)
      b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
    query.hidden = !!detail || mode === "story" || mode === "past";
    kind.hidden = !!detail || mode !== "log";
    get("foot").textContent =
      mode === "log"
        ? "El archivo completo incluye las coincidencias entre los dos archivos."
        : n(summary.queries.length) +
          " búsquedas · " +
          n(summary.missing) +
          " reproducciones sin canal identificado. Publicidad excluida del resumen.";
    if (detail) {
      const { key, list } = detail;
      body.append(
        btn("Volver", () => {
          detail = null;
          start = backPage;
          render();
        }),
        make("h3", key === "day" ? date(list[0].day) : label(key, list)),
      );
      pages(list, key === "terms" ? "búsquedas" : "reproducciones", entry);
      return;
    }
    if (mode === "story") {
      story();
      return;
    }
    if (mode === "past") {
      past();
      return;
    }
    const text = clean(query.value);
    if (mode === "log") {
      pages(
        active.filter(
          (r) =>
            (kind.value === "all" || r.type === kind.value) &&
            (!text || clean(r.title + " " + r.channel + " " + r.day + " " + r.id).includes(text)),
        ),
        "filas",
        entry,
      );
      return;
    }
    const list = summary[mode].filter(
      ([, rows]) => !text || clean(label(mode, rows) + " " + rows[0].channel).includes(text),
    );
    pages(
      list,
      { terms: "búsquedas distintas", channels: "canales", videos: "videos distintos" }[mode],
      ([, rows], i) => rank(mode, rows, i, list[0][1].length),
    );
  }
})();
