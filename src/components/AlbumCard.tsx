import { useLocation, useNavigate } from "react-router-dom";
import type { ImageAlbumSummary } from "../types/ImageAlbum";
import { tituloAlbum } from "../types/ImageAlbum";
import AuthImage from "./AuthImage";

interface Props {
    album: ImageAlbumSummary;
}

function AlbumCard({ album }: Props) {
    const navigate = useNavigate();
    const location = useLocation();

    const abrir = () => {
        // URL exacta de la lista (estado/tag/pagina) para que el detalle vuelva a ella
        navigate(`/gallery/albums/${album.id}`, { state: { from: location.pathname + location.search } });
    };

    return (
        <div className="album-card" onClick={abrir} data-testid={`album-card-${album.id}`}>
            <div className="album-card-cover">
                {album.portadaImageId
                    ? <AuthImage imageId={album.portadaImageId} alt={tituloAlbum(album)} />
                    : <div className="thumbnail-placeholder">Sin portada</div>}
                {album.pendientes > 0 && album.estado === "CONFIRMADO" && (
                    <span className="album-badge-pendiente">{album.pendientes} nueva(s)</span>
                )}
            </div>
            <div className="album-card-info">
                <span className="album-card-title">{tituloAlbum(album)}</span>
                <span className="album-card-meta">{album.totalImagenes} imágenes · #{album.tagName}</span>
            </div>
        </div>
    );
}

export default AlbumCard;
