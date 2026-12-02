import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ALBUM_PAGE_SIZE, getAlbums } from "../api/ImageAlbumApi";
import { getAllTags } from "../api/TagApi";
import AlbumCard from "../components/AlbumCard";
import GalleryMenu from "../components/GalleryMenu";
import UserMenu from "../components/UserMenu";
import type { EstadoAlbum, ImageAlbumSummary } from "../types/ImageAlbum";
import type { Tag } from "../types/Tag";

const PESTANAS: { estado: EstadoAlbum; etiqueta: string }[] = [
    { estado: "PENDIENTE", etiqueta: "Pendientes" },
    { estado: "CONFIRMADO", etiqueta: "Confirmados" },
];

function AlbumListPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const estado: EstadoAlbum = searchParams.get("estado") === "CONFIRMADO" ? "CONFIRMADO" : "PENDIENTE";
    const page = Number(searchParams.get("page")) || 0;
    const tagParam = searchParams.get("tag");
    const tagId = tagParam ? Number(tagParam) : null;

    const [albums, setAlbums] = useState<ImageAlbumSummary[]>([]);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);
    const [tags, setTags] = useState<Tag[]>([]);
    const [cargando, setCargando] = useState(false);

    const actualizarParams = (cambios: Record<string, string | null>) => {
        const params: Record<string, string> = { estado, page: String(page) };
        if (tagParam) params.tag = tagParam;
        for (const [clave, valor] of Object.entries(cambios)) {
            if (valor === null) delete params[clave];
            else params[clave] = valor;
        }
        setSearchParams(params);
    };

    useEffect(() => {
        getAllTags(0, 1000, "IMAGE")
            .then(response => setTags(response.content || response))
            .catch(console.error);
    }, []);

    useEffect(() => {
        setCargando(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        getAlbums(estado, page, ALBUM_PAGE_SIZE, tagId)
            .then(data => {
                // La pagina quedo vacia (se confirmaron/rechazaron sus albumes): ir a la ultima valida
                if (data.content.length === 0 && page > 0 && data.totalPages > 0) {
                    actualizarParams({ page: String(data.totalPages - 1) });
                    return;
                }
                setAlbums(data.content);
                setTotalPages(data.totalPages);
                setTotalElements(data.totalElements);
            })
            .catch(error => console.error("Error cargando álbumes", error))
            .finally(() => setCargando(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [estado, page, tagParam]);

    return (
        <div className="page-container">
            <header className="main-header">
                <div className="header-top-row">
                    <div className="title-filter-group">
                        <h1>Álbumes ({totalElements})</h1>
                        <select
                            className="sort-select"
                            value={tagParam || ""}
                            onChange={e => actualizarParams({ tag: e.target.value || null, page: "0" })}
                            data-testid="album-list-tag-select"
                        >
                            <option value="">Todos los tags</option>
                            {tags.map(tag => (
                                <option key={tag.id} value={tag.id}>{tag.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="menu-container" style={{ display: "flex", gap: "10px" }}>
                        <GalleryMenu />
                        <UserMenu />
                    </div>
                </div>
            </header>

            <div className="album-tabs">
                {PESTANAS.map(p => (
                    <button
                        key={p.estado}
                        className={`album-tab ${estado === p.estado ? "active" : ""}`}
                        onClick={() => actualizarParams({ estado: p.estado, page: "0" })}
                        data-testid={`album-list-tab-${p.estado.toLowerCase()}`}
                    >
                        {p.etiqueta}
                    </button>
                ))}
            </div>

            {!cargando && albums.length === 0 && (
                <p className="album-empty">
                    {estado === "PENDIENTE"
                        ? "No hay álbumes pendientes. Genéralos con generar_albumes.py <tag>."
                        : "Todavía no hay álbumes confirmados."}
                </p>
            )}

            <div className="album-grid">
                {albums.map(album => <AlbumCard key={album.id} album={album} />)}
            </div>

            {totalPages > 1 && (
                <div className="pagination-container">
                    <button
                        className="pagination-button"
                        disabled={page === 0}
                        onClick={() => actualizarParams({ page: String(page - 1) })}
                        data-testid="album-list-prev-button"
                    >
                        ◀ Anterior
                    </button>
                    <span>Página {page + 1} de {totalPages}</span>
                    <button
                        className="pagination-button"
                        disabled={page + 1 >= totalPages}
                        onClick={() => actualizarParams({ page: String(page + 1) })}
                        data-testid="album-list-next-button"
                    >
                        Siguiente ▶
                    </button>
                </div>
            )}
        </div>
    );
}

export default AlbumListPage;
