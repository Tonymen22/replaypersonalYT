// El análisis recibe datos ya leídos. El ZIP y sus campos privados no pasan a la interfaz.
const ReplayMusic = (() => {
  const dayMs = 86400000;
  const { limit, fail, unpack, zipEntries } = ReplayArchive;
  const clean = (s) => (typeof s === "string" ? s.trim() : "");
  function normalize(r) {
    if (!r || typeof r !== "object") return;
    const stamp = Date.parse(r.ts || clean(r.endTime).replace(" ", "T") + "Z");
    const ms = r.ms_played ?? r.msPlayed;
    if (!Number.isFinite(stamp) || !Number.isSafeInteger(ms) || ms < 0) return;
    const song = clean(r.master_metadata_track_name) || clean(r.trackName);
    const episode = clean(r.episode_name) || clean(r.episodeName);
    const book = clean(r.audiobook_title);
    const kind =
      episode || r.spotify_episode_uri
        ? "pod"
        : book || r.audiobook_uri || r.audiobook_chapter_uri
          ? "book"
          : song
            ? "song"
            : "other";
    const title =
      kind === "pod" ? episode : kind === "book" ? clean(r.audiobook_chapter_title) || book : song;
    const artist =
      kind === "pod"
        ? clean(r.episode_show_name) || clean(r.podcastName)
        : kind === "book"
          ? book
          : clean(r.master_metadata_album_artist_name) || clean(r.artistName);
    const uri = clean(r.spotify_track_uri || r.spotify_episode_uri || r.audiobook_chapter_uri);
    return {
      stamp,
      ms,
      kind,
      title: title || "Sin título",
      artist,
      album: clean(r.master_metadata_album_album_name),
      key: uri || JSON.stringify([kind, title, artist]),
      skip: typeof r.skipped === "boolean" ? r.skipped : null,
      done: r.reason_end === "trackdone",
      reason: clean(r.reason_end),
      shuffle: typeof r.shuffle === "boolean" ? r.shuffle : null,
      offline: typeof r.offline === "boolean" ? r.offline : null,
      platform: clean(r.platform),
    };
  }
  async function read(files, status) {
    const entries = [];
    for (const file of files) {
      if (/\.zip$/i.test(file.name)) {
        const parts = (await zipEntries(file)).filter((e) =>
          /^streaming[_ ]?history.*\.json$/i.test(e.name.split("/").pop()),
        );
        if (!parts.length)
          fail(
            "No encontré los JSON de Spotify en este ZIP. Elige el historial de reproducción ampliado.",
          );
        entries.push(...parts);
      } else entries.push({ name: file.name, file, size: file.size });
    }
    if (entries.reduce((n, e) => n + e.size, 0) > limit)
      fail("El historial supera los 320 MiB. Prueba con menos años en archivos JSON.");
    const rows = [],
      seen = new Map();
    let invalid = 0,
      duplicates = 0;
    for (const [i, e] of entries.entries()) {
      status("Abriendo historial " + (i + 1) + " de " + entries.length + "…");
      await new Promise((resolve) => setTimeout(resolve, 5));
      const text = await unpack(e);
      let data;
      try {
        data = JSON.parse(text.replace(/^\uFEFF/, ""));
      } catch {
        fail("JSON ilegible. Vuelve a descargar la exportación original.");
      }
      if (
        !Array.isArray(data) ||
        (data.length &&
          !data.some(
            (v) => v && ((v.ts && v.ms_played != null) || (v.endTime && v.msPlayed != null)),
          ))
      )
        fail("Elige los JSON de Streaming History de Spotify.");
      for (const item of data) {
        const r = normalize(item);
        if (!r) {
          invalid++;
          continue;
        }
        if (entries.length > 1) {
          const id = r.stamp + "|" + r.ms + "|" + r.key;
          if (seen.has(id) && seen.get(id) !== i) {
            duplicates++;
            continue;
          }
          seen.set(id, i);
        }
        rows.push(r);
      }
    }
    if (!rows.length) fail("No hay escuchas válidas en esta selección.");
    return { rows, invalid, duplicates };
  }
  function calendar(rows, timeZone) {
    const fmt = new Intl.DateTimeFormat("sv-SE", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    rows.sort((a, b) => a.stamp - b.stamp);
    for (const r of rows) {
      const s = fmt.format(r.stamp);
      r.day = s.slice(0, 10);
      r.clock = s.slice(-5);
      r.year = r.day.slice(0, 4);
      r.date = Date.parse(r.day) / dayMs;
    }
  }
  const countSort = (a, b) => b.count - a.count || b.ms - a.ms;
  function add(map, key, r) {
    let g = map.get(key);
    if (!g) {
      g = {
        key,
        first: r,
        last: r,
        count: 0,
        ms: 0,
        skips: 0,
        known: 0,
        complete: 0,
        months: 0,
        month: "",
        daily: 0,
      };
      map.set(key, g);
    }
    g.count++;
    g.ms += r.ms;
    g.skips += Number(r.skip === true);
    g.known += Number(r.skip !== null);
    g.complete += Number(r.done);
    const month = r.day.slice(0, 7);
    if (g.month !== month) {
      g.month = month;
      g.months++;
    }
    g.daily = g.last.day === r.day ? g.daily + 1 : 1;
    g.last = r;
    return g;
  }
  const keys = {
    songs: (r) => r.key,
    artists: (r) => r.artist,
    albums: (r) => (r.album ? JSON.stringify([r.album, r.artist]) : ""),
  };
  function analyze(rows) {
    const groups = { songs: new Map(), artists: new Map(), albums: new Map() },
      days = new Map(),
      months = new Map(),
      clock = Array(168).fill(0);
    const plays = rows.filter((r) => r.kind === "song" && r.ms > 0);
    let ms = 0,
      skips = 0,
      known = 0,
      complete = 0,
      reasons = 0,
      repeat,
      comeback,
      streak = 0,
      best = 0,
      start,
      end;
    for (const r of plays) {
      ms += r.ms;
      skips += Number(r.skip === true);
      known += Number(r.skip !== null);
      complete += Number(r.done);
      reasons += Number(!!r.reason);
      const prev = groups.songs.get(r.key)?.last;
      if (prev && r.date - prev.date >= 365 && r.date - prev.date > (comeback?.gap || 0))
        comeback = { prev, r, gap: r.date - prev.date };
      const song = add(groups.songs, r.key, r);
      if (song.daily > (repeat?.count || 0)) repeat = { r, count: song.daily };
      if (r.artist) add(groups.artists, r.artist, r);
      if (r.album) add(groups.albums, keys.albums(r), r);
      add(days, r.day, r);
      add(months, r.day.slice(0, 7), r);
      clock[((r.date + 3) % 7) * 24 + Number(r.clock.slice(0, 2))] += r.ms;
    }
    let previous;
    for (const { first: r } of days.values()) {
      streak = r.date === previous + 1 ? streak + 1 : 1;
      if (streak > best) {
        best = streak;
        start = r.date - best + 1;
        end = r.day;
      }
      previous = r.date;
    }
    const ranking = {};
    for (const [key, map] of Object.entries(groups))
      ranking[key] = [...map.values()].sort(countSort);
    const peak = [...days.values()].sort((a, b) => b.ms - a.ms)[0];
    const loyal = ranking.artists.reduce((a, b) => (!a || b.months > a.months ? b : a), null);
    return {
      plays,
      ms,
      skips,
      known,
      complete,
      reasons,
      repeat,
      comeback,
      best,
      start,
      end,
      ranking,
      peak,
      loyal,
      days: days.size,
      months,
      clock,
    };
  }
  function demo() {
    const artists = [
      "Luna Eléctrica",
      "Mirador 7",
      "Satélite Sur",
      "Dúo Litoral",
      "Costa Azul",
      "Faro Club",
    ];
    const titles = [
      "Las luces de ayer",
      "Mar de fondo",
      "Cerca del sol",
      "Olas de papel",
      "Tren de medianoche",
      "Lado B",
      "Jardín lunar",
      "Otra ciudad",
      "Ruta violeta",
      "Abril sin fin",
      "Horas de cristal",
      "Luces del puerto",
    ];
    const rows = [];
    const now = new Date().getUTCFullYear();
    for (let year = now - 6; year < now; year++)
      for (let i = 0; i < 480; i++) {
        const j = i % 5 === 0 ? year % 6 : (i * 7 + year) % 12;
        const pod = i % 43 === 0,
          skip = i % 11 === 0 && j !== 2;
        if ((j === 0 && year > now - 6 && year < now - 1) || (j === 1 && year >= now - 2)) continue;
        rows.push(
          normalize({
            ts: new Date(
              Date.UTC(year, 0, 1 + Math.floor(i / 2), i % 3 ? 21 : 10, i % 60),
            ).toISOString(),
            ms_played: skip ? 13000 : 164000 + (i % 13) * 5000,
            skipped: skip,
            reason_end: skip ? "fwdbtn" : "trackdone",
            master_metadata_track_name: pod ? null : titles[j],
            master_metadata_album_artist_name: artists[j % 6],
            master_metadata_album_album_name: "Sesión " + ((j % 6) + 1),
            episode_name: pod ? "Café de la tarde" : null,
            episode_show_name: "Radio Ficción",
          }),
        );
      }
    return { rows };
  }
  return { read, calendar, analyze, keys, demo };
})();
