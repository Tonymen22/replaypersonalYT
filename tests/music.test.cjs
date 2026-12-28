const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const scripts = ["archive.js", "music.js"]
  .map((file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8"))
  .join(";\n");
const music = vm.runInNewContext(scripts + ";ReplayMusic", {
  TextDecoder,
  setTimeout,
  DecompressionStream,
});
const fixture = (data) => new File([JSON.stringify(data)], "history.json");
const song = {
  ts: "2024-01-01T03:30:00Z",
  master_metadata_track_name: "Lluvia",
  master_metadata_album_artist_name: "Lila",
  ms_played: 60000,
  reason_end: "trackdone",
  skipped: false,
};
const read = (...sets) => music.read(sets.map(fixture), () => {});
test("Conserva formatos distintos y separa las escuchas musicales", async () => {
  const { rows, invalid, duplicates } = await read(
    [
      song,
      { ...song, episode_name: "Voces" },
      { ...song, audiobook_title: "Libro" },
      { ...song, ms_played: 0 },
      null,
    ],
    [song],
  );
  assert.equal(rows.length, 4);
  assert.equal(duplicates, 1);
  assert.equal(invalid, 1);
  music.calendar(rows, "America/Guatemala");
  assert.equal(rows[0].day, "2023-12-31");
  assert.equal(rows[0].clock, "21:30");
  const stats = music.analyze(rows);
  assert.equal(stats.ms, 60000);
  assert.equal(stats.plays.length, 1);
  assert.equal(stats.complete, 1);
  assert.equal(stats.clock[6 * 24 + 21], 60000);
});
test("Calcula saltos, pausas, rachas y repeticiones de un día", async () => {
  const { rows } = await read([
    song,
    song,
    { ...song, ts: "2024-01-02T01:00:00Z" },
    { ...song, ts: "2025-01-02T01:00:00Z", reason_end: "fwdbtn", skipped: true },
  ]);
  music.calendar(rows, "UTC");
  const stats = music.analyze(rows);
  assert.equal(stats.skips, 1);
  assert.equal(stats.best, 2);
  assert.equal(stats.comeback.gap, 366);
  assert.equal(stats.repeat.count, 2);
  assert.equal(stats.peak.ms, 120000);
  assert.equal(stats.loyal.months, 2);
  assert.equal(stats.ranking.songs[0].complete, 3);
});
test("El formato básico no aporta señales de salto o final", async () => {
  const { rows } = await read([
    { endTime: "2023-05-01 00:30", trackName: "Faro", artistName: "Bruma", msPlayed: 1000 },
  ]);
  music.calendar(rows, "UTC");
  const stats = music.analyze(rows);
  assert.equal(stats.known, 0);
  assert.equal(stats.reasons, 0);
  assert.equal(stats.ms, 1000);
  assert.equal(rows[0].clock, "00:30");
});
test("Rechaza archivos ajenos y vacíos", async () => {
  await assert.rejects(read([{ title: "Otro archivo" }]));
  await assert.rejects(read([]));
});
