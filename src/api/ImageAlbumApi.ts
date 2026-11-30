import type { EstadoAlbum, ImageAlbumDetail, PagedImageAlbums } from "../types/ImageAlbum";

const API_URL = import.meta.env.VITE_API_URL;
const BASE_URL = `${API_URL}/api/image-albums`;

export const ALBUM_PAGE_SIZE = 24;

/** Lanza un Error con el mensaje del backend (400 de validacion) cuando viene en el cuerpo. */
async function verificar(response: Response, mensajePorDefecto: string): Promise<void> {
    if (response.ok) return;
    if (response.status === 401) window.location.href = "/login";
    let mensaje = mensajePorDefecto;
    try {
        const cuerpo = await response.json();
        if (cuerpo?.message) mensaje = cuerpo.message;
    } catch {
        // cuerpo vacio o no JSON
    }
    throw new Error(mensaje);
}

async function patch(url: string, mensaje: string, body?: unknown): Promise<Response> {
    const response = await fetch(url, {
        method: "PATCH",
        credentials: "include",
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    await verificar(response, mensaje);
    return response;
}

export async function getAlbums(
    estado: EstadoAlbum,
    page: number,
    size: number = ALBUM_PAGE_SIZE,
    tagId?: number | null
): Promise<PagedImageAlbums> {
    const params = new URLSearchParams({
        estado,
        page: String(page),
        size: String(size),
        sort: "id,desc",
    });
    if (tagId) params.set("tagId", String(tagId));
    const response = await fetch(`${BASE_URL}?${params.toString()}`, { credentials: "include" });
    await verificar(response, "Error al obtener los álbumes");
    return response.json();
}

export async function getAlbum(id: number): Promise<ImageAlbumDetail> {
    const response = await fetch(`${BASE_URL}/${id}`, { credentials: "include" });
    await verificar(response, "Error al obtener el álbum");
    return response.json();
}

export async function confirmarAlbum(id: number): Promise<ImageAlbumDetail> {
    return (await patch(`${BASE_URL}/${id}/confirmar`, "Error al confirmar el álbum")).json();
}

export async function rechazarAlbum(id: number): Promise<void> {
    await patch(`${BASE_URL}/${id}/rechazar`, "Error al rechazar el álbum");
}

export async function reordenarAlbum(id: number, imageIds: number[]): Promise<ImageAlbumDetail> {
    return (await patch(`${BASE_URL}/${id}/orden`, "Error al guardar el orden", { imageIds })).json();
}

export async function cambiarTituloAlbum(id: number, titulo: string | null): Promise<ImageAlbumDetail> {
    return (await patch(`${BASE_URL}/${id}/titulo`, "Error al cambiar el título", { titulo })).json();
}

export async function cambiarPortadaAlbum(id: number, imageId: number): Promise<ImageAlbumDetail> {
    return (await patch(`${BASE_URL}/${id}/portada`, "Error al cambiar la portada", { imageId })).json();
}

export async function aceptarMiembro(id: number, imageId: number): Promise<ImageAlbumDetail> {
    return (await patch(`${BASE_URL}/${id}/miembros/${imageId}/aceptar`, "Error al aceptar la imagen")).json();
}

export async function rechazarMiembro(id: number, imageId: number): Promise<ImageAlbumDetail> {
    return (await patch(`${BASE_URL}/${id}/miembros/${imageId}/rechazar`, "Error al quitar la imagen")).json();
}

export async function moverMiembro(id: number, imageId: number, albumDestinoId: number): Promise<ImageAlbumDetail> {
    return (await patch(
        `${BASE_URL}/${id}/miembros/${imageId}/mover`,
        "Error al mover la imagen",
        { albumDestinoId }
    )).json();
}
