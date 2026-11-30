export type EstadoAlbum = "PENDIENTE" | "CONFIRMADO" | "RECHAZADO";

export interface ImageAlbumMember {
    imageId: number;
    imageUrl: string;
    title: string;
    orden: number;
    similitud: number | null;
    estado: EstadoAlbum;
}

export interface ImageAlbumSummary {
    id: number;
    titulo: string | null;
    tagId: number;
    tagName: string;
    estado: EstadoAlbum;
    portadaImageId: number | null;
    portadaUrl: string | null;
    cohesion: number | null;
    totalImagenes: number;
    pendientes: number;
    dateCreation: string;
}

export interface ImageAlbumDetail extends ImageAlbumSummary {
    miembros: ImageAlbumMember[];
}

export interface PagedImageAlbums {
    content: ImageAlbumSummary[];
    totalPages: number;
    totalElements: number;
    number: number;
}

/** Titulo visible: el script crea los albumes sin titulo. */
export function tituloAlbum(album: { id: number; titulo: string | null }): string {
    return album.titulo || `Álbum #${album.id}`;
}
