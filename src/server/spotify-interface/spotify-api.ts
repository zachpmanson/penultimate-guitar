import { TRPCError } from "@trpc/server";
import { createHash } from "node:crypto";
import memoryCache from "memory-cache";
import type { IndividualPlaylist, Track } from "@/models/models";
import type { SpotifyPlaylistResponse } from "@/types/spotify";
import type { Account } from "../account";
import { refreshUserAccessToken } from "./spotify-auth";

const PAGE_SIZE = 50;
const unavailable = "Spotify couldn’t load this playlist. Try again later.";
const reconnect = "Reconnect Spotify on your Profile and try again.";

function failure(message = unavailable) {
  return new TRPCError({ code: "INTERNAL_SERVER_ERROR", message });
}

async function request(url: string, init: RequestInit) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  } catch {
    throw failure();
  }
}

// Never reuse a user token after disconnect or relink. memory-cache takes milliseconds.
async function getToken(account?: Account) {
  const refresh = account?.spotifyRefreshToken;
  const key = refresh ? `spotify-user:${createHash("sha256").update(refresh).digest("hex")}` : "spotify-app";
  const cached: string | null = memoryCache.get(key);
  if (cached) return cached;
  let token;
  if (refresh) {
    token = await refreshUserAccessToken(refresh).catch(() => {
      throw failure(reconnect);
    });
  } else {
    const credentials = `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`;
    const response = await request("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(credentials).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    if (!response.ok) throw failure();
    token = await response.json().catch(() => null);
  }
  if (!token?.access_token) throw failure();
  if (token.expires_in > 60) memoryCache.put(key, token.access_token, (token.expires_in - 60) * 1000);
  return token.access_token as string;
}

function denied(path: string, account?: Account) {
  const message = path.startsWith("playlists/37i9dQZ")
    ? "Spotify restricts some curated playlists. Try a copy you own or Import CSV."
    : account?.spotifyRefreshToken
      ? "Spotify didn’t share this playlist. Check the link and your account’s access, or use Import CSV."
      : "Spotify didn’t share this playlist. For private playlists, connect Spotify on your Profile.";
  return new TRPCError({ code: "NOT_FOUND", message });
}

async function spotifyFetch(path: string, account?: Account) {
  const token = await getToken(account);
  const response = await request(`https://api.spotify.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 429)
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Spotify is rate limiting requests. Try again later." });
  if (response.status === 401) throw failure(account?.spotifyRefreshToken ? reconnect : unavailable);
  if (response.status === 403 || response.status === 404) throw denied(path, account);
  if (!response.ok) throw failure();
  const data = await response.json().catch(() => null);
  if (!data || data.error) throw failure();
  return data;
}

// Spotify uses item on newer integrations and track on older ones. Deleted tracks can be null.
function tracksFrom(page: any): Track[] {
  if (!Array.isArray(page?.items)) throw failure();
  return page.items.flatMap((entry: any) => {
    const track = entry?.item ?? entry?.track;
    const trackId = track?.id ?? track?.uri?.split(":").at(-1);
    if (!trackId || !track.name || !Array.isArray(track.artists) || track.is_local) return [];
    return [{ name: track.name, artists: track.artists.map((artist: { name: string }) => artist.name), trackId }];
  });
}

export namespace SpotifyApi {
  export async function getPlaylistTracks(playlistId: string, page = 0, pageSize = PAGE_SIZE, account?: Account) {
    const offset = page * pageSize;
    const path = `playlists/${playlistId}/tracks?limit=${pageSize}&offset=${offset}`;
    const data = await spotifyFetch(path, account).catch((error) => {
      if (error instanceof TRPCError && error.code === "NOT_FOUND")
        return spotifyFetch(path.replace("/tracks?", "/items?"), account);
      throw error;
    });
    return {
      items: tracksFrom(data),
      total: data.total as number,
      nextCursor: offset + pageSize < data.total ? page + 1 : undefined,
    };
  }

  export async function getPlaylist(playlistId: string, account?: Account): Promise<IndividualPlaylist> {
    const path = `playlists/${playlistId}`;
    const data = await spotifyFetch(path, account);
    if (!data.name) throw failure();
    const endpoint = data.tracks ? "tracks" : "items";
    let page = data.tracks ?? data.items;
    if (!Array.isArray(page?.items)) throw denied(path, account);
    const tracks = tracksFrom(page);
    // Count raw entries, not just playable tracks. Keep credentials on the fixed Spotify host.
    let offset = page.items.length;
    while (offset < page.total) {
      page = await spotifyFetch(`${path}/${endpoint}?limit=${PAGE_SIZE}&offset=${offset}`, account);
      tracks.push(...tracksFrom(page));
      if (!page.items.length) throw failure();
      offset += page.items.length;
    }
    if (!tracks.length)
      throw new TRPCError({ code: "NOT_FOUND", message: "This Spotify playlist has no available songs." });
    return {
      playlistId,
      name: data.name,
      image: data.images?.at(-1)?.url,
      owner: data.owner?.display_name ?? data.owner?.id ?? "Spotify",
      description: data.description ?? "",
      tracks: [...new Map(tracks.map((track) => [track.trackId, track])).values()],
    };
  }

  export async function getUserPlaylists(
    account: Account,
    page: number,
    pageSize = PAGE_SIZE
  ): Promise<SpotifyPlaylistResponse & { nextCursor?: number }> {
    if (!account.spotifyUserId || !account.spotifyRefreshToken) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Connect Spotify to list your playlists." });
    }
    const data = await spotifyFetch(`me/playlists?limit=${pageSize}&offset=${(page - 1) * pageSize}`, account);
    if (!Array.isArray(data.items)) throw failure();
    return {
      ...data,
      items: data.items
        .filter(Boolean)
        .map((playlist: any) => ({ ...playlist, tracks: playlist.tracks ?? playlist.items ?? { total: 0 } })),
      nextCursor: data.total > pageSize * page ? page + 1 : undefined,
    };
  }

  export async function getTrack(trackId: string): Promise<Track> {
    const track = await spotifyFetch(`tracks/${encodeURIComponent(trackId)}`);
    return {
      name: track.name,
      artists: track.artists.map((artist: { name: string }) => artist.name),
      trackId: track.id,
    };
  }
}
