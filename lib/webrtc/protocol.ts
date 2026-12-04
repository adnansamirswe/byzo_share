import { z } from "zod";

export const CHUNK_SIZE = 64 * 1024; // 64 KB
export const BUFFER_HIGH_WATER = 512 * 1024; // 512 KB
export const BUFFER_LOW_THRESHOLD = 128 * 1024; // 128 KB

const FileMetaSchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().min(1).max(255),
    size: z.number().int().min(0),
    mimeType: z.string().max(128),
    thumbnailUrl: z.string().max(48_000).optional(),
  })
  .strict();

export const DataChannelControlSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("transfer-offer"),
      transferId: z.string().min(1).max(64),
      files: z.array(FileMetaSchema).min(1).max(200),
      totalBytes: z.number().int().min(0),
    })
    .strict(),
  z
    .object({
      type: z.literal("transfer-accept"),
      transferId: z.string().min(1).max(64),
    })
    .strict(),
  z
    .object({
      type: z.literal("transfer-decline"),
      transferId: z.string().min(1).max(64),
    })
    .strict(),
  z
    .object({
      type: z.literal("transfer-cancel"),
      transferId: z.string().min(1).max(64),
    })
    .strict(),
  z
    .object({
      type: z.literal("file-start"),
      transferId: z.string().min(1).max(64),
      fileIndex: z.number().int().min(0),
      fileId: z.string().min(1).max(64),
      name: z.string().min(1).max(255),
      size: z.number().int().min(0),
      mimeType: z.string().max(128),
    })
    .strict(),
  z
    .object({
      type: z.literal("file-end"),
      transferId: z.string().min(1).max(64),
      fileIndex: z.number().int().min(0),
      fileId: z.string().min(1).max(64),
    })
    .strict(),
  z
    .object({
      type: z.literal("transfer-complete"),
      transferId: z.string().min(1).max(64),
    })
    .strict(),
  z
    .object({
      type: z.literal("text-message"),
      id: z.string().min(1).max(64),
      text: z.string().min(1).max(64_000),
    })
    .strict(),
]);

export type DataChannelControlMessage = z.infer<typeof DataChannelControlSchema>;

/**
 * Generates a small WebP/JPEG data URL preview for images so the receiver sees
 * crisp thumbnails inside the accept sheet and file cards before streaming starts.
 */
export async function generateImageThumbnail(
  file: File,
): Promise<string | undefined> {
  if (!file.type.startsWith("image/") || file.size > 40 * 1024 * 1024) {
    return undefined;
  }
  if (typeof window === "undefined") return undefined;

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 96;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return undefined;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const dataUrl = canvas.toDataURL("image/jpeg", 0.68);
    return dataUrl.length <= 42_000 ? dataUrl : undefined;
  } catch {
    return undefined;
  }
}
