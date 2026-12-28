(() => {
  const get = (k) => document.querySelector('[data-sp="' + k + '"]');
  const body = get("body"),
    controls = get("controls"),
    zone = get("zone"),
    year = get("year");
  const el = (tag, text = "", cls = "") =>
    Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const btn = (label, fn, cls = "") => Object.assign(el("button", label, cls), { onclick: fn });
  const n = (x) => x.toLocaleString("es-GT", { maximumFractionDigits: 1 });
  const time = (ms) =>
    ms < 1000 ? ms + " ms" : ms < 60000 ? n(ms / 1000) + " s" : n(ms / 60000) + " min";
  const date = (d) =>
    new Date(d).toLocaleDateString("es-GT", { dateStyle: "medium", timeZone: "UTC" });
  const norm = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const name = (r) => [r.title, r.artist].filter(Boolean).join(" · ");
  const types = {
    all: "Todo el historial",
    song: "Música",
    pod: "Pódcasts",
    book: "Audiolibros",
    other: "Otros",
    zero: "Sin tiempo",
  };
  const tabs = ["Resumen", "Rankings", "Hábitos", "Épocas", "Recuerdos", "Historial"];
  let rows = [],
    active = [],
    stats,
    annual,
    mode = 0,
    step = 0,
    page = 0,
    query = "",
    group = "songs",
    sort = "count",
    kind = "all",
    drill,
    when = "";
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  function options(input, map, value) {
    input.replaceChildren(...Object.entries(map).map(([id, text]) => new Option(text, id)));
    input.value = value;
  }
  options(
    zone,
    { [local]: local.replaceAll("_", " "), "America/Guatemala": "Guatemala", UTC: "UTC" },
    local,
  );
  function start({ rows: data, invalid, duplicates }, fake = false) {
    rows = data;
    annual = null;
    get("source").textContent =
      "Spotify · " +
      (fake ? "Ejemplo ficticio" : n(rows.length) + " entradas") +
      (invalid ? " · " + n(invalid) + " inválidas" : "") +
      (duplicates ? " · " + n(duplicates) + " coincidencias omitidas" : "");
    get("exit").textContent = fake ? "Usar mi archivo" : "Cerrar resumen";
    get("home").hidden = true;
    get("app").hidden = false;
    get("status").textContent = "";
    calendar();
    window.scrollTo(0, 0);
  }
  function calendar() {
    annual = null;
    ReplayMusic.calendar(rows, zone.value);
    const years = [...new Set(rows.map((r) => r.year))].reverse();
    year.replaceChildren(
      new Option("Todos los años", "all"),
      ...years.map((y) => new Option(y, y)),
    );
    when = new Intl.DateTimeFormat("sv-SE", { timeZone: zone.value }).format(new Date());
    selectYear();
  }
  function selectYear() {
    active = year.value === "all" ? rows : rows.filter((r) => r.year === year.value);
    stats = ReplayMusic.analyze(active);
    go(mode);
  }
  zone.onchange = calendar;
  year.onchange = selectYear;
  get("demo").onclick = () => start(ReplayMusic.demo(), true);
  get("exit").onclick = () => {
    rows = [];
    active = [];
    stats = annual = drill = null;
    mode = 0;
    query = "";
    when = "";
    zone.value = local;
    for (const node of [year, body, controls, get("source")]) node.replaceChildren();
    get("app").hidden = true;
    get("home").hidden = false;
    window.scrollTo(0, 0);
  };
  get("file").onchange = async (event) => {
    const input = event.target,
      files = Array.from(input.files);
    if (!files.length) return;
    const status = (s) => (get("status").textContent = s);
    input.disabled = get("demo").disabled = true;
    try {
      start(await ReplayMusic.read(files, status));
    } catch (err) {
      status(err.message || "No pude abrir este archivo. Prueba con los JSON.");
    } finally {
      input.disabled = get("demo").disabled = false;
      input.value = "";
    }
  };
  tabs.forEach((t, i) => get("nav").append(btn(t, () => go(i))));
  function go(i) {
    mode = i;
    step = page = 0;
    query = "";
    kind = "all";
    group = "songs";
    sort = "count";
    drill = null;
    Array.from(get("nav").children).forEach((node, j) =>
      node.setAttribute("aria-pressed", i === j),
    );
    year.hidden = i === 3 || i === 4;
    filters();
    render();
  }
  function filters() {
    controls.replaceChildren();
    if (drill || ![1, 5].includes(mode)) return;
    const line = el("div", "", "row filters");
    const select = (label, map, v, change) => {
      const node = el("select");
      node.setAttribute("aria-label", label);
      options(node, map, v);
      node.onchange = () => {
        change(node.value);
        page = 0;
        render();
      };
      line.append(node);
    };
    if (mode === 1) {
      select(
        "Ranking",
        {
          songs: "Canciones",
          artists: "Artistas",
          albums: "Álbumes",
          skips: "Más saltadas",
          complete: "Siempre completas",
        },
        group,
        (v) => {
          group = v;
          filters();
        },
      );
      if (group !== "skips")
        select("Orden", { count: "Escuchas", ms: "Tiempo" }, sort, (v) => (sort = v));
    } else select("Contenido", types, kind, (v) => (kind = v));
    const field = el("input");
    field.type = "search";
    field.placeholder = "Buscar…";
    field.setAttribute("aria-label", "Buscar");
    field.value = query;
    field.oninput = () => {
      query = field.value;
      page = 0;
      render();
    };
    line.append(field);
    controls.append(line);
  }
  function render() {
    body.replaceChildren();
    if (drill) {
      body.append(
        btn("← Volver", () => {
          page = drill.page;
          drill = null;
          filters();
          render();
        }),
        el("h2", drill.title),
      );
      return list(drill.items, entry);
    }
    if (!stats.plays.length && [0, 1, 2].includes(mode)) {
      body.append(
        el(
          "p",
          "Este período no tiene canciones con tiempo de escucha. Puedes ver las demás entradas en Historial.",
        ),
        btn("Ver historial", () => go(5)),
      );
      return;
    }
    [stories, ranks, habits, eras, memories, history][mode]();
  }
  function list(items, draw) {
    if (!items.length) {
      body.append(el("p", "Sin resultados para esta selección."));
      return;
    }
    const pages = Math.ceil(items.length / 10);
    body.append(
      el("p", n(items.length) + " resultados · Página " + (page + 1) + " de " + pages, "tiny"),
    );
    for (let i = page * 10; i < Math.min(items.length, page * 10 + 10); i++)
      body.append(draw(items[i], i));
    if (pages === 1) return;
    const nav = el("div", "", "row pages");
    function jump(p) {
      page = Math.max(0, Math.min(pages - 1, p));
      render();
      body.scrollIntoView({ block: "start" });
    }
    const num = el("input");
    num.type = "number";
    num.min = 1;
    num.max = pages;
    num.value = page + 1;
    num.setAttribute("aria-label", "Página");
    num.onchange = () => jump(Math.round(Number(num.value) || 1) - 1);
    nav.append(
      Object.assign(
        btn("Anterior", () => jump(page - 1)),
        { disabled: !page },
      ),
      num,
      Object.assign(
        btn("Siguiente", () => jump(page + 1)),
        { disabled: page === pages - 1 },
      ),
    );
    body.append(nav);
  }
  function entry(r) {
    const node = el("div", "", "entry"),
      id = /^spotify:track:([A-Za-z0-9]{22})$/.exec(r.key)?.[1];
    const label = el("b", name(r));
    if (id) {
      const link = el("a", name(r) + " ↗");
      link.href = "https://open.spotify.com/track/" + id;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      label.replaceChildren(link);
    }
    node.append(
      label,
      el(
        "div",
        [
          date(r.day),
          r.clock,
          types[r.kind],
          time(r.ms),
          r.skip ? "Salto" : "",
          r.done ? "Completa" : "",
        ]
          .filter(Boolean)
          .join(" · "),
        "tiny",
      ),
    );
    const extra = [
      r.album,
      r.platform,
      r.shuffle ? "Aleatorio" : "",
      r.offline ? "Sin conexión" : "",
      r.reason,
    ].filter(Boolean);
    if (extra.length) {
      const info = el("details");
      info.append(el("summary", "Más detalles", "tiny"), el("p", extra.join(" · "), "tiny"));
      node.append(info);
    }
    return node;
  }
  function history() {
    const q = norm(query);
    const filtered = active
      .filter(
        (r) =>
          (kind === "all" || r.kind === kind || (kind === "zero" && !r.ms)) &&
          norm(name(r) + " " + r.album + " " + r.day).includes(q),
      )
      .reverse();
    if (filtered.length)
      body.append(
        el("h3", time(filtered.reduce((total, r) => total + r.ms, 0)) + " en esta selección"),
      );
    list(filtered, entry);
  }
  function openList(title, predicate) {
    drill = { title, items: stats.plays.filter(predicate).reverse(), page };
    page = 0;
    filters();
    render();
    get("app").scrollIntoView();
  }
  function stories() {
    const s = stats,
      first = s.plays[0],
      hit = s.ranking.songs[0],
      star = s.ranking.artists[0],
      repeat = s.repeat;
    const cards = [
      [
        s.ms < 60000 ? "Tu tiempo de escucha" : "Tu vida en minutos",
        s.ms < 60000 ? time(s.ms) : n(s.ms / 60000),
        s.ms < 3600000
          ? "Tu tiempo de escucha en este período."
          : n(s.ms / 3600000) + " horas de música en " + n(s.days) + " días activos.",
        date(first.day) + " — " + date(s.plays.at(-1).day),
      ],
      [
        "Así empezó todo",
        first.title,
        first.artist,
        date(first.day) + " · Tu primera canción disponible en este período.",
      ],
      [
        "La que más sonó",
        hit.first.title,
        hit.first.artist,
        n(hit.count) + " escuchas · " + time(hit.ms),
        () => openList(hit.first.title, (r) => r.key === hit.key),
      ],
    ];
    if (star)
      cards.push([
        "Tu artista número uno",
        star.key,
        n(star.count) + " escuchas · " + time(star.ms),
        n((100 * star.ms) / s.ms) + " % de tu tiempo musical.",
        () => openList(star.key, (r) => r.artist === star.key),
      ]);
    if (s.loyal)
      cards.push([
        "Siempre contigo",
        s.loyal.key,
        "Tu artista más constante.",
        n(s.loyal.months) + " meses distintos con al menos una escucha.",
      ]);
    if (repeat.count > 1)
      cards.push([
        "En bucle",
        repeat.r.title,
        repeat.r.artist,
        n(repeat.count) + " veces el " + date(repeat.r.day) + ".",
      ]);
    cards.push(
      [
        "Tu día más intenso",
        time(s.peak.ms),
        date(s.peak.key),
        n(s.peak.count) + " escuchas en un día.",
        () => openList(date(s.peak.key), (r) => r.day === s.peak.key),
      ],
      [
        "Tu mejor racha",
        n(s.best),
        s.best === 1 ? "día con música." : "días seguidos con música.",
        date(s.start * 86400000) + " — " + date(s.end),
      ],
    );
    if (s.comeback)
      cards.push([
        "Volviste a darle play",
        s.comeback.r.title,
        s.comeback.r.artist,
        n(s.comeback.gap) + " días entre dos escuchas.",
      ]);
    if (s.known)
      cards.push([
        "Pasaste a la siguiente",
        n(s.skips),
        "saltos en " + n(s.known) + " escuchas con ese dato.",
        n((100 * s.skips) / s.known) + " % de saltos.",
      ]);
    const [title, hero, sub, note, more] = cards[step];
    const color = ["#83f5af", "#c5a7ff", "#ffac8f", "#e7fc66", "#83e3f4"][step % 5];
    const card = el("article", "", "poster musical");
    card.style.backgroundColor = color;
    const bar = el("div", "", "steps");
    cards.forEach((_, i) => bar.append(el("i", "", i <= step ? "on" : "")));
    card.append(
      bar,
      el(
        "div",
        "" +
          (year.value === "all" ? "Tu historia" : year.value) +
          "  /  " +
          (step + 1) +
          " de " +
          cards.length,
        "label",
      ),
      el("h2", title, "storytitle"),
      el("strong", hero, hero.length > 12 ? "compact" : "number"),
      el("p", sub, "statline"),
      el("div", note, "award"),
    );
    if (more) card.append(btn("Ver escuchas", more, "solid"));
    const nav = el("div", "", "row pages");
    nav.append(
      Object.assign(
        btn("Anterior", () => {
          step--;
          render();
        }),
        { disabled: !step },
      ),
      btn(
        step === cards.length - 1 ? "Otra vuelta" : "Siguiente →",
        () => {
          step = (step + 1) % cards.length;
          render();
        },
        "solid",
      ),
    );
    body.append(card, nav);
    ReplayShare.attach(body, "Spotify", year.value, title, hero, sub, note, color);
    const grid = el("div", "", "facts");
    for (const [value, label] of [
      [s.plays.length, "escuchas"],
      [s.ranking.songs.length, "canciones"],
      [s.ranking.artists.length, "artistas"],
      [s.ranking.albums.length, "álbumes"],
      [s.ms / 86400000, "días de música"],
      [s.ms / 60000 / s.days, "min por día activo"],
    ]) {
      const item = el("div");
      item.append(el("strong", n(value)), el("span", label));
      grid.append(item);
    }
    body.append(grid);
  }
  function ranks() {
    const isSkip = group === "skips",
      always = group === "complete";
    const target = isSkip || always ? "songs" : group;
    const metric = isSkip ? "skips" : sort;
    let top = stats.ranking[target];
    if (isSkip) top = top.filter((g) => g.skips);
    if (always) top = top.filter((g) => g.count >= 3 && g.complete === g.count && !g.skips);
    const title = (g) =>
      target === "songs"
        ? name(g.first)
        : target === "albums"
          ? [g.first.album, g.first.artist].filter(Boolean).join(" · ")
          : g.key;
    top = top.slice().sort((a, b) => b[metric] - a[metric]);
    if (always || isSkip)
      body.append(
        el(
          "p",
          always
            ? "Al menos tres escuchas, todas con final confirmado y sin saltos marcados."
            : "Solo saltos marcados por Spotify.",
          "tiny",
        ),
      );
    if ((isSkip && !stats.known) || (always && !stats.reasons)) {
      body.append(el("p", "Tu archivo no incluye esta señal."));
      return;
    }
    body.append(
      el("h2", top.length > 100 ? "Top 100 y más" : "Tus favoritos"),
      el("p", "Elige un resultado para ver cuándo lo escuchaste.", "tiny"),
    );
    const peak = top[0]?.[metric] || 1;
    const q = norm(query);
    list(
      top.map((g, i) => ({ g, i })).filter(({ g }) => norm(title(g)).includes(q)),
      ({ g, i }) => {
        const item = btn(
          "",
          () => openList(title(g), (r) => ReplayMusic.keys[target](r) === g.key),
          "ranking",
        );
        const label = el("span", title(g)),
          meter = el("i", "", "meter");
        meter.style.width = (100 * g[metric]) / peak + "%";
        label.append(
          meter,
          el(
            "small",
            isSkip
              ? n(g.known) + " con dato"
              : metric === "ms"
                ? n(g.count) + " escuchas"
                : time(g.ms),
          ),
        );
        item.append(
          el("span", String(i + 1).padStart(2, "0"), "rank"),
          label,
          el("b", metric === "ms" ? time(g.ms) : n(g[metric])),
        );
        return item;
      },
    );
  }
  function habits() {
    const s = stats,
      days = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
    const range = window.matchMedia("(max-width:680px)").matches ? 3 : 1,
      cells = Array(168 / range).fill(0);
    s.clock.forEach((ms, i) => (cells[Math.floor(i / range)] += ms));
    const peak = Math.max(...cells),
      hours = Array(24).fill(0),
      weekday = Array(7).fill(0);
    body.append(
      el("h2", "El ritmo de tu semana"),
      el(
        "p",
        "Tiempo de escucha por día y franja horaria. El verde más oscuro marca la mayor actividad.",
      ),
    );
    const map = el("div", "", "heat");
    map.style.gridTemplateColumns = "2em repeat(" + 24 / range + ",1fr)";
    map.append(el("span"));
    for (let h = 0; h < 24; h += range)
      map.append(el("small", h % 3 ? "" : h.toString().padStart(2, "0")));
    const detail = el("p", "Toca una casilla para ver el tiempo.", "tiny");
    s.clock.forEach((ms, i) => {
      const d = Math.floor(i / 24),
        h = i % 24;
      hours[h] += ms;
      weekday[d] += ms;
    });
    cells.forEach((ms, i) => {
      const d = Math.floor((i * range) / 24),
        h = (i * range) % 24;
      if (!h) map.append(el("small", days[d]));
      const text = days[d] + " · " + h + ":00 – " + (h + range - 1) + ":59 · " + time(ms);
      const cell = btn("", () => (detail.textContent = text));
      cell.setAttribute("aria-label", text);
      cell.title = text;
      cell.style.backgroundColor = ms
        ? "hsl(153 65% " + (85 - 65 * Math.sqrt(ms / peak)) + "%)"
        : "#e7e2d9";
      map.append(cell);
    });
    body.append(
      map,
      detail,
      el("h3", "Tu hora punta · " + hours.indexOf(Math.max(...hours)) + ":00"),
      el("p", "Tu día favorito · " + days[weekday.indexOf(Math.max(...weekday))]),
    );
    for (const [heading, values] of [
      ["Tiempo por día", days.map((d, i) => [d, weekday[i]])],
      ["Mes a mes", [...s.months].map(([m, g]) => [m, g.ms])],
    ]) {
      body.append(el("h3", heading));
      const max = Math.max(...values.map(([, v]) => v));
      for (const [label, ms] of values) {
        const line = el("div", "", "chartrow"),
          bar = el("i", "", "meter");
        bar.style.width = (100 * ms) / max + "%";
        line.append(el("span", label), bar, el("b", time(ms)));
        body.append(line);
      }
    }
  }
  function eras() {
    if (!annual) {
      const byYear = new Map();
      for (const r of rows)
        if (r.kind === "song" && r.ms) {
          if (!byYear.has(r.year)) byYear.set(r.year, []);
          byYear.get(r.year).push(r);
        }
      annual = [];
      let previous = [];
      for (const [y, items] of byYear) {
        const a = ReplayMusic.analyze(items),
          artists = a.ranking.artists.slice(0, 3).map((g) => g.key);
        annual.push({
          y,
          artists,
          tracks: a.ranking.songs.slice(0, 3).map((g) => name(g.first)),
          ms: a.ms,
          lost: previous.filter((k) => !artists.includes(k)),
        });
        previous = artists;
      }
      const all = year.value === "all" ? stats : ReplayMusic.analyze(rows);
      const end = all.plays.at(-1)?.date;
      annual.forgotten = all.ranking.songs
        .filter((g) => g.count >= 3 && end - g.last.date >= 365)
        .slice(0, 5);
      annual.back = all.comeback;
    }
    body.append(el("h2", "Tu música a través de los años"));
    if (!annual.length) body.append(el("p", "No hay canciones con tiempo de escucha."));
    const maxTime = Math.max(...annual.map((a) => a.ms), 1);
    for (const a of annual) {
      const box = el("div", "", "era");
      box.append(el("strong", a.y), el("p", time(a.ms)), el("b", a.artists.join(" · ")));
      const bar = el("div", "", "meter");
      bar.style.width = (100 * a.ms) / maxTime + "%";
      bar.title = "Tiempo frente a tu año de mayor escucha";
      box.append(bar);
      const tracks = el("ol");
      a.tracks.forEach((t) => tracks.append(el("li", t)));
      box.append(tracks);
      if (a.lost.length)
        box.append(
          el("p", "Salieron del top 3 desde el período anterior · " + a.lost.join(", "), "tiny"),
        );
      box.append(
        btn(
          "Ver mi Replay de " + a.y,
          () => {
            year.value = a.y;
            mode = 0;
            selectYear();
            window.scrollTo(0, 0);
          },
          "solid",
        ),
      );
      body.append(box);
    }
    const back = annual.back;
    if (back)
      body.append(
        el("h2", "El gran regreso"),
        el("b", name(back.r)),
        el("p", n(back.gap) + " días · " + date(back.prev.day) + " — " + date(back.r.day)),
      );
    if (annual.forgotten.length) {
      body.append(
        el("h2", "Las que dejaste de escuchar"),
        el("p", "Al menos tres escuchas y un año de ausencia antes de tu última canción."),
      );
      for (const g of annual.forgotten)
        body.append(
          el(
            "p",
            name(g.first) + " · " + n(g.count) + " veces · Última vez el " + date(g.last.day),
            "entry",
          ),
        );
    }
  }
  function memories() {
    const field = el("input", "", "date");
    field.type = "date";
    field.value = when;
    field.setAttribute("aria-label", "Fecha de referencia");
    field.onchange = () => {
      if (field.value) {
        when = field.value;
        page = 0;
        render();
      }
    };
    body.append(
      el("h2", "Un día como hoy"),
      el("p", "Elige una fecha para ver qué escuchabas ese día en otros años."),
      field,
    );
    const hits = rows
      .filter(
        (r) =>
          r.kind === "song" &&
          r.ms &&
          r.day.slice(5) === when.slice(5) &&
          r.year < when.slice(0, 4),
      )
      .reverse();
    const diff = (r) => Number(when.slice(0, 4)) - Number(r.year);
    for (const y of [1, 3, 5, 10]) {
      const set = hits.filter((r) => diff(r) === y);
      body.append(
        el(
          "p",
          "Hace " +
            y +
            (y === 1 ? " año" : " años") +
            " · " +
            (set.length ? n(set.length) + " escuchas · " + name(set.at(-1)) : "Sin escuchas"),
          "entry",
        ),
      );
    }
    list(hits, entry);
  }
})();

// Un enlace de ejemplo solo activa datos ficticios.
if (location.hash === "#demo") document.querySelector('[data-sp="demo"]').click();
