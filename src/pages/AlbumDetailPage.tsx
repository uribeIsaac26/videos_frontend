import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
    ALBUM_PAGE_SIZE,
    aceptarMiembro,
    cambiarPortadaAlbum,
    cambiarTituloAlbum,
    confirmarAlbum,
    getAlbum,
    getAlbums,
    moverMiembro,
    rechazarAlbum,
    rechazarMiembro,
    reordenarAlbum,
} from "../api/ImageAlbumApi";
import AuthImage from "../components/AuthImage";
import type { ImageAlbumDetail, ImageAlbumMember, ImageAlbumSummary } from "../types/ImageAlbum";
import { tituloAlbum } from "../types/ImageAlbum";

const IMAGENES_POR_PAGINA = 20;

function mensajeError(error: unknown, porDefecto: string): string {
    return error instanceof Error ? error.message : porDefecto;
}

function AlbumDetailPage() {
    const { id } = useParams();
    const albumId = Number(id);
    const navigate = useNavigate();
    const location = useLocation();
    const from: string = location.state?.from || "/gallery/albums";
    const [searchParams, setSearchParams] = useSearchParams();
    const paginaParam = Number(searchParams.get("page")) || 0;

    const [album, setAlbum] = useState<ImageAlbumDetail | null>(null);
    const [orden, setOrden] = useState<number[]>([]);           // copia local para drag and drop
    const [ocupado, setOcupado] = useState(false);
    const [arrastrando, setArrastrando] = useState<number | null>(null);
    const [destinoArrastre, setDestinoArrastre] = useState<number | null>(null);
    const [editandoTitulo, setEditandoTitulo] = useState(false);
    const [titulo, setTitulo] = useState("");
    const [imagenAMover, setImagenAMover] = useState<number | null>(null);
    const [albumesDestino, setAlbumesDestino] = useState<ImageAlbumSummary[]>([]);
    const [paginaMover, setPaginaMover] = useState(0);
    const [totalPaginasMover, setTotalPaginasMover] = useState(0);
    const [cargandoDestinos, setCargandoDestinos] = useState(false);

    const aplicar = (detalle: ImageAlbumDetail) => {
        setAlbum(detalle);
        setOrden(detalle.miembros.map(m => m.imageId));
        setTitulo(detalle.titulo || "");
    };

    useEffect(() => {
        getAlbum(albumId)
            .then(aplicar)
            .catch(error => {
                alert(mensajeError(error, "No se pudo cargar el álbum"));
                navigate(from, { replace: true });
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [albumId]);

    // Paginacion local: el detalle trae todos los miembros, se muestran de a IMAGENES_POR_PAGINA
    const totalPaginas = Math.ceil(orden.length / IMAGENES_POR_PAGINA);
    const pagina = Math.min(paginaParam, Math.max(totalPaginas - 1, 0));
    const inicioPagina = pagina * IMAGENES_POR_PAGINA;

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, [pagina]);

    const irAPagina = (nueva: number) => {
        // replace + state: conserva el "from" para el boton Volver
        setSearchParams({ page: String(nueva) }, { replace: true, state: location.state });
    };

    const ejecutar = async (accion: () => Promise<ImageAlbumDetail | void>, porDefecto: string) => {
        setOcupado(true);
        try {
            const detalle = await accion();
            if (detalle) aplicar(detalle);
        } catch (error) {
            alert(mensajeError(error, porDefecto));
        } finally {
            setOcupado(false);
        }
    };

    if (!album) {
        return <div className="page-container"><p className="album-empty">Cargando álbum...</p></div>;
    }

    const miembros = new Map<number, ImageAlbumMember>(album.miembros.map(m => [m.imageId, m]));
    const ordenOriginal = album.miembros.map(m => m.imageId);
    const ordenCambiado = orden.some((imageId, i) => imageId !== ordenOriginal[i]);
    const bloqueado = ocupado || ordenCambiado;   // con un orden sin guardar solo se puede guardar o descartar
    const editable = album.estado !== "RECHAZADO";

    // ---------- drag and drop nativo ----------
    const soltar = (indiceDestino: number) => {
        if (arrastrando === null || arrastrando === indiceDestino) return;
        const nuevo = [...orden];
        const [movido] = nuevo.splice(arrastrando, 1);
        nuevo.splice(indiceDestino, 0, movido);
        setOrden(nuevo);
    };

    const terminarArrastre = () => {
        setArrastrando(null);
        setDestinoArrastre(null);
    };

    // ---------- acciones ----------
    const verAlbum = (indice: number) => {
        const images = orden.map(imageId => ({ id: imageId, title: miembros.get(imageId)?.title || "", tags: [] }));
        navigate(`/gallery/${orden[indice]}`, {
            state: { images, index: indice, from: `/gallery/albums/${album.id}?page=${pagina}`, album: true },
        });
    };

    const guardarTitulo = () =>
        ejecutar(async () => {
            const detalle = await cambiarTituloAlbum(album.id, titulo.trim() || null);
            setEditandoTitulo(false);
            return detalle;
        }, "No se pudo cambiar el título");

    const quitar = (imageId: number) => {
        if (!window.confirm("¿Quitar esta imagen del álbum? No se le volverá a proponer a este álbum.")) return;
        ejecutar(() => rechazarMiembro(album.id, imageId), "No se pudo quitar la imagen");
    };

    const rechazar = async () => {
        if (!window.confirm("¿Rechazar el álbum completo? Sus imágenes quedan fuera de los álbumes.")) return;
        setOcupado(true);
        try {
            await rechazarAlbum(album.id);
            navigate(from, { replace: true });
        } catch (error) {
            alert(mensajeError(error, "No se pudo rechazar el álbum"));
            setOcupado(false);
        }
    };

    // Pagina del dialogo "mover": albumes confirmados de cualquier tag, mas recientes primero
    // (paginado en el servidor); se excluye el album actual.
    const cargarDestinos = async (pagina: number) => {
        setCargandoDestinos(true);
        try {
            const confirmados = await getAlbums("CONFIRMADO", pagina, ALBUM_PAGE_SIZE);
            setAlbumesDestino(confirmados.content.filter(a => a.id !== albumId));
            setPaginaMover(pagina);
            setTotalPaginasMover(confirmados.totalPages);
        } catch (error) {
            alert(mensajeError(error, "No se pudieron cargar los álbumes"));
            setImagenAMover(null);
        } finally {
            setCargandoDestinos(false);
        }
    };

    const abrirMover = (imageId: number) => {
        setImagenAMover(imageId);
        setAlbumesDestino([]);
        setTotalPaginasMover(0);
        cargarDestinos(0);
    };

    const mover = (destinoId: number) => {
        const imageId = imagenAMover;
        if (imageId === null) return;
        setImagenAMover(null);
        ejecutar(async () => {
            await moverMiembro(album.id, imageId, destinoId);
            return getAlbum(album.id);
        }, "No se pudo mover la imagen");
    };

    return (
        <div className="page-container album-detail-page">
            <header className="album-detail-header">
                <button className="back-button" onClick={() => navigate(from)} data-testid="album-detail-back-button">
                    ← Volver
                </button>

                <div className="album-detail-title">
                    {editandoTitulo ? (
                        <form onSubmit={e => { e.preventDefault(); guardarTitulo(); }} className="album-title-form">
                            <input
                                className="pagination-input album-title-input"
                                value={titulo}
                                maxLength={255}
                                placeholder={`Álbum #${album.id}`}
                                onChange={e => setTitulo(e.target.value)}
                                autoFocus
                                data-testid="album-detail-title-input"
                            />
                            <button className="save-btn" type="submit" disabled={ocupado} data-testid="album-detail-title-save-button">
                                Guardar
                            </button>
                            <button className="back-button" type="button" onClick={() => { setEditandoTitulo(false); setTitulo(album.titulo || ""); }}>
                                Cancelar
                            </button>
                        </form>
                    ) : (
                        <h1 className="player-title">
                            {tituloAlbum(album)}
                            {editable && (
                                <button
                                    className="album-icon-button"
                                    onClick={() => setEditandoTitulo(true)}
                                    disabled={bloqueado}
                                    title="Editar título"
                                    data-testid="album-detail-title-edit-button"
                                >
                                    ✏️
                                </button>
                            )}
                        </h1>
                    )}
                    <p className="album-card-meta">
                        {album.estado === "PENDIENTE" ? "Pendiente de revisión" : album.estado === "CONFIRMADO" ? "Confirmado" : "Rechazado"}
                        {" · "}{album.totalImagenes} imágenes · #{album.tagName}
                        {album.estado === "CONFIRMADO" && album.pendientes > 0 && ` · ${album.pendientes} nueva(s) por revisar`}
                    </p>
                </div>
            </header>

            <div className="album-actions">
                <button
                    className="back-button"
                    onClick={() => verAlbum(0)}
                    disabled={orden.length === 0 || ordenCambiado}
                    data-testid="album-detail-view-button"
                >
                    ▶ Ver álbum
                </button>
                {ordenCambiado && (
                    <>
                        <button
                            className="save-btn"
                            disabled={ocupado}
                            onClick={() => ejecutar(() => reordenarAlbum(album.id, orden), "No se pudo guardar el orden")}
                            data-testid="album-detail-save-order-button"
                        >
                            💾 Guardar orden
                        </button>
                        <button
                            className="back-button"
                            disabled={ocupado}
                            onClick={() => setOrden(ordenOriginal)}
                            data-testid="album-detail-discard-order-button"
                        >
                            Descartar
                        </button>
                    </>
                )}
                {album.estado === "PENDIENTE" && (
                    <button
                        className="save-btn"
                        disabled={bloqueado}
                        onClick={() => ejecutar(() => confirmarAlbum(album.id), "No se pudo confirmar el álbum")}
                        data-testid="album-detail-confirm-button"
                    >
                        ✓ Confirmar álbum
                    </button>
                )}
                {editable && (
                    <button
                        className="back-button delete-button"
                        disabled={bloqueado}
                        onClick={rechazar}
                        data-testid="album-detail-reject-button"
                    >
                        ✕ Rechazar álbum
                    </button>
                )}
            </div>

            {editable && orden.length > 1 && (
                <p className="album-hint">
                    Arrastra las imágenes para cambiar el orden de la secuencia
                    {totalPaginas > 1 ? " (dentro de la página actual)." : "."}
                </p>
            )}

            <div className="album-grid album-member-grid">
                {orden.slice(inicioPagina, inicioPagina + IMAGENES_POR_PAGINA).map((imageId, posicion) => {
                    const indice = inicioPagina + posicion;
                    const miembro = miembros.get(imageId);
                    if (!miembro) return null;
                    const esNueva = album.estado === "CONFIRMADO" && miembro.estado === "PENDIENTE";
                    const esPortada = album.portadaImageId === imageId;
                    return (
                        <div
                            key={imageId}
                            className={[
                                "album-member",
                                esNueva ? "pendiente" : "",
                                arrastrando === indice ? "arrastrando" : "",
                                destinoArrastre === indice && arrastrando !== indice ? "destino" : "",
                            ].join(" ")}
                            draggable={editable && !ocupado}
                            onDragStart={e => { e.dataTransfer.effectAllowed = "move"; setArrastrando(indice); }}
                            onDragOver={e => { e.preventDefault(); setDestinoArrastre(indice); }}
                            onDrop={e => { e.preventDefault(); soltar(indice); terminarArrastre(); }}
                            onDragEnd={terminarArrastre}
                            data-testid={`album-detail-image-${imageId}`}
                        >
                            <div className="album-member-image" onClick={() => !ordenCambiado && verAlbum(indice)}>
                                <AuthImage imageId={imageId} alt={miembro.title} />
                                <span className="album-member-position">{indice + 1}</span>
                                {esPortada && <span className="album-member-cover">⭐ Portada</span>}
                                {esNueva && <span className="album-badge-pendiente">Nueva</span>}
                            </div>
                            {editable && (
                                <div className="album-member-actions">
                                    {esNueva && (
                                        <button
                                            className="album-icon-button"
                                            title="Aceptar en el álbum"
                                            disabled={bloqueado}
                                            onClick={() => ejecutar(() => aceptarMiembro(album.id, imageId), "No se pudo aceptar la imagen")}
                                            data-testid={`album-detail-accept-button-${imageId}`}
                                        >
                                            ✓
                                        </button>
                                    )}
                                    {!esPortada && (
                                        <button
                                            className="album-icon-button"
                                            title="Usar como portada"
                                            disabled={bloqueado}
                                            onClick={() => ejecutar(() => cambiarPortadaAlbum(album.id, imageId), "No se pudo cambiar la portada")}
                                            data-testid={`album-detail-cover-button-${imageId}`}
                                        >
                                            ⭐
                                        </button>
                                    )}
                                    <button
                                        className="album-icon-button"
                                        title="Mover a otro álbum"
                                        disabled={bloqueado}
                                        onClick={() => abrirMover(imageId)}
                                        data-testid={`album-detail-move-button-${imageId}`}
                                    >
                                        ↔
                                    </button>
                                    <button
                                        className="album-icon-button"
                                        title="Quitar del álbum"
                                        disabled={bloqueado}
                                        onClick={() => quitar(imageId)}
                                        data-testid={`album-detail-remove-button-${imageId}`}
                                    >
                                        🗑
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {totalPaginas > 1 && (
                <div className="pagination-container">
                    <button
                        className="pagination-button"
                        disabled={pagina === 0}
                        onClick={() => irAPagina(pagina - 1)}
                        data-testid="album-detail-prev-button"
                    >
                        ◀ Anterior
                    </button>
                    <span>Página {pagina + 1} de {totalPaginas}</span>
                    <button
                        className="pagination-button"
                        disabled={pagina + 1 >= totalPaginas}
                        onClick={() => irAPagina(pagina + 1)}
                        data-testid="album-detail-next-button"
                    >
                        Siguiente ▶
                    </button>
                </div>
            )}

            {imagenAMover !== null && (
                <div
                    className="modal-overlay"
                    onMouseDown={e => { if (e.target === e.currentTarget) setImagenAMover(null); }}
                >
                    <div className="tag-modal album-move-modal">
                        <h3>Mover imagen a otro álbum</h3>
                        {cargandoDestinos ? (
                            <p className="album-empty">Cargando…</p>
                        ) : albumesDestino.length === 0 ? (
                            <p className="album-empty">No hay otros álbumes confirmados.</p>
                        ) : (
                            <div className="album-move-grid">
                                {albumesDestino.map(destino => (
                                    <button
                                        key={destino.id}
                                        className="album-move-option"
                                        onClick={() => mover(destino.id)}
                                        title={tituloAlbum(destino)}
                                        data-testid={`album-move-option-${destino.id}`}
                                    >
                                        <div className="album-move-cover">
                                            {destino.portadaImageId
                                                ? <AuthImage imageId={destino.portadaImageId} alt={tituloAlbum(destino)} />
                                                : <div className="thumbnail-placeholder">Sin portada</div>}
                                        </div>
                                        <div className="album-move-info">
                                            <span className="album-card-title">{tituloAlbum(destino)}</span>
                                            <span className="album-card-meta">
                                                #{destino.tagName} · {destino.totalImagenes} imágenes
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                        {totalPaginasMover > 1 && (
                            <div className="pagination-container album-move-pagination">
                                <button
                                    className="pagination-button"
                                    onClick={() => cargarDestinos(paginaMover - 1)}
                                    disabled={cargandoDestinos || paginaMover === 0}
                                    data-testid="album-move-prev-button"
                                >
                                    ◀ Anterior
                                </button>
                                <span className="pagination-info">Página {paginaMover + 1} de {totalPaginasMover}</span>
                                <button
                                    className="pagination-button"
                                    onClick={() => cargarDestinos(paginaMover + 1)}
                                    disabled={cargandoDestinos || paginaMover >= totalPaginasMover - 1}
                                    data-testid="album-move-next-button"
                                >
                                    Siguiente ▶
                                </button>
                            </div>
                        )}
                        <div className="modal-footer">
                            <button className="back-button" onClick={() => setImagenAMover(null)} data-testid="album-move-cancel-button">
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AlbumDetailPage;
