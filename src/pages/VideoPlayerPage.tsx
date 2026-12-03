
import { useNavigate, useParams } from "react-router-dom";
import { deleteVideo, getVideoListPage } from "../api/VideoApi";
import { useSearchParams } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { useState, useEffect } from "react"
import { addTagsToVideo } from "../api/VideoApi";
import { buildIaPlayerVideos, getAllVideosPending, IA_PAGE_SIZE } from "../api/VideoTagTemporalApi";
import { getAllTags } from "../api/TagApi";

const API_URL = import.meta.env.VITE_API_URL;

function VideoPlayerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const page = searchParams.get("page") || "0";
  const sort = searchParams.get("sort") || "id,desc";
  const tag = searchParams.get("tag");

  const location = useLocation();
  const { videos, index, fromIA, fromDuplicados, totalPages } = location.state || {};
  // Desde la lista de videos se pasa de página en ambos sentidos; desde IA solo hacia adelante
  const fromList = !fromIA && !fromDuplicados;
  const pageNum = Number(page);
  const [loadingPage, setLoadingPage] = useState(false);
  const [noMorePages, setNoMorePages] = useState(false);
  const canGoNextPage = (fromList || fromIA) && !noMorePages && (totalPages === undefined || pageNum < totalPages - 1);
  const canGoPrevPage = fromList && pageNum > 0;

  const videoUrl = `${API_URL}/api/videos/${id}/video`;

  const buildListQuery = (targetPage: string = page) => {
    const params = new URLSearchParams({ page: targetPage, sort });
    if (tag) params.set("tag", tag);
    return params.toString();
  };

  // Al cambiar de video se vuelve a intentar el paso de página
  useEffect(() => {
    setNoMorePages(false);
  }, [id]);

  const [showTagModal, setShowTagModal] = useState(false);
  const [availableTags, setAvailableTags] = useState<any[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);


  useEffect(() => {
    if (showTagModal) {
      getAllTags(0, 1000, "VIDEO").then(response => {
        const tags = response.content || response;
        setAvailableTags(tags)
      }
      ).catch(console.error);
    }
  }, [showTagModal]);

  useEffect(() => {
    if (videos && videos[index]) {
      const currentVideoTags = videos[index].tags || [];
      // Extraemos solo los IDs del video actual
      const currentTagIds = currentVideoTags.map((t: any) => t.id);
      setSelectedTagIds(currentTagIds);
    }
  }, [index, videos, showTagModal]);

  const handleExit = () => {
    if (fromIA) {
      navigate(`/tags/sugess?page=${page}`);
    } else if (fromDuplicados) {
      navigate("/duplicados");
    } else {
      navigate(`/?${buildListQuery()}`);
    }
  };

  const handleSaveTags = async () => {
    try {
      const updatedVideo = await addTagsToVideo(Number(id), selectedTagIds);
      if (videos) {
        const newVideos = [...videos];
        // El backend nos devuelve el video con tags; se conservan campos extra (temporalId de IA)
        newVideos[index] = { ...videos[index], ...updatedVideo };

        const currentQuery = searchParams.toString();

        // Actualizamos el estado de la navegación para que si el usuario 
        // vuelve atrás o sigue navegando, los tags persistan.
        navigate({
          pathname: location.pathname,
          search: `?${currentQuery}`
        }, {
          state: { videos: newVideos, index, fromIA, fromDuplicados, totalPages },
          replace: true
        });
      }

      setShowTagModal(false);
      // Opcional: podrías refrescar los datos del video aquí
    } catch (error) {
      alert("Error al guardar tags");
    }
  };

  const toggleTag = (tagId: number) => {
    setSelectedTagIds(prev =>
      prev.includes(tagId) ? prev.filter(i => i !== tagId) : [...prev, tagId]
    );
  };

  const handleDelete = async () => {
    const confirmDelete = window.confirm(
      "Estas seguro de que quieres eliminar el video?"
    );

    if (!confirmDelete) return;

    try {
      await deleteVideo(Number(id));
      if (fromIA) {
        navigate(`/tags/sugess?page=${page}`);
      } else if (fromDuplicados) {
        navigate("/duplicados");
      } else {
        navigate(`/?${buildListQuery()}`);
      }
    } catch (error) {
      console.error("Error eliminando el video ", error);
      alert("No se pudo eliminar el video");
    }
  };

  // Carga otra página de la lista (mismo orden y tags) y abre su primer o último video
  const goToPage = async (targetPage: number, position: "first" | "last") => {
    setLoadingPage(true);
    try {
      const data = await getVideoListPage(targetPage, sort, tag);
      if (!data.content || data.content.length === 0) {
        if (position === "first") setNoMorePages(true);
        return;
      }
      const targetIndex = position === "first" ? 0 : data.content.length - 1;
      const target = data.content[targetIndex];
      setNoMorePages(false);
      navigate(`/videos/${target.id}?${buildListQuery(String(targetPage))}`, {
        state: { videos: data.content, index: targetIndex, totalPages: data.totalPages }
      });
    } catch (error) {
      console.error("Error cargando la página de videos", error);
      alert("No se pudo cargar la página de videos");
    } finally {
      setLoadingPage(false);
    }
  };

  // Desde IA: los pendientes que siguen al último visto (beforeId), así no se salta ninguno
  // aunque se hayan confirmado sugerencias de esta página
  const goToNextIaPage = async () => {
    const lastTemporalId = videos[videos.length - 1]?.temporalId;
    if (lastTemporalId === undefined) {
      setNoMorePages(true);
      return;
    }
    setLoadingPage(true);
    try {
      const data = await getAllVideosPending(0, IA_PAGE_SIZE, "id,desc", lastTemporalId);
      if (!data.content || data.content.length === 0) {
        setNoMorePages(true);
        return;
      }
      const newVideos = await buildIaPlayerVideos(data.content);
      navigate(`/videos/${newVideos[0].id}?page=${pageNum + 1}`, {
        state: { videos: newVideos, index: 0, fromIA: true }
      });
    } catch (error) {
      console.error("Error cargando más predicciones", error);
      alert("No se pudieron cargar más predicciones");
    } finally {
      setLoadingPage(false);
    }
  };

  const nextVideo = () => {
    if (!videos || loadingPage) return;

    if (index < videos.length - 1) {
      const next = videos[index + 1];

      navigate(`/videos/${next.id}?${buildListQuery()}`, {
        state: { videos, index: index + 1, fromIA, fromDuplicados, totalPages }
      });
    } else if (canGoNextPage) {
      if (fromIA) {
        goToNextIaPage();
      } else {
        goToPage(pageNum + 1, "first");
      }
    }
  };

  const previousVideo = () => {
    if (!videos || loadingPage) return;

    if (index > 0) {
      const prev = videos[index - 1];

      navigate(`/videos/${prev.id}?${buildListQuery()}`, {
        state: { videos, index: index - 1, fromIA, fromDuplicados, totalPages }
      });
    } else if (canGoPrevPage) {
      goToPage(pageNum - 1, "last");
    }
  };

  return (
    <div className="video-player-page">
      <header style={{ width: '100%', maxWidth: '1000px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="back-button" onClick={handleExit}>
          ✕ Salir
        </button>
        <div style={{ width: '80px' }}></div> {/* Espaciador para centrar el título */}
        <button
          className="back-button tag-manage-btn"
          onClick={() => setShowTagModal(true)}
        >
          🏷️ Gestionar Tags
        </button>
      </header>

      <h1 className="player-title">
        {videos[index]?.title || "Reproduciendo video"}
      </h1>
      <div className="current-video-tags">
        {videos[index]?.tags?.map((tag: any) => (
          <span key={tag.id} className="video-tag-badge">
            {tag.name}
          </span>
        ))}
      </div>

      <div className="video-container">
        <video
          className="video-player"
          controls
          autoPlay
          src={videoUrl}
        />
      </div>

      <div className="player-controls">
        <div className="nav-group">
          <button
            className="back-button"
            onClick={previousVideo}
            disabled={!videos || loadingPage || (index === 0 && !canGoPrevPage)}
          >
            ⏮ Anterior
          </button>
          <button
            className="back-button"
            onClick={nextVideo}
            disabled={!videos || loadingPage || (index === videos.length - 1 && !canGoNextPage)}
          >
            Siguiente ⏭
          </button>
        </div>

        <button className="back-button delete-button" onClick={handleDelete}>
          🗑️ Eliminar
        </button>
      </div>

      {showTagModal && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            // Usamos onMouseDown y verificamos que el clic sea en el fondo negro
            if (e.target === e.currentTarget) setShowTagModal(false);
          }}
        >
          <div className="tag-modal">
            <h3>Seleccionar Tags</h3>

            <div className="tag-selection-grid">
              {availableTags.map(tag => (
                <button
                  key={tag.id}
                  type="button" // 🔥 Evita que se comporte como "submit"
                  className={`tag-pill ${selectedTagIds.includes(tag.id) ? 'active' : ''}`}
                  onClick={(e) => {
                    e.preventDefault(); // Evita cualquier comportamiento nativo
                    e.stopPropagation(); // Evita que el clic suba al modal o al fondo
                    toggleTag(tag.id);
                  }}
                >
                  {tag.name}
                </button>
              ))}
            </div>

            <div className="modal-footer">
              <button className="back-button" onClick={() => setShowTagModal(false)}>
                Cancelar
              </button>
              <button className="save-btn" onClick={handleSaveTags}>
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default VideoPlayerPage;