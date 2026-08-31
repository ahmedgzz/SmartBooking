import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";

function formatDuration(duration, unit) {
    if (!duration || duration <= 0) duration = 1;
    const u = (unit || "HOUR").toUpperCase();
    if (u === "DAY") return `${duration} jour${duration > 1 ? "s" : ""}`;
    if (u === "HOUR") return `${duration} heure${duration > 1 ? "s" : ""}`;
    if (u === "MINUTE") {
        if (duration >= 60 && duration % 60 === 0) {
            const hrs = duration / 60;
            return `${hrs} heure${hrs > 1 ? "s" : ""}`;
        }
        return `${duration} min`;
    }
    return `${duration} ${unit}`;
}

function Recommendation() {
    const params = useParams();
    const [selectedCategoryId, setSelectedCategoryId] = useState(params.categoryId || "");
    const [selectedZoneId, setSelectedZoneId] = useState("");
    const [categories, setCategories] = useState([]);
    const [zones, setZones] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Fetch categories and zones once
    useEffect(() => {
        let active = true;

        Promise.allSettled([
            api.get("/categories"),
            api.get("/zones")
        ]).then(([catRes, zoneRes]) => {
            if (!active) return;
            if (catRes.status === "fulfilled" && catRes.value.data) {
                setCategories(catRes.value.data);
            }
            if (zoneRes.status === "fulfilled" && zoneRes.value.data) {
                setZones(zoneRes.value.data);
            }
        });

        return () => {
            active = false;
        };
    }, []);

    // Fetch recommendations based on category and zone
    useEffect(() => {
        let active = true;

        const queryParts = [];
        if (selectedCategoryId) queryParts.push(`categoryId=${selectedCategoryId}`);
        if (selectedZoneId) queryParts.push(`zoneId=${selectedZoneId}`);

        const qs = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
        api.get(`/recommendations${qs}`)
            .then((res) => {
                if (active) {
                    setAgencies(res.data || []);
                    setError("");
                }
            })
            .catch((err) => {
                console.error("Failed to load recommendations:", err);
                if (active) setError("Impossible de calculer les recommandations pour l'instant.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [selectedCategoryId, selectedZoneId]);

    const activeZone = zones.find((z) => String(z.id) === String(selectedZoneId));

    return (
        <div className="page-container">
            <div className="recommendation-header">
                <span className="ai-badge">🤖 MOTEUR D'INTELLIGENCE ARTIFICIELLE</span>
                <h1>Classement & Recommandation IA</h1>
                <p>
                    Notre algorithme calcule un score composite basé sur les avis certifiés (40%),
                    la disponibilité des créneaux (30%) et la compétitivité tarifaire (30%).
                </p>

                {/* Filters Bar with Zone and Category */}
                <div style={{ display: "flex", justifyContent: "center", gap: "15px", flexWrap: "wrap", marginTop: "20px", alignItems: "center" }}>
                    <div style={{ minWidth: "200px" }}>
                        <select
                            className="form-select"
                            value={selectedZoneId}
                            onChange={(e) => setSelectedZoneId(e.target.value)}
                            style={{ margin: 0, padding: "10px 14px", borderRadius: "10px" }}
                        >
                            <option value="">📍 Toutes les zones géographiques</option>
                            {zones.map((z) => (
                                <option key={z.id} value={z.id}>
                                    📍 {z.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Category filters */}
                <div className="category-pills" style={{ justifyContent: "center", marginTop: "15px" }}>
                    <button
                        type="button"
                        className={`category-pill ${!selectedCategoryId ? "active" : ""}`}
                        onClick={() => setSelectedCategoryId("")}
                    >
                        Toutes les catégories
                    </button>
                    {categories.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            className={`category-pill ${String(selectedCategoryId) === String(c.id) ? "active" : ""}`}
                            onClick={() => setSelectedCategoryId(String(c.id))}
                        >
                            {c.name}
                        </button>
                    ))}
                </div>
            </div>

            {error && <div className="error-message">{error}</div>}

            {loading ? (
                <div className="page-loading">
                    <div className="ai-spinner">🤖</div>
                    Analyse algorithmique en cours...
                </div>
            ) : agencies.length === 0 ? (
                <div className="empty-state">
                    <div>📊</div>
                    <h2>Aucune agence trouvée</h2>
                    <p>
                        {activeZone
                            ? `Aucune prestation n'a été trouvée pour la zone "${activeZone.name}".`
                            : "Aucune prestation n'a pu être évaluée pour ces critères."}
                    </p>
                    <button
                        type="button"
                        className="primary-button"
                        style={{ marginTop: "15px" }}
                        onClick={() => {
                            setSelectedCategoryId("");
                            setSelectedZoneId("");
                        }}
                    >
                        Réinitialiser les critères
                    </button>
                </div>
            ) : (
                <div className="agency-grid">
                    {agencies.map((agency, index) => {
                        const isBest = index === 0;
                        const targetServiceId = agency.serviceId || agency.id;

                        return (
                            <div
                                key={agency.serviceId || agency.id || index}
                                className={`agency-card ${isBest ? "best-card" : ""}`}
                            >
                                {isBest && (
                                    <div className="best-label">
                                        ⭐ Agence recommandée (Top Score)
                                    </div>
                                )}

                                <div className="agency-top-bar">
                                    <div className="agency-avatar">
                                        {(agency.agency || agency.name || "A").charAt(0)}
                                    </div>
                                    <div className="ai-score-badge">
                                        Score IA : <strong>{agency.score || "95%"}</strong>
                                    </div>
                                </div>

                                <h2>{agency.agency || agency.name || "Agence"}</h2>
                                <h4 className="service-subtitle">
                                    Prestation : <span>{agency.service || "Service certifié"}</span>
                                </h4>

                                {agency.description && (
                                    <p className="service-desc">{agency.description}</p>
                                )}

                                <div className="agency-metrics">
                                    <div className="metric-item">
                                        <span>⭐ Note client</span>
                                        <strong>{agency.rating || agency.averageRating || "4.8"} / 5</strong>
                                    </div>
                                    <div className="metric-item">
                                        <span>💰 Tarif</span>
                                        <strong className="price-text">{agency.price} DT</strong>
                                    </div>
                                    <div className="metric-item">
                                        <span>📍 Zone</span>
                                        <strong>{agency.zoneName || "Tunis"}</strong>
                                    </div>
                                    <div className="metric-item">
                                        <span>⏱️ Durée</span>
                                        <strong>{formatDuration(agency.duration, agency.durationUnit)}</strong>
                                    </div>
                                </div>

                                <div className="agency-card-actions">
                                    <Link
                                        to={`/calendar/${targetServiceId}`}
                                        className="primary-button full-width"
                                    >
                                        📅 Réserver auprès de cette agence →
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default Recommendation;