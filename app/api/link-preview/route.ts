import { NextResponse, type NextRequest } from "next/server";
import { parseLinkPreview, type LinkPreview } from "@/lib/link-preview/parse";
import {
  FetchFailedError,
  safeFetchHtml,
  UnsafeUrlError,
} from "@/lib/link-preview/safe-fetch";
import { hintsFromUrl } from "@/lib/link-preview/url-hints";

// Uses Node's DNS lookup to refuse private addresses.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/link-preview?url=<accommodation link>
 *
 * Fetches the page once and returns `{ url, siteName, name?, price?, address? }`
 * read from its published metadata, with gaps filled from the final URL
 * itself (e.g. an Expedia share link's hotel name and price). When the page
 * can't be read but the URL has hints, those are returned alone.
 * Errors: 400 bad input, 422 refused (private or non-http address),
 * 502 the page could not be fetched and the URL has no hints.
 */
const NO_STORE = { headers: { "Cache-Control": "no-store" } };

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("url");
  if (!raw || raw.length > 2048) {
    return NextResponse.json({ error: "invalid_url" }, { status: 400 });
  }
  try {
    const { url, html } = await safeFetchHtml(raw);
    const page = parseLinkPreview(html, url);
    const hints = hintsFromUrl(url);
    const preview: LinkPreview = {
      ...page,
      name: page.name ?? hints.name,
      price: page.price ?? hints.price,
      address: page.address ?? hints.address,
      // Prefer the known brand over a bare host name.
      siteName: hints.siteName ?? page.siteName,
    };
    return NextResponse.json(preview, NO_STORE);
  } catch (error) {
    if (error instanceof FetchFailedError) {
      const hints = { ...hintsFromUrl(raw), ...hintsFromUrl(error.url) };
      if (hints.name || hints.price || hints.address) {
        const preview: LinkPreview = {
          url: error.url,
          siteName:
            hints.siteName ?? new URL(error.url).hostname.replace(/^www\./, ""),
          name: hints.name,
          price: hints.price,
          address: hints.address,
        };
        return NextResponse.json(preview, NO_STORE);
      }
    }
    if (error instanceof UnsafeUrlError) {
      return NextResponse.json(
        { error: "refused", message: error.message },
        { status: 422 },
      );
    }
    return NextResponse.json({ error: "fetch_failed" }, { status: 502 });
  }
}
