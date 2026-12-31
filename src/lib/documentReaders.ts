export interface DocumentReadResult {
  title: string;
  text: string;
  kind: string;
}

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const DOCUMENT_FILE_ACCEPT =
  ".txt,.md,.markdown,.json,.csv,.tsv,.log,.html,.htm,.xml,.docx,.pdf";

function decodeUtf8(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  } catch {
    const bytes = new Uint8Array(buffer);
    let out = "";
    for (const b of bytes) out += String.fromCharCode(b);
    return out;
  }
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)));
}

export function htmlToPlainText(html: string): string {
  const withoutHidden = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const withBreaks = withoutHidden
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|li|tr|h[1-6])>/gi, "\n");
  const stripped = withBreaks.replace(/<[^>]+>/g, " ");
  return decodeEntities(stripped)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function csvToReadable(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) return text.trim();
  const parseRow = (row: string): string[] => {
    const cells: string[] = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        if (quoted && row[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if ((ch === "," || ch === "\t" || ch === ";") && !quoted) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };
  const headers = parseRow(lines[0]);
  const out: string[] = [];
  for (let r = 1; r < lines.length && r <= 500; r++) {
    const cells = parseRow(lines[r]);
    const pairs = headers
      .map((h, idx) => (cells[idx] ? `${h}: ${cells[idx]}` : ""))
      .filter(Boolean);
    out.push(pairs.join(" | "));
  }
  return out.join("\n");
}

async function inflateBytes(data: Uint8Array, format: "deflate" | "deflate-raw"): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This environment cannot decompress compressed documents.");
  }
  const ds = new DecompressionStream(format);
  const buffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(buffer).set(data);
  const stream = new Blob([buffer]).stream().pipeThrough(ds);
  const out = await new Response(stream).arrayBuffer();
  return new Uint8Array(out);
}

interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  localHeaderOffset: number;
}

function readZipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const minPos = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a valid ZIP container.");
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const entries: ZipEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length) break;
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const nameBytes = bytes.slice(offset + 46, offset + 46 + nameLen);
    const name = new TextDecoder("utf-8").decode(nameBytes);
    entries.push({ name, method, compressedSize, localHeaderOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function extractZipEntry(bytes: Uint8Array, entry: ZipEntry): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lh = entry.localHeaderOffset;
  if (view.getUint32(lh, true) !== 0x04034b50) {
    throw new Error("Damaged ZIP local header.");
  }
  const nameLen = view.getUint16(lh + 26, true);
  const extraLen = view.getUint16(lh + 28, true);
  const start = lh + 30 + nameLen + extraLen;
  const data = bytes.slice(start, start + entry.compressedSize);
  if (entry.method === 0) return data;
  if (entry.method === 8) {
    try {
      return await inflateBytes(data, "deflate-raw");
    } catch {
      return await inflateBytes(data, "deflate");
    }
  }
  throw new Error(`Unsupported ZIP compression method ${entry.method}.`);
}

export async function readDocxText(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const entries = readZipEntries(bytes);
  const docEntry = entries.find((e) => e.name === "word/document.xml");
  if (!docEntry) throw new Error("DOCX file has no word/document.xml part.");
  const xmlBytes = await extractZipEntry(bytes, docEntry);
  const xml = new TextDecoder("utf-8").decode(xmlBytes);
  const withBreaks = xml
    .replace(/<w:tab\/>/g, " ")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<\/w:tr>/g, "\n");
  const text = decodeEntities(withBreaks.replace(/<[^>]+>/g, ""));
  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function decodePdfString(raw: string): string {
  return raw
    .replace(/\\([nrtbf])/g, (_, ch: string) => {
      switch (ch) {
        case "n":
          return "\n";
        case "r":
          return "\r";
        case "t":
          return "\t";
        case "b":
          return "\b";
        case "f":
          return "\f";
        default:
          return ch;
      }
    })
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => String.fromCharCode(parseInt(oct, 8)));
}

function extractPdfTextOperators(streamText: string): string {
  const parts: string[] = [];
  const textBlocks = streamText.match(/BT[\s\S]*?ET/g) ?? [streamText];
  for (const block of textBlocks) {
    const literalStrings = block.match(/\((?:\\.|[^\\()])*\)/g) ?? [];
    if (literalStrings.length === 0) continue;
    const line = literalStrings
      .map((s) => decodePdfString(s.slice(1, -1)))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (line) parts.push(line);
  }
  return parts.join("\n").trim();
}

export async function readPdfText(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  let latin1 = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    latin1 += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }

  const streams: string[] = [];
  const streamRegex = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const dataStart = match.index + match[0].length;
    const endIdx = latin1.indexOf("endstream", dataStart);
    if (endIdx < 0) break;
    const dictStart = latin1.lastIndexOf("<<", match.index);
    const dict = dictStart >= 0 ? latin1.slice(dictStart, match.index) : "";
    let chunkBytes = bytes.slice(dataStart, endIdx);
    while (chunkBytes.length > 0 && (chunkBytes[chunkBytes.length - 1] === 10 || chunkBytes[chunkBytes.length - 1] === 13)) {
      chunkBytes = chunkBytes.slice(0, -1);
    }
    if (dict.includes("/FlateDecode")) {
      let inflated: Uint8Array | null = null;
      try {
        inflated = await inflateBytes(chunkBytes, "deflate");
      } catch {
        try {
          inflated = await inflateBytes(chunkBytes, "deflate-raw");
        } catch {
          inflated = null;
        }
      }
      if (inflated) {
        streams.push(new TextDecoder("latin1").decode(inflated));
      }
    } else if (dict.includes("/Image") || dict.includes("/DCTDecode") || dict.includes("/JPXDecode")) {
      continue;
    } else {
      streams.push(new TextDecoder("latin1").decode(chunkBytes));
    }
    streamRegex.lastIndex = endIdx + 9;
  }

  const collected = streams
    .map((s) => extractPdfTextOperators(s))
    .filter(Boolean)
    .join("\n")
    .trim();

  if (collected) return collected;

  // Fallback for simple uncompressed PDFs that place text outside structured blocks.
  const fallback = extractPdfTextOperators(latin1);
  if (fallback) return fallback;
  throw new Error("No extractable text found in PDF. The file may be a scanned image.");
}

export async function readDocumentFile(file: File): Promise<DocumentReadResult> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("File is larger than the 25 MB limit.");
  }
  const name = file.name || "document";
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";

  if (ext === "docx") {
    const buffer = await file.arrayBuffer();
    const text = await readDocxText(buffer);
    if (!text.trim()) throw new Error("DOCX file contained no readable text.");
    return { title: name, text, kind: "docx" };
  }
  if (ext === "pdf") {
    const buffer = await file.arrayBuffer();
    const text = await readPdfText(buffer);
    return { title: name, text, kind: "pdf" };
  }

  const text = decodeUtf8(await file.arrayBuffer());
  if (ext === "html" || ext === "htm" || ext === "xml") {
    return { title: name, text: htmlToPlainText(text), kind: ext };
  }
  if (ext === "csv" || ext === "tsv") {
    return { title: name, text: csvToReadable(text), kind: ext };
  }
  return { title: name, text, kind: ext || "txt" };
}
