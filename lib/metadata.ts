export function parseMetadata(f: Record<string, string>) {
  const need = ["title", "genre", "language", "date", "copyright", "songwriters"];
  if (need.some((k) => !f[k]?.trim())) return { error: "Fill in every required field." } as const;
  if (!(Date.parse(f.date) > Date.now())) return { error: "Release date must be in the future." } as const;
  if (!["yes", "no"].includes(f.explicit) || !["none", "partly", "fully"].includes(f.ai)) return { error: "Complete the declarations." } as const;
  return {
    title: f.title.trim(),
    meta: { genre: f.genre, language: f.language, releaseDate: f.date, copyright: f.copyright, songwriters: f.songwriters,
      featured: f.featured ?? "", explicit: f.explicit === "yes", aiContent: f.ai },
  } as const;
}
