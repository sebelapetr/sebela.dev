// The two image containers the site icon is served in: a PNG of opaque RGBA pixels and an ICO that
// carries several PNG images. Pure byte encoding with Node's zlib, no image library.
import { crc32, deflateSync } from "node:zlib";

/** An image as rows of `#rrggbb` colours, every pixel opaque. */
export interface PixelImage {
  readonly size: number;
  readonly colourAt: (x: number, y: number) => string;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, "latin1");
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, tail]);
}

/** A square 8-bit RGBA PNG, every row unfiltered. */
export function encodePng(image: PixelImage): Buffer {
  const { size } = image;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const opaque = new Map<string, Buffer>();
  for (let y = 0; y < size; y += 1) {
    // Each row starts with its filter type, 0 (none); the buffer is already zeroed.
    for (let x = 0; x < size; x += 1) {
      const colour = image.colourAt(x, y);
      let rgba = opaque.get(colour);
      if (rgba === undefined) {
        rgba = Buffer.concat([Buffer.from(colour.slice(1), "hex"), Buffer.from([255])]);
        opaque.set(colour, rgba);
      }
      rgba.copy(raw, y * stride + 1 + x * 4);
    }
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** An ICO file holding the given square PNG images (each at most 256 px), in the given order. */
export function encodeIco(
  images: readonly { readonly size: number; readonly png: Buffer }[],
): Buffer {
  const directory = Buffer.alloc(6 + images.length * 16);
  directory.writeUInt16LE(0, 0);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);
  let offset = directory.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    // A width or height of 256 is written as 0.
    directory.writeUInt8(size % 256, entry);
    directory.writeUInt8(size % 256, entry + 1);
    directory.writeUInt8(0, entry + 2); // no palette
    directory.writeUInt8(0, entry + 3); // reserved
    directory.writeUInt16LE(1, entry + 4); // colour planes
    directory.writeUInt16LE(32, entry + 6); // bits per pixel
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([directory, ...images.map(({ png }) => png)]);
}
