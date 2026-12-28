(() => {
  const $ = (id) => document.getElementById(id);
  const { csv, detect, annotate, stats, clean, group, rank } = Viewing;
  const results = $("results"),
    controls = $("controls"),
    year = $("year"),
    format = $("format"),
    file = $("file");
  const el = (tag, text = "", cls = "") =>
    Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const button = (text, onclick, cls = "") => Object.assign(el("button", text, cls), { onclick });
  const n = (value) => value.toLocaleString("es-GT", { maximumFractionDigits: 1 });
  const date = (s) =>
    s
      ? new Date(s + "T12:00:00Z").toLocaleDateString("es-GT", {
          dateStyle: "medium",
          timeZone: "UTC",
        })
      : "Sin fecha";
  const options = (input, pairs, value) => {
    input.replaceChildren(...pairs.map(([k, v]) => new Option(v, k)));
    input.value = value;
  };
  const tabs = ["Resumen", "Series", "Hábitos", "Épocas", "Historial", "Top 10 GT"];
  let data = [],
    active = [],
    s,
    tab = 0,
    step = 0,
    page = 0,
    q = "",
    kind = "all",
    detail = "",
    season = "",
    previous,
    week = chartsGT.weeks.length - 1;
  const changes = new Map();
  let reading = 0;
  const top = () => $("session").scrollIntoView({ block: "start" });
  function close() {
    reading++;
    data = [];
    active = [];
    s = null;
    previous = null;
    changes.clear();
    detail = season = q = "";
    for (const element of [year, results, controls, $("warning"), $("source")])
      element.replaceChildren();
    $("paste").value = file.value = $("message").textContent = "";
    $("session").hidden = true;
    $("welcome").hidden = false;
    $("settings").open = false;
    $("about").open = false;
    window.scrollTo(0, 0);
  }
  $("close").onclick = close;
  $("up").onclick = top;
  function launch(rows, fake = false) {
    reading++;
    data = rows;
    changes.clear();
    tab = 0;
    $("message").textContent = "";
    $("paste").value = "";
    $("welcome").hidden = true;
    $("session").hidden = false;
    $("source").textContent =
      "Netflix · " +
      (fake ? "Ejemplo ficticio" : rows.length ? n(rows.length) + " reproducciones" : "Guatemala");
    $("close").textContent = fake ? "Usar mi archivo" : rows.length ? "Cerrar resumen" : "Volver";
    $("nav").hidden = $("about").hidden = !rows.length;
    window.scrollTo(0, 0);
    if (!rows.length) return go(5);
    const order = detect(rows);
    format.value = order || "mdy";
    const pending = !order;
    if (pending) {
      $("nav").hidden = $("period").hidden = true;
      const choose = (key) => {
        format.value = key;
        $("nav").hidden = false;
        prepare();
      };
      results.append(
        el("h2", "¿Cómo lees las fechas?"),
        el(
          "p",
          "Hay dos formas de interpretar las fechas de este archivo. Elige la que usa tu perfil.",
        ),
        button("Mes primero · 12/31/25", () => choose("mdy"), "wide"),
        button("Día primero · 31/12/25", () => choose("dmy"), "wide"),
      );
      return;
    }
    prepare();
  }
  function importText(text) {
    try {
      launch(csv(text));
    } catch (e) {
      $("message").textContent = e.message;
      $("message").scrollIntoView({ block: "center" });
    }
  }
  file.onchange = async () => {
    const f = file.files[0];
    file.value = "";
    if (!f) return;
    if (f.size > 32 * 1024 * 1024) {
      $("message").textContent = "Elige el archivo CSV de tu perfil, de hasta 32 MB.";
      return;
    }
    const token = ++reading;
    $("message").textContent = "Leyendo tu historial…";
    try {
      const raw = await f.arrayBuffer();
      if (token !== reading) return;
      const decoded = new TextDecoder().decode(raw);
      importText(
        decoded.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(raw) : decoded,
      );
    } catch {
      if (token === reading)
        $("message").textContent = "No pudimos abrir el archivo. Prueba a pegar el texto del CSV.";
    }
  };
  $("demo").onclick = () => launch(Viewing.demo(), true);
  $("read").onclick = () => importText($("paste").value);
  $("publicChart").onclick = () => launch([]);
  function prepare() {
    annotate(data, format.value, changes);
    const years = [...new Set(data.filter((r) => r.day).map((r) => r.day.slice(0, 4)))]
      .sort()
      .reverse();
    options(year, [["all", "Todos los años"], ...years.map((y) => [y, y])], "all");
    filter();
  }
  function filter() {
    active = year.value === "all" ? data : data.filter((r) => r.day.startsWith(year.value));
    s = stats(active);
    go(tab);
  }
  format.onchange = prepare;
  year.onchange = filter;
  tabs.forEach((t, i) => $("nav").append(button(t, () => go(i))));
  function go(i) {
    tab = i;
    page = step = 0;
    detail = season = q = "";
    kind = "all";
    previous = null;
    paint();
  }
  function paint() {
    Array.from($("nav").children).forEach((b, i) => b.setAttribute("aria-pressed", i === tab));
    $("period").hidden = tab === 3 || tab === 5;
    const missing = data.length ? data.filter((r) => !r.day).length : 0;
    $("warning").textContent =
      missing && tab !== 5
        ? n(missing) +
          " fechas sin interpretar. Revisa Fechas o consulta el historial de todos los años."
        : "";
    controls.replaceChildren();
    function select(label, pairs, value, fn) {
      const node = el("select");
      options(node, pairs, value);
      node.setAttribute("aria-label", label);
      node.onchange = () => {
        fn(node.value);
        page = 0;
        render();
      };
      controls.append(node);
    }
    if (detail) {
      controls.append(button("← Volver", back), el("h2", detail));
      const seasons = [
        ...new Set(active.filter((r) => r.name === detail).map((r) => r.season || "Sin temporada")),
      ].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
      if (seasons.length > 1)
        select(
          "Temporada",
          [["", "Todas las temporadas"], ...seasons.map((k) => [k, k])],
          season,
          (v) => (season = v),
        );
    }
    if (tab === 4)
      select(
        "Tipo de contenido",
        [
          ["all", "Todo el historial"],
          ["series", "Episodios"],
          ["other", "Otros títulos"],
          ["unknown", "Sin identificar"],
          ["estimate", "Agrupaciones sugeridas"],
          ["missing", "Sin fecha válida"],
        ],
        kind,
        (v) => (kind = v),
      );
    if (tab === 1 || tab === 4) {
      const input = el("input");
      input.type = "search";
      input.placeholder = detail
        ? "Buscar capítulo…"
        : tab === 1
          ? "Buscar serie…"
          : "Buscar título o fecha…";
      input.value = q;
      input.setAttribute("aria-label", input.placeholder);
      input.oninput = () => {
        q = input.value;
        page = 0;
        render();
      };
      controls.append(input);
    }
    render();
  }
  function openSeries(name) {
    previous = { tab, step, page, q };
    tab = 1;
    detail = name;
    page = 0;
    q = season = "";
    paint();
    top();
  }
  function back() {
    if (previous) ({ tab, step, page, q } = previous);
    previous = null;
    detail = season = "";
    paint();
    top();
  }
  function render() {
    results.replaceChildren();
    [stories, series, habits, eras, history, charts][tab]();
  }
  function list(items, draw) {
    if (!items.length) {
      results.append(
        el("p", "No hay resultados en esta selección. Prueba con otro año o cambia el filtro."),
      );
      return;
    }
    const pages = Math.ceil(items.length / 10);
    page = Math.min(page, pages - 1);
    results.append(
      el("p", n(items.length) + " resultados · Página " + (page + 1) + " de " + pages, "tiny"),
    );
    for (let i = page * 10; i < Math.min(items.length, page * 10 + 10); i++)
      results.append(draw(items[i], i));
    if (pages < 2) return;
    function jump(i) {
      page = Math.max(0, Math.min(pages - 1, i));
      render();
      results.scrollIntoView();
    }
    const nav = el("div", "", "row pages"),
      field = el("input");
    Object.assign(field, { type: "number", min: 1, max: pages, value: page + 1 });
    field.setAttribute("aria-label", "Página");
    field.onchange = () => jump(Math.round(Number(field.value) || 1) - 1);
    nav.append(
      Object.assign(
        button("Anterior", () => jump(page - 1)),
        { disabled: !page },
      ),
      field,
      Object.assign(
        button("Siguiente", () => jump(page + 1)),
        { disabled: page === pages - 1 },
      ),
    );
    results.append(nav);
  }
  function facts(items) {
    const grid = el("div", "", "facts");
    for (const [value, text] of items) {
      const tile = el("div");
      tile.append(el("strong", n(value)), el("span", text));
      grid.append(tile);
    }
    results.append(grid);
  }
  function stories() {
    const { dates, series, marathon, busiest, returning, active: loyal } = s;
    const cards = [
      [
        "¿Otro capítulo?",
        n(active.length),
        "reproducciones en " + n(dates.length) + " días con actividad.",
        dates.length
          ? date(dates[0]) + " — " + date(dates.at(-1))
          : "Consulta las fechas en Historial.",
      ],
    ];
    if (dates.length) {
      const first = s.days.get(dates[0]);
      cards.push([
        "Tu primer día",
        date(dates[0]),
        first[0].title,
        first.length === 1
          ? "Primer título disponible."
          : "Uno de los " + first.length + " títulos de esa fecha.",
      ]);
    }
    if (series.length) {
      const [name, rows] = series[0];
      cards.push([
        "La que más viste",
        name,
        n(rows.length) + " reproducciones de episodios.",
        n(new Set(rows.map((r) => r.title)).size) + " títulos de episodio diferentes.",
        name,
      ]);
    }
    if (marathon)
      cards.push([
        "Tu mayor maratón",
        n(marathon.count),
        "episodios distintos de " + marathon.name + " en un día.",
        date(marathon.date),
        marathon.name,
      ]);
    if (busiest)
      cards.push([
        "El día más intenso",
        n(busiest[1].length),
        "reproducciones el " + date(busiest[0]) + ".",
        busiest[1][0].title,
      ]);
    if (s.longest)
      cards.push([
        "Tu mejor racha",
        n(s.longest),
        s.longest === 1 ? "día con actividad." : "días seguidos viendo Netflix.",
        date(s.start) + " — " + date(s.end),
      ]);
    if (loyal?.[1] > 1)
      cards.push([
        "Año tras año",
        loyal[0],
        "Aparece en " + loyal[1] + " años distintos.",
        "La serie que te acompañó durante más años.",
        loyal[0],
      ]);
    if (returning)
      cards.push([
        "Volviste después de…",
        n(returning.gap) + " días",
        returning.name,
        date(returning.from) + " — " + date(returning.date),
        returning.name,
      ]);
    if (s.repeats.length)
      cards.push([
        "Ese título te suena",
        s.repeats[0][0],
        n(s.repeats[0][1].length) + " apariciones del mismo título.",
        "Se compara el título completo de cada entrada.",
      ]);
    const [title, hero, sub, note, show] = cards[step];
    const color = ["#c7b6ff", "#ffadb8", "#fdeb8d", "#a5ecd8", "#ffad86"][step % 5];
    const card = el("article", "", "poster tvstory"),
      bar = el("div", "", "steps");
    card.style.backgroundColor = color;
    cards.forEach((_, i) => bar.append(el("i", "", i <= step ? "on" : "")));
    card.append(
      bar,
      el(
        "div",
        (year.value === "all" ? "Tu historia" : year.value) +
          " · " +
          (step + 1) +
          " de " +
          cards.length,
        "label",
      ),
      el("h2", title, "storytitle"),
      el("strong", hero, hero.length > 10 ? "compact" : "number"),
      el("p", sub, "statline"),
      el("div", note, "award"),
    );
    if (show) card.append(button("Explorar episodios", () => openSeries(show), "solid"));
    const nav = el("div", "", "row pages");
    nav.append(
      Object.assign(
        button("Anterior", () => {
          step--;
          render();
        }),
        { disabled: !step },
      ),
      button(
        step === cards.length - 1 ? "Otra vuelta" : "Siguiente →",
        () => {
          step = (step + 1) % cards.length;
          render();
        },
        "solid",
      ),
    );
    results.append(card, nav);
    ReplayShare.attach(results, "Netflix", year.value, title, hero, sub, note, color);
    facts([
      [series.length, "series agrupadas"],
      [s.episodes.length, "vistas de episodios"],
      [s.marathons, "maratones"],
      [s.repeats.length, "títulos repetidos"],
      [active.filter((r) => r.kind === "other").length, "otros títulos"],
      [active.filter((r) => r.kind === "unknown").length, "sin identificar"],
    ]);
    if (series.length) {
      results.append(el("h2", "Tu top 5"));
      series.slice(0, 5).forEach((pair, i) => results.append(rankRow(pair, i)));
      results.append(
        button(
          "Ver todas las series",
          () => {
            go(1);
            top();
          },
          "wide",
        ),
      );
    }
  }
  function rankRow([name, items], i) {
    const row = button("", () => openSeries(name), "ranking");
    const label = el("span", name),
      meter = el("i", "", "meter");
    meter.style.width = (100 * items.length) / s.series[0][1].length + "%";
    label.append(
      meter,
      el(
        "small",
        n(new Set(items.map((r) => r.title)).size) +
          " títulos de episodio" +
          (items.some((r) => r.estimated) ? " · Sugerida" : ""),
      ),
    );
    row.append(
      el("span", String(i + 1).padStart(2, "0"), "rank"),
      label,
      el("b", n(items.length) + " ›"),
    );
    return row;
  }
  function series() {
    const term = clean(q);
    if (!detail) {
      results.append(
        el("h2", "Tus series más vistas"),
        el(
          "p",
          "Ordenadas por reproducciones. Elige una serie para explorar sus temporadas y episodios.",
          "tiny",
        ),
      );
      list(
        s.series.filter(([name]) => clean(name).includes(term)),
        rankRow,
      );
      return;
    }
    const items = active.filter(
      (r) =>
        r.name === detail &&
        (!season || (r.season || "Sin temporada") === season) &&
        r.words.includes(term),
    );
    const days = [...new Set(items.map((r) => r.day).filter(Boolean))].sort();
    if (days.length)
      results.append(
        el(
          "p",
          date(days[0]) + " — " + date(days.at(-1)) + " · " + days.length + " días activos",
          "tiny",
        ),
      );
    list(items.sort(newest), entry);
  }
  const newest = (a, b) => b.day.localeCompare(a.day) || a.index - b.index;
  function entry(r) {
    const node = el("div", "", "entry");
    node.append(
      el("b", r.title || "Sin título"),
      el(
        "p",
        (r.day ? date(r.day) : "Sin fecha") +
          " · " +
          (r.name || (r.kind === "unknown" ? "Sin identificar" : "Otro título")) +
          (r.estimated ? " · Sugerida" : ""),
        "tiny",
      ),
    );
    const more = el("details");
    more.append(
      el("summary", "Detalle y agrupación", "tiny"),
      el("p", "Fila " + n(r.index + 1) + " · Fecha original " + r.raw, "tiny"),
    );
    if (r.cluster) {
      const input = el("input");
      input.placeholder = "Nombre de la serie";
      input.setAttribute("aria-label", "Nombre de la serie");
      input.value = r.name || r.cluster;
      const change = (value) => {
        if (value === null) changes.delete(r.cluster);
        else changes.set(r.cluster, value);
        annotate(data, format.value, changes);
        s = stats(active);
        go(4);
        top();
      };
      more.append(
        el(
          "p",
          "Se aplicará a todos los títulos del grupo «" + r.cluster + "» solo en esta sesión.",
          "tiny",
        ),
        input,
        button("Agrupar como serie", () => {
          if (input.value.trim()) change(input.value.trim());
        }),
      );
      if (r.name) more.append(button("Separar títulos", () => change("")));
      if (changes.has(r.cluster)) more.append(button("Deshacer ajuste", () => change(null)));
    }
    node.append(more);
    return node;
  }
  function history() {
    const term = clean(q);
    list(
      active
        .filter(
          (r) =>
            (kind === "all" ||
              kind === r.kind ||
              (kind === "estimate" && r.estimated) ||
              (kind === "missing" && !r.day)) &&
            r.words.includes(term),
        )
        .sort(newest),
      entry,
    );
  }
  function habits() {
    if (!s.dated.length) {
      results.append(el("p", "Para ver el calendario hacen falta fechas válidas."));
      return;
    }
    const days = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
    const counts = days.map(() => 0);
    s.dated.forEach((r) => counts[(new Date(r.day).getUTCDay() + 6) % 7]++);
    const max = Math.max(...counts);
    results.append(
      el("h2", "Tu día favorito · " + days[counts.indexOf(max)]),
      el("p", "Reproducciones por día de la semana."),
    );
    days.forEach((d, i) => {
      const line = el("div", "", "chartrow"),
        meter = el("i", "", "meter");
      meter.style.width = (100 * counts[i]) / max + "%";
      line.append(el("span", d), meter, el("b", n(counts[i])));
      results.append(line);
    });
    const months = group(s.dated, (r) => r.day.slice(0, 7));
    const peak = Math.max(...Array.from(months.values(), (list) => list.length));
    results.append(
      el("h2", "Tu calendario de Netflix"),
      el(
        "p",
        "El color más intenso indica más reproducciones. Elige un mes para ver tu serie favorita.",
        "tiny",
      ),
    );
    const names = [
      "Ene",
      "Feb",
      "Mar",
      "Abr",
      "May",
      "Jun",
      "Jul",
      "Ago",
      "Sep",
      "Oct",
      "Nov",
      "Dic",
    ];
    for (const y of new Set(s.dates.map((v) => v.slice(0, 4)).reverse())) {
      const grid = el("div", "", "months");
      const note = el("p", "", "tiny");
      note.setAttribute("role", "status");
      names.forEach((name, i) => {
        const items = months.get(y + "-" + String(i + 1).padStart(2, "0")) || [];
        const cell = button("", () => {
          const hit = rank(
            items.filter((r) => r.name),
            (r) => r.name,
          )[0];
          note.textContent =
            name +
            " " +
            y +
            " · " +
            n(items.length) +
            " reproducciones" +
            (hit ? " · " + hit[0] + " (" + n(hit[1].length) + ")" : "");
        });
        cell.disabled = !items.length;
        cell.style.backgroundColor = "hsl(256 80% " + (97 - (27 * items.length) / peak) + "%)";
        cell.append(el("small", name), el("b", n(items.length)));
        grid.append(cell);
      });
      results.append(el("h3", y), grid, note);
    }
  }
  function eras() {
    results.append(
      el("h2", "La serie de cada año"),
      el("p", "Tu podio anual por reproducciones de episodios."),
    );
    const years = group(
      data.filter((r) => r.day),
      (r) => r.day.slice(0, 4),
    );
    const known = new Set();
    for (const y of [...years.keys()].sort()) {
      const items = years.get(y),
        list = rank(
          items.filter((r) => r.name),
          (r) => r.name,
        );
      const box = el("article", "", "era");
      box.append(
        el("strong", y),
        el(
          "b",
          n(items.length) +
            " reproducciones · " +
            n(list.filter(([name]) => !known.has(name)).length) +
            " series nuevas para ti",
        ),
      );
      const pod = el("ol");
      for (const [name, rows] of list.slice(0, 3))
        pod.append(el("li", name + " · " + n(rows.length)));
      list.forEach(([name]) => known.add(name));
      box.append(
        pod,
        button(
          "Ver mi " + y,
          () => {
            year.value = y;
            tab = 0;
            filter();
            top();
          },
          "solid",
        ),
      );
      results.append(box);
    }
    if (!years.size) results.append(el("p", "Sin fechas disponibles."));
  }
  function charts() {
    const weeks = chartsGT.weeks;
    const picker = el("select");
    picker.setAttribute("aria-label", "Semana del Top 10");
    options(picker, weeks.map(([d], i) => [i, date(d)]).reverse(), String(week));
    picker.onchange = () => {
      week = Number(picker.value);
      render();
    };
    const nav = el("div", "", "row pages");
    nav.append(
      Object.assign(
        button("Anterior", () => {
          week--;
          render();
        }),
        { disabled: !week },
      ),
      picker,
      Object.assign(
        button("Siguiente", () => {
          week++;
          render();
        }),
        { disabled: week === weeks.length - 1 },
      ),
    );
    results.append(
      el("h2", "Top 10 de Guatemala"),
      el(
        "p",
        "Archivo semanal de series y temporadas. De julio de 2021 a diciembre de 2026.",
        "tiny",
      ),
      nav,
    );
    const [end, indices] = weeks[week];
    const start = new Date(Date.parse(end) - 6 * 86400000).toISOString().slice(0, 10);
    const viewed = new Set(
      data.filter((r) => r.day >= start && r.day <= end && r.name).map((r) => clean(r.name)),
    );
    indices.forEach((idx, i) => {
      const [name, season] = chartsGT.titles[idx];
      const line = el("div", "", "ranking"),
        label = el("span", season || name);
      if (viewed.has(clean(name))) label.append(el("small", "También viste esta serie esa semana"));
      line.append(el("span", String(i + 1).padStart(2, "0"), "rank"), label);
      results.append(line);
    });
    const source = el("a", "Netflix Tudum ↗");
    source.href = "https://www.netflix.com/tudum/top10/guatemala/tv";
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    results.append(
      el(
        "p",
        "La comparación usa el nombre de la serie en toda tu actividad de esa semana. Los títulos traducidos pueden no coincidir.",
        "tiny",
      ),
      source,
    );
  }
})();

// Un enlace de ejemplo solo activa datos ficticios.
if (location.hash === "#demo") document.querySelector("#demo").click();
