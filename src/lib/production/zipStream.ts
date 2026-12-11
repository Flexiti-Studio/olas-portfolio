/**
 * Minimal streaming ZIP writer (no dependency).
 *
 * Files are STORED (not compressed): the production assets are images, audio and
 * video that are already compressed, so deflate would cost CPU for ~0% gain.
 * Each entry uses a data descriptor, so its CRC and size are written after the
 * bytes and nothing has to be buffered. UTF-8 names (flag bit 11) keep names like
 * "1. Hook (30 words).wav" intact. Limit: 4 GB in total (no ZIP64).
 */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32Update(crc: number, chunk: Uint8Array): number {
  let c = crc ^ 0xffffffff;
  for (let i = 0; i < chunk.length; i++) c = CRC_TABLE[(c ^ chunk[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(d: Date) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

const MAX_ZIP_BYTES = 0xffffffff;
const FLAGS = 0x0808; // bit 3: data descriptor, bit 11: UTF-8 names

interface CentralEntry {
  name: Uint8Array;
  crc: number;
  size: number;
  offset: number;
  time: number;
  date: number;
}

export type ZipSource = Uint8Array | string | ReadableStream<Uint8Array>;

/**
 * Write entries one by one into a stream writer; every write waits for the reader
 * (backpressure), so a slow download never buffers the whole zip in memory. Usage:
 *   const zip = new ZipWriter(writable.getWriter()); await zip.add("a.txt", "hi"); await zip.finish();
 */
export class ZipWriter {
  private offset = 0;
  private entries: CentralEntry[] = [];
  private names = new Set<string>();
  private enc = new TextEncoder();

  private writer: WritableStreamDefaultWriter<Uint8Array>;

  constructor(writer: WritableStreamDefaultWriter<Uint8Array>) {
    this.writer = writer;
  }

  private async push(bytes: Uint8Array) {
    if (this.offset + bytes.length > MAX_ZIP_BYTES) {
      throw new Error("Zip would exceed 4 GB; download assets in smaller groups.");
    }
    this.offset += bytes.length;
    await this.writer.ready;
    await this.writer.write(bytes);
  }

  /** Make a name unique inside the zip: "a.wav" -> "a (2).wav". */
  uniqueName(name: string): string {
    if (!this.names.has(name)) return name;
    const dot = name.lastIndexOf(".");
    const slash = name.lastIndexOf("/");
    const hasExt = dot > slash + 1;
    const base = hasExt ? name.slice(0, dot) : name;
    const ext = hasExt ? name.slice(dot) : "";
    let i = 2;
    while (this.names.has(`${base} (${i})${ext}`)) i++;
    return `${base} (${i})${ext}`;
  }

  async add(rawName: string, source: ZipSource, modified = new Date()): Promise<string> {
    const nameStr = this.uniqueName(rawName);
    this.names.add(nameStr);
    const name = this.enc.encode(nameStr);
    const { time, date } = dosDateTime(modified);
    const offset = this.offset;

    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, FLAGS, true);
    header.setUint16(8, 0, true); // stored
    header.setUint16(10, time, true);
    header.setUint16(12, date, true);
    // crc / sizes are zero here; they follow in the data descriptor
    header.setUint16(26, name.length, true);
    header.setUint16(28, 0, true);
    await this.push(new Uint8Array(header.buffer));
    await this.push(name);

    let crc = 0;
    let size = 0;
    const write = async (chunk: Uint8Array) => {
      if (!chunk.length) return;
      crc = crc32Update(crc, chunk);
      size += chunk.length;
      await this.push(chunk);
    };

    if (typeof source === "string") await write(this.enc.encode(source));
    else if (source instanceof Uint8Array) await write(source);
    else {
      const reader = source.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) await write(value);
      }
    }

    const dd = new DataView(new ArrayBuffer(16));
    dd.setUint32(0, 0x08074b50, true);
    dd.setUint32(4, crc, true);
    dd.setUint32(8, size, true);
    dd.setUint32(12, size, true);
    await this.push(new Uint8Array(dd.buffer));

    this.entries.push({ name, crc, size, offset, time, date });
    return nameStr;
  }

  async finish() {
    const cdStart = this.offset;
    for (const e of this.entries) {
      const v = new DataView(new ArrayBuffer(46));
      v.setUint32(0, 0x02014b50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 20, true);
      v.setUint16(8, FLAGS, true);
      v.setUint16(10, 0, true);
      v.setUint16(12, e.time, true);
      v.setUint16(14, e.date, true);
      v.setUint32(16, e.crc, true);
      v.setUint32(20, e.size, true);
      v.setUint32(24, e.size, true);
      v.setUint16(28, e.name.length, true);
      // extra, comment, disk, attrs = 0
      v.setUint32(42, e.offset, true);
      await this.push(new Uint8Array(v.buffer));
      await this.push(e.name);
    }
    const cdSize = this.offset - cdStart;
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, this.entries.length, true);
    end.setUint16(10, this.entries.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, cdStart, true);
    await this.push(new Uint8Array(end.buffer));
    await this.writer.close();
  }
}
