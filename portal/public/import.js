import { levels, fresh } from "./model.js";

// Read only the four XML parts used by the V3 form. Never follow external links.
async function readParts(file) {
  if (file.size > 5000000) throw Error("Selecione uma matriz V3 de até 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const u16 = (offset) => view.getUint16(offset, true),
    u32 = (offset) => view.getUint32(offset, true);
  let end = bytes.length - 22;
  while (end >= 0 && u32(end) !== 0x06054b50) end--;
  if (end < 0) throw Error("Formato XLSX inválido.");
  const parts = {},
    decoder = new TextDecoder();
  for (let n = u16(end + 10), i = u32(end + 16); n > 0; n--) {
    if (u32(i) !== 0x02014b50) throw Error("Arquivo inválido.");
    const name = decoder.decode(bytes.subarray(i + 46, i + 46 + u16(i + 28)));
    if (
      [
        "xl/sharedStrings.xml",
        "xl/worksheets/sheet2.xml",
        "xl/worksheets/sheet5.xml",
        "xl/workbook.xml",
      ].includes(name)
    ) {
      const local = u32(i + 42),
        start = local + 30 + u16(local + 26) + u16(local + 28);
      let raw = bytes.subarray(start, start + u32(i + 20));
      if (u16(i + 10) === 8) {
        const stream = new Blob([raw])
          .stream()
          .pipeThrough(new DecompressionStream("deflate-raw"));
        const chunks = [];
        let len = 0;
        for await (const chunk of stream) {
          len += chunk.byteLength;
          if (len > 4000000) throw Error("Arquivo muito grande.");
          chunks.push(chunk);
        }
        raw = await new Blob(chunks).arrayBuffer();
      }
      const text = decoder.decode(raw);
      if (text.includes("<!DOCTYPE")) throw Error("XML não permitido.");
      parts[name] = new DOMParser().parseFromString(text, "application/xml");
    }
    i += 46 + u16(i + 28) + u16(i + 30) + u16(i + 32);
  }
  return parts;
}
export async function importV3(file, data) {
  const parts = await readParts(file);
  const sheet = parts["xl/worksheets/sheet2.xml"];
  if (
    !sheet ||
    parts["xl/workbook.xml"]
      ?.querySelectorAll("sheet")[1]
      ?.getAttribute("name") !== "Autoavaliação"
  )
    throw Error("Selecione a planilha de autoavaliação Pitang V3.");
  const strings = Array.from(
    parts["xl/sharedStrings.xml"]?.querySelectorAll("si") || [],
    (el) => el.textContent,
  );
  const cells = Object.fromEntries(
    Array.from(sheet.querySelectorAll("c"), (el) => {
      const value =
        el.querySelector("v")?.textContent ??
        el.querySelector("is")?.textContent ??
        "";
      return [
        el.getAttribute("r"),
        el.getAttribute("t") === "s" ? strings[Number(value)] : value,
      ];
    }),
  );
  const p = fresh(cells.B3?.trim() || "Perfil importado");
  Object.assign(p, {
    papel: "DV",
    ponte: "DV",
    project: cells.B4 || "",
    boss: cells.D4 || "",
    nivel: levels.indexOf(cells.D3),
  });
  if (p.nivel < 0) throw Error("Informe o nível na célula D3 da planilha.");
  const threshold = Number(
    parts["xl/worksheets/sheet5.xml"]?.querySelector('c[r="B2"] v')
      ?.textContent,
  );
  if (threshold > 0 && threshold <= 1)
    p.threshold = Math.round(threshold * 100);
  const ids = new Set();
  for (let i = 8; i <= 87; i++) {
    const id = cells["A" + i];
    if (!data.tasks.some((t) => t.id === id)) continue;
    ids.add(id);
    for (const [col, field] of [
      ["C", "tech"],
      ["D", "review"],
    ]) {
      const v = cells[col + i]?.trim();
      if (!v) continue;
      if (v === "Meu projeto não exige") p[field][id] = "na";
      else if (/^[0-3](?:\s|$)/.test(v)) p[field][id] = Number(v[0]);
      else throw Error("Nota desconhecida em " + col + i);
    }
    if (cells["E" + i]) p.notes[id] = cells["E" + i];
  }
  if (ids.size !== data.tasks.length)
    throw Error("As atividades não correspondem à matriz V3.");
  return p;
}
