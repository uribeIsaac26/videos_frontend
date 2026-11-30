import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

interface Props {
    imageId: number;
    alt: string;
    className?: string;
}

/** Carga /api/images/{id}/image con la cookie de sesion (fetch + blob) y libera el object URL al desmontar. */
function AuthImage({ imageId, alt, className = "thumbnail" }: Props) {
    const [src, setSrc] = useState<string | null>(null);

    useEffect(() => {
        let objectUrl: string | null = null;
        let cancelado = false;
        fetch(`${API_URL}/api/images/${imageId}/image`, { credentials: "include" })
            .then(response => (response.ok ? response.blob() : null))
            .then(blob => {
                if (!blob || cancelado) return;
                objectUrl = URL.createObjectURL(blob);
                setSrc(objectUrl);
            })
            .catch(error => console.error("Error cargando la imagen", error));
        return () => {
            cancelado = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [imageId]);

    return src
        ? <img className={className} src={src} alt={alt} draggable={false} />
        : <div className="thumbnail-placeholder">Cargando...</div>;
}

export default AuthImage;
