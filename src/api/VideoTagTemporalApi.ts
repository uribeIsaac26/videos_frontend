import type { VideoTagTemporal } from "../types/VideoTagTemporal";
import { getTagsByName } from "./TagApi";

const API_URL = import.meta.env.VITE_API_URL;
const BASE_URL = `${API_URL}/api/video-tag-temporal`;

export const IA_PAGE_SIZE = 10;

// beforeId (opcional): solo pendientes con id menor, para seguir despues del ultimo visto
// aunque se hayan confirmado sugerencias (con numero de pagina se correrian)
export async function getAllVideosPending(
  page: number,
  size: number,
  sort: string = "id,desc",
  beforeId?: number
): Promise<{ content: VideoTagTemporal[]; totalPages: number }> {
  const params = new URLSearchParams({ page: String(page), size: String(size), sort });
  if (beforeId !== undefined) params.set("beforeId", String(beforeId));

  const response = await fetch(`${BASE_URL}/pending?${params.toString()}`, {
    credentials: "include",
  });

  if (!response.ok) {
    if (response.status === 401) {
      window.location.href = "/login";
    }
    throw new Error("Error al obtener los videos");
  }

  return response.json();
}

// Lista que recibe el reproductor desde IA: tags sugeridos resueltos a tags reales (por nombre)
export async function buildIaPlayerVideos(predictions: VideoTagTemporal[]) {
  const allNames = [...new Set(
    predictions.flatMap(p => p.tagsSuggest.split(",").map(t => t.trim()))
  )];
  const allRealTags = await getTagsByName(allNames, "VIDEO");

  return predictions.map(p => ({
    id: p.videoId,
    temporalId: p.id,
    title: `Sugerencia IA - ${p.videoId}`,
    tags: p.tagsSuggest.split(",")
      .map(t => allRealTags.find(rt => rt.name.toLowerCase() === t.trim().toLowerCase()))
      .filter(Boolean),
  }));
}
