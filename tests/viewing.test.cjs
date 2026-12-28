const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const load = (file, name) =>
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8") + ";" + name);
const v = load("viewing.js", "Viewing");
test("CSV con BOM, comas, comillas, saltos de línea y encabezados traducidos", () => {
  const rows = v.csv('\uFEFFTitle,Date\r\n"Sol, ""Luna""\ny mar","12/31/22"\r\n"Dos","01/01/23"');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].title, 'Sol, "Luna"\ny mar');
  assert.equal(v.detect(rows), "mdy");
  const es = v.csv("Fecha;Título\n31/12/2022;Primera");
  assert.equal(es[0].title, "Primera");
  assert.equal(v.detect(es), "dmy");
  assert.equal(v.detect(v.csv("Title,Date\nLuna,01/02/24")), "");
  assert.equal(v.iso("29/02/2024", "dmy"), "2024-02-29");
  assert.equal(v.iso("31/02/2024", "dmy"), "");
  assert.throws(() => v.csv('Title,Date\n"Sol,01/02/24'));
  assert.throws(() => v.csv("fecha,nombre\n1/2/24,Otra"));
});
test("Agrupa tres capítulos sin perder repeticiones, fechas ilegibles o títulos sin serie", () => {
  const rows = v.csv(
    "Title,Date\nMar: Norte: Temporada 1: Piloto,2021-12-31\nMar: Norte: Temporada 1: Piloto,2021-12-31\nMar: Norte: Temporada 1: Dos,2021-12-31\nMar: Norte: Temporada 2: Sur,2021-12-31\n : Episodio 7,2022-01-01\nMar: Norte: Temporada 3: Nieve,2023-05-04\nPelícula: Final,?",
  );
  const s = v.stats(v.annotate(rows, "mdy"));
  assert.equal(s.series[0][0], "Mar: Norte");
  assert.equal(s.episodes.length, 5);
  assert.equal(s.marathons, 1);
  assert.equal(s.marathon.count, 3);
  assert.equal(s.repeats.length, 1);
  assert.equal(s.longest, 2);
  assert.equal(s.returning.gap, 489);
  assert.equal(rows[4].kind, "unknown");
  assert.equal(rows[6].kind, "other");
  assert.equal(rows[6].day, "");
  assert.equal(rows.length, 7);
});
test("Permite corregir una agrupación estimada sin tocar los textos", () => {
  const rows = v.csv(
    "Title,Date\nRío: Luz,1/1/24\nRío: Sur,1/2/24\nRío: Faro,1/3/24\nRío: Costa,1/4/24",
  );
  v.annotate(rows, "mdy");
  assert.ok(rows.every((r) => r.estimated));
  v.annotate(rows, "mdy", new Map([["Río", ""]]));
  assert.ok(rows.every((r) => r.kind === "other"));
  assert.equal(rows[3].title, "Río: Costa");
});
test("El archivo público tiene diez puestos por semana y está ordenado", () => {
  const { weeks, titles } = load("guatemala.js", "chartsGT");
  assert.ok(weeks.length > 250);
  for (const [i, [date, ranks]] of weeks.entries()) {
    assert.equal(ranks.length, 10);
    assert.ok(ranks.every((index) => titles[index]?.[0]));
    if (i) assert.equal(Date.parse(date) - Date.parse(weeks[i - 1][0]), 604800000);
  }
});
