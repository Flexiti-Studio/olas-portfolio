/** Client helpers for the production hub: types, JSON fetch, and file upload with progress. */

export interface ProductionAsset {
  id: string;
  productionId: string;
  versionId: string;
  kind: string;
  code: string | null;
  label: string;
  path: string;
  source: "upload" | "link" | "slot";
  r2Key: string | null;
  url: string | null;
  fileName: string | null;
  mimeType: string | null;
  size: number | null;
  licence: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sectionTemplate: string[];
  wordsPerMinute: number;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignSummary extends Campaign {
  contentCount: number;
  byStatus: Record<string, number>;
}

export interface StageVersion {
  id: string;
  productionId: string;
  stage: string;
  name: string;
  isCurrent: boolean;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionResource {
  id: string;
  productionId: string;
  kind: string;
  title: string;
  url: string | null;
  author: string | null;
  published: string | null;
  claims: string | null;
  section: string | null;
  status: string;
  notes: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** One content (one video) inside a campaign. */
export interface Content {
  id: string;
  campaignId: string;
  slug: string;
  title: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentSummary extends Content {
  assetCount: number;
  resourceCount: number;
  missingCount: number;
}

export interface ContentFull extends Content {
  campaign: Campaign;
  versions: StageVersion[];
  assets: ProductionAsset[];
  resources: ProductionResource[];
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, {
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

/** URL to preview or download an uploaded file through the existing R2 proxy. */
export function fileUrl(asset: ProductionAsset, download = false): string | null {
  if (asset.source === "link") return asset.url;
  if (!asset.r2Key) return null;
  return `/api/uploads?key=${encodeURIComponent(asset.r2Key)}${download ? "&download=1" : ""}`;
}

function put(url: string, file: File, onProgress?: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`R2 said ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network/CORS"));
    xhr.send(file);
  });
}

function postForm(url: string, file: File, onProgress?: (pct: number) => void): Promise<{ key: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.key) resolve(data);
        else reject(new Error(data.error || `Upload failed (${xhr.status})`));
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed (network)"));
    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

/**
 * Upload one file to R2 and return its key. Tries a direct presigned PUT first
 * (no size limit on the server); if the bucket's CORS blocks it, falls back to
 * sending the file through our API.
 */
export async function uploadFile(productionId: string, file: File, onProgress?: (pct: number) => void) {
  const endpoint = `/api/production/${productionId}/upload`;
  const { key, uploadUrl } = await api<{ key: string; uploadUrl: string }>(endpoint, {
    method: "POST",
    json: { fileName: file.name, contentType: file.type },
  });
  try {
    await put(uploadUrl, file, onProgress);
    return key;
  } catch (err) {
    console.warn("[production] direct upload failed, using server fallback:", err);
    onProgress?.(0);
    const res = await postForm(endpoint, file, onProgress);
    return res.key;
  }
}
