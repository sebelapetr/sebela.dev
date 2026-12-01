// Red stub: the content-block contract is not implemented yet.
import { z } from "zod";

export const contentBlockTypes: readonly string[] = [];
export const contentBlocksMaxCount = 0;
export const ContentBlockSchema = z.never();
export const ContentBlocksSchema = z.array(ContentBlockSchema);
export type ContentBlock = z.output<typeof ContentBlockSchema>;

export function contentBlocksText(blocks: readonly ContentBlock[]): string {
  throw new Error(`Not implemented for ${String(blocks.length)} blocks.`);
}
