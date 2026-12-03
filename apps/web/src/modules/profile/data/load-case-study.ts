import type { ApiClient, CaseStudy, Exploration, Project } from "@sebela/api-client";

import { coverFrom, type Cover } from "./cover";
import { readImage, readImages, type ImageMedia, type ReadInit } from "./image";

/** The record a case study explains, addressed by its kind and slug. */
export interface CaseStudyAddress {
  readonly kind: "project" | "exploration";
  readonly slug: string;
}

/** A content block exactly as the API answers it. */
type ApiBlock = CaseStudy["blocks"][number];
type ApiFigureBlock = Extract<ApiBlock, { type: "figure" }>;
type ApiGalleryBlock = Extract<ApiBlock, { type: "gallery" }>;
type ApiGalleryItem = ApiGalleryBlock["props"]["items"][number];

/** A figure block whose images are already read as the site's own media. */
export interface CaseStudyFigureBlock {
  readonly type: "figure";
  readonly props: Omit<ApiFigureBlock["props"], "imageId" | "imageDarkId"> & {
    readonly image: ImageMedia;
    /** The variant shown in the dark theme, or null when the image works in both or cannot be shown. */
    readonly imageDark: ImageMedia | null;
  };
}

/** A gallery's item whose images are already read as the site's own media. */
export type CaseStudyGalleryItem = Omit<ApiGalleryItem, "imageId" | "imageDarkId"> & {
  readonly image: ImageMedia;
  /** The variant shown in the dark theme, or null when the image works in both or cannot be shown. */
  readonly imageDark: ImageMedia | null;
};

/** A gallery block whose items' images are already read; items that cannot be shown are left out. */
export interface CaseStudyGalleryBlock {
  readonly type: "gallery";
  readonly props: Omit<ApiGalleryBlock["props"], "items"> & {
    readonly items: readonly CaseStudyGalleryItem[];
  };
}

/**
 * A block of the case study as the page shows it: every type as the API answered it, except a
 * figure and a gallery, whose images are resolved. Their own `alt` is used; the media's alt text
 * is not.
 */
export type CaseStudyBlock =
  Exclude<ApiBlock, { type: "figure" | "gallery" }> | CaseStudyFigureBlock | CaseStudyGalleryBlock;

/** The record the case study explains, exactly as the API answered it. */
export type CaseStudyRecord =
  ({ readonly kind: "project" } & Project) | ({ readonly kind: "exploration" } & Exploration);

/** The content of a case study's page, all of it from the API. */
export interface CaseStudyContent {
  readonly name: string;
  readonly headline: string;
  readonly record: CaseStudyRecord;
  /** The record's cover, shown under the page's header; null without one that can be shown. */
  readonly cover: Cover | null;
  /** The person's role and the blocks the case study is composed of, in their order. */
  readonly caseStudy: { readonly role: string; readonly blocks: readonly CaseStudyBlock[] };
}

/** What a case study's page can show: its content, no such case study, or not readable now. */
export type CaseStudyResult =
  | { readonly status: "ready"; readonly content: CaseStudyContent }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export interface LoadCaseStudyOptions {
  /** The public base the API's media addresses start with; images outside it are not shown. */
  readonly mediaBaseUrl: string;
  /** How long each request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * Reads a case study's page from the API's public routes: the person, the project or exploration it
 * explains, its cover (a dark variant only beside a cover) and the images of its figures and
 * galleries, uncached
 * and limited in time. A record that does not exist or has no case study, an address that is not a
 * slug or a person that does not exist makes the page missing; any other failed read of the person
 * or the record makes it unavailable. A cover, figure or gallery item whose image cannot be shown
 * is left out (a gallery with no item left with it),
 * and a dark variant that cannot be shown leaves the image alone in both themes, so a missing image
 * never takes the page down.
 */
export async function loadCaseStudy(
  client: ApiClient,
  address: CaseStudyAddress,
  options: LoadCaseStudyOptions,
): Promise<CaseStudyResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const init = () => ({ cache: "no-store" as const, signal: AbortSignal.timeout(timeoutMs) });
  try {
    const params = { params: { path: { slug: address.slug } } };
    const [personRead, recordRead] = await Promise.all([
      client.GET("/v1/person", init()),
      address.kind === "project"
        ? client.GET("/v1/projects/{slug}", { ...params, ...init() })
        : client.GET("/v1/explorations/{slug}", { ...params, ...init() }),
    ]);
    if (personRead.data === undefined) {
      return personRead.response.status === 404 ? { status: "missing" } : { status: "unavailable" };
    }
    if (recordRead.data === undefined) {
      const { status } = recordRead.response;
      return status === 404 || status === 400 ? { status: "missing" } : { status: "unavailable" };
    }
    const record: CaseStudyRecord =
      address.kind === "project"
        ? { kind: "project", ...(recordRead.data as Project) }
        : { kind: "exploration", ...(recordRead.data as Exploration) };
    const { caseStudy } = record;
    if (caseStudy === null) return { status: "missing" };
    const { coverId, coverDarkId } = record;
    const coverIds =
      coverId === null ? [] : coverDarkId === null ? [coverId] : [coverId, coverDarkId];
    const [blocks, coverImages] = await Promise.all([
      resolveBlocks(client, caseStudy.blocks, init, options.mediaBaseUrl),
      readImages(client, coverIds, init, options.mediaBaseUrl),
    ]);
    return {
      status: "ready",
      content: {
        name: personRead.data.name,
        headline: personRead.data.headline,
        record,
        cover: coverFrom(coverImages, coverId, coverDarkId),
        caseStudy: { role: caseStudy.role, blocks },
      },
    };
  } catch {
    return { status: "unavailable" };
  }
}

async function resolveBlocks(
  client: ApiClient,
  blocks: readonly ApiBlock[],
  init: () => ReadInit,
  mediaBaseUrl: string,
): Promise<CaseStudyBlock[]> {
  const resolved = await Promise.all(
    blocks.map((block): Promise<CaseStudyBlock | null> => {
      if (block.type === "figure") return resolveFigure(client, block, init, mediaBaseUrl);
      if (block.type === "gallery") return resolveGallery(client, block, init, mediaBaseUrl);
      return Promise.resolve(block);
    }),
  );
  return resolved.filter((block) => block !== null);
}

async function resolveFigure(
  client: ApiClient,
  block: ApiFigureBlock,
  init: () => ReadInit,
  mediaBaseUrl: string,
): Promise<CaseStudyFigureBlock | null> {
  const { imageId, imageDarkId, ...rest } = block.props;
  const [image, imageDark] = await Promise.all([
    readImage(client, imageId, init(), mediaBaseUrl),
    imageDarkId === null
      ? Promise.resolve(null)
      : readImage(client, imageDarkId, init(), mediaBaseUrl),
  ]);
  return image === null ? null : { type: "figure", props: { ...rest, image, imageDark } };
}

async function resolveGallery(
  client: ApiClient,
  block: ApiGalleryBlock,
  init: () => ReadInit,
  mediaBaseUrl: string,
): Promise<CaseStudyGalleryBlock | null> {
  const { items, ...rest } = block.props;
  const ids = items.flatMap(({ imageId, imageDarkId }) =>
    imageDarkId === null ? [imageId] : [imageId, imageDarkId],
  );
  const images = await readImages(client, ids, init, mediaBaseUrl);
  const shown = items.flatMap(({ imageId, imageDarkId, ...item }): CaseStudyGalleryItem[] => {
    const image = images.get(imageId);
    if (image === undefined) return [];
    const imageDark = imageDarkId === null ? null : (images.get(imageDarkId) ?? null);
    return [{ ...item, image, imageDark }];
  });
  return shown.length === 0 ? null : { type: "gallery", props: { ...rest, items: shown } };
}
