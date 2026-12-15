import { File, Paths } from 'expo-file-system';

import type { ApplicationSubmissionField } from '@/db';

export type ApplicantMediaKind = 'image' | 'video';

export type ApplicantMediaItem = {
  /** Stable document id from `application_documents`. */
  id: string;
  kind: ApplicantMediaKind;
  uri: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  /** The question this attachment was submitted against. */
  fieldLabel: string;
  fieldDescription?: string;
};

const IMAGE_EXTENSIONS = new Set([
  'avif',
  'bmp',
  'gif',
  'heic',
  'heif',
  'jpeg',
  'jpg',
  'png',
  'webp',
]);

const VIDEO_EXTENSIONS = new Set([
  '3g2',
  '3gp',
  'avi',
  'm4v',
  'mkv',
  'mov',
  'mp4',
  'mpeg',
  'mpg',
  'ogv',
  'webm',
]);

function extensionOf(fileName: string) {
  const cleanName = fileName.split(/[?#]/, 1)[0] ?? '';
  const dotIndex = cleanName.lastIndexOf('.');
  return dotIndex >= 0 ? cleanName.slice(dotIndex + 1).toLowerCase() : '';
}

/**
 * Classifies an attachment from its stored MIME type, falling back to the
 * file extension when the upload did not include a useful MIME type.
 */
export function mediaKindForFile(
  fileType: string | null | undefined,
  fileName: string,
): ApplicantMediaKind | null {
  const type = (fileType ?? '').trim().toLowerCase();

  if (type === 'image' || type.startsWith('image/')) return 'image';
  if (type === 'video' || type.startsWith('video/')) return 'video';

  const extension = extensionOf(fileName);

  if (IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (VIDEO_EXTENSIONS.has(extension)) return 'video';

  return null;
}

/**
 * Uploads can be stored as a full URI or as a path relative to the app's
 * document directory. Resolve both forms without assuming a single storage
 * backend.
 */
export function resolveAttachmentUri(
  storagePath: string | null | undefined,
): string | null {
  const value = storagePath?.trim();

  if (!value) return null;

  // file://, content://, https://, ph://, data: and similar values are
  // already usable by expo-image and expo-video.
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;

  try {
    if (value.startsWith('/')) return new File(value).uri;

    const documentFile = new File(Paths.document, value);

    if (documentFile.exists) return documentFile.uri;

    // Some upload flows copy the file into the cache directory instead of the
    // document directory before the application is saved.
    const cacheFile = new File(Paths.cache, value);

    if (cacheFile.exists) return cacheFile.uri;

    return documentFile.uri;
  } catch {
    // Let the media component surface a readable error rather than hiding
    // the attachment because the path could not be normalised.
    return value;
  }
}

export function mediaItemsForField(
  field: ApplicationSubmissionField,
): ApplicantMediaItem[] {
  const items: ApplicantMediaItem[] = [];

  for (const document of field.documents) {
    const kind = mediaKindForFile(document.fileType, document.fileName);

    if (!kind) continue;

    const uri = resolveAttachmentUri(document.storagePath);

    if (!uri) continue;

    items.push({
      id: document.id,
      kind,
      uri,
      fileName: document.fileName,
      fileType: document.fileType,
      fileSize: document.fileSize,
      fieldLabel: field.label,
      fieldDescription: field.description,
    });
  }

  return items;
}
