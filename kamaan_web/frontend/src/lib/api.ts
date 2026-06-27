export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  init?: RequestInit & { parseJson?: boolean }
): Promise<T> {
  const { parseJson = true, ...rest } = init || {};
  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(rest.headers || {}),
  };
  if (rest.body && typeof rest.body === 'string') {
    (headers as Record<string, string>)['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    credentials: 'include',
    ...rest,
    headers,
  });

  if (!parseJson) {
    if (!res.ok) throw new ApiError(res.statusText || 'Request failed', res.status);
    return undefined as T;
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) throw new ApiError('Invalid response', res.status);
    throw new ApiError('Response was not JSON', res.status);
  }

  if (!res.ok) {
    const msg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : res.statusText;
    throw new ApiError(msg || 'Request failed', res.status, data);
  }

  return data as T;
}

export type FooterTheme = {
  gradient_start?: string;
  gradient_end?: string;
  glow_color?: string;
  surface_color?: string;
  text_color?: string;
};

export type OurWorksGallerySlot = {
  slot: number;
  video_url?: string;
  /** Bold client line above the body copy */
  client_name?: string;
  /** 2–3 lines of body copy (character-limited in admin) */
  caption_body?: string;
  hashtag_1?: string;
  hashtag_2?: string;
  /** @deprecated use caption_body */
  caption_text?: string;
};

export type OurWorksGalleryPayload = {
  slots?: OurWorksGallerySlot[];
};

export type ServicesGalleryTile = {
  category: 'design' | 'develop' | 'market' | 'manage';
  slot: number;
  media_type?: 'image' | 'gradient';
  image_url?: string;
  thumbnail_url?: string;
  alt_text?: string;
  gradient_css?: string;
  tile_size?: 'lg' | 'sm';
};

export type ServicesGalleryPayload = {
  tiles?: ServicesGalleryTile[];
};

export type WorksProject = {
  slug: string;
  title: string;
  industry?: string;
  categories?: string;
  main_media_type?: string;
  main_media_url?: string;
  coming_soon?: number;
};

export type TrustedFoundersPayload = {
  settings?: { main_title?: string; stat_line?: string };
  videos?: { slot: number; video_url?: string; label?: string; poster_url?: string }[];
};

export type BlogPostRow = {
  slug: string;
  title?: string;
  image_url?: string;
  published_at?: string;
  author?: string;
  meta_title?: string;
  meta_excerpt?: string;
  preview_text?: string;
  content_html?: string;
  categories_list?: string[];
  reading_minutes?: number;
  read_time_minutes?: number;
  is_featured?: number;
};
