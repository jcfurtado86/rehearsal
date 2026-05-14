import { normalizeBackgroundPath } from "@talkora/shared";

export interface BackgroundOption {
  path: string;
  nome: string;
}

function getFileLabel(path: string): string {
  const fileName = path.split("/").pop() ?? path;
  return fileName.replace(/\.[^.]+$/, "");
}

export function toBackgroundOptions(data: unknown): BackgroundOption[] {
  if (!Array.isArray(data)) return [];

  return data
    .map((item) => {
      if (!item || typeof item !== "object") return null;

      const rawPath =
        typeof item.path === "string"
          ? item.path
          : typeof item.url === "string"
            ? item.url
            : typeof item.file === "string"
              ? item.file
              : null;

      if (!rawPath) return null;

      const normalizedPath = normalizeBackgroundPath(rawPath);
      const nome =
        typeof item.nome === "string" && item.nome.trim().length > 0
          ? item.nome
          : typeof item.name === "string" && item.name.trim().length > 0
            ? item.name
            : getFileLabel(normalizedPath);

      return {
        path: normalizedPath,
        nome,
      };
    })
    .filter((item): item is BackgroundOption => item !== null);
}
