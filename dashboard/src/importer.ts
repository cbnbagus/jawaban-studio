// Is the verse inside the voice-over text (ignoring punctuation and capitals)?
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9']/g, "");
const tokens = (s: string) => s.split(/\s+/).map(norm).filter(Boolean);

export const verseInScript = (script: string, verse: string) => {
  const v = tokens(verse).join(" ");
  return v.length > 0 && ` ${tokens(script).join(" ")} `.includes(` ${v} `);
};
