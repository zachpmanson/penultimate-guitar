import { z } from "zod";
import { SpotifyApi } from "../spotify-interface/spotify-api";
import { getOrCreateAccountByUsername } from "../account";
import type { Context } from "../context";
import { createRouter, publicProcedure } from "../trpc";

const playlistId = z.string().regex(/^[a-zA-Z0-9]{22}$/, "Invalid Spotify playlist link.");

async function loadPlaylist(ctx: Context, id: string, save: boolean) {
  const account = ctx.user ? await getOrCreateAccountByUsername(ctx.user) : undefined;
  const playlist = await SpotifyApi.getPlaylist(id, account);
  if (save && account) {
    const key = { name: playlist.name, userId: account.id };
    const source = { playlistUrl: id, imageUrl: playlist.image };
    await ctx.prisma.folder.upsert({
      where: { name_userId: key },
      create: { ...key, ...source },
      update: source,
    });
  }
  return playlist;
}

export const spotifyRouter = createRouter({
  getPlaylistTracks: publicProcedure
    .input(
      z.object({
        playlistId,
        cursor: z.number().int().min(0).optional(),
        pageSize: z.number().int().min(1).max(50).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const account = ctx.user ? await getOrCreateAccountByUsername(ctx.user) : undefined;
      return SpotifyApi.getPlaylistTracks(input.playlistId, input.cursor, input.pageSize, account);
    }),
  getPlaylist: publicProcedure
    .input(z.object({ playlistId, save: z.boolean().optional() }))
    .query(({ ctx, input }) => loadPlaylist(ctx, input.playlistId, !!input.save)),
  getPlaylistLazy: publicProcedure
    .input(z.object({ playlistId }))
    .mutation(({ ctx, input }) => loadPlaylist(ctx, input.playlistId, true)),
});

export type SpotifyRouter = typeof spotifyRouter;
