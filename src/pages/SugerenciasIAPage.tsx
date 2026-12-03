import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getAllVideosPending, IA_PAGE_SIZE } from "../api/VideoTagTemporalApi";
import type { VideoTagTemporal } from "../types/VideoTagTemporal";
import UserMenu from "../components/UserMenu";
import PredictionCard from "../components/PredictionCard";

function SugerenciasIAPage() {
    const [suggestions, setSuggestions] = useState<VideoTagTemporal[]>([]);
    const [searchParams, setSearchParams] = useSearchParams();
    const page = Number(searchParams.get("page")) || 0;
    const [totalPages, setTotalPages] = useState(0);
    const [inputPage, setInputPage] = useState((page + 1).toString());
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setInputPage((page + 1).toString());
    }, [page]);

    useEffect(() => {
        fetchPendingVideos(page);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, [page]);

    const fetchPendingVideos = async (currentPage: number) => {
        setLoading(true);
        try {
            const data = await getAllVideosPending(currentPage, IA_PAGE_SIZE);
            setSuggestions(data.content);
            setTotalPages(data.totalPages);
        } catch (error) {
            console.error("Error cargando sugerencias de IA", error);
        } finally {
            setLoading(false);
        }
    };

    const goToPage = (newPage: number) => {
        setSearchParams({ page: newPage.toString() });
    };

    const handlePageJump = (e: React.FormEvent) => {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
        }
        const newPage = parseInt(inputPage) - 1; // base 0 para el backend
        if (!isNaN(newPage) && newPage >= 0 && newPage < totalPages) {
            goToPage(newPage);
        } else {
            setInputPage((page + 1).toString());
        }
    };

    const renderPagination = (suffix: string) => (
        <div className="pagination-container">
            <button
                className="pagination-button"
                data-testid={`ia-predictions-prev-button${suffix}`}
                disabled={page === 0}
                onClick={() => goToPage(page - 1)}
            >
                ◀ Anterior
            </button>

            <form className="pagination-jump-form" onSubmit={handlePageJump}>
                <span>Página</span>
                <input
                    type="number"
                    className="pagination-input"
                    data-testid={`ia-predictions-page-input${suffix}`}
                    value={inputPage}
                    onChange={(e) => setInputPage(e.target.value)}
                    onBlur={handlePageJump}
                    min="1"
                    max={totalPages}
                />
                <span>de {totalPages}</span>
            </form>

            <button
                className="pagination-button"
                data-testid={`ia-predictions-next-button${suffix}`}
                disabled={totalPages === 0 || page + 1 >= totalPages}
                onClick={() => goToPage(page + 1)}
            >
                Siguiente ▶
            </button>
        </div>
    );

    return (
        <div className="page-container">
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h1>Predicciones de IA</h1>
                <UserMenu />
            </header>

            {!loading && suggestions.length === 0 ? (
                <p className="ia-predictions-empty">No hay predicciones pendientes</p>
            ) : (
                <>
                    {renderPagination("")}
                    <div className="video-grid">
                        {suggestions.map((item, index) => (
                            <div key={item.id} className="prediction-card-wrapper">
                                <PredictionCard
                                    prediction={item}
                                    currentPage={page}
                                    allPredictions={suggestions}
                                    index={index}
                                />
                            </div>
                        ))}
                    </div>
                    {renderPagination("-bottom")}
                </>
            )}
        </div>
    );
}

export default SugerenciasIAPage;
