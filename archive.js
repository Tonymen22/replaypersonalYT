const ReplayArchive = (() => {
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
    return files;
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
  return { zipEntries, unpack, limit, fail };
})();
