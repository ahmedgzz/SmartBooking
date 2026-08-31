import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import api from "../services/api";

function formatDuration(duration, unit) {
    if (!duration || duration <= 0) duration = 1;
    const u = (unit || "HOUR").toUpperCase();
    if (u === "DAY") {
        return `${duration} jour${duration > 1 ? "s" : ""}`;
    }
    if (u === "HOUR") {
        if (duration >= 24 && duration % 24 === 0) {
            const days = duration / 24;
            return `${days} jour${days > 1 ? "s" : ""}`;
        }
        return `${duration} heure${duration > 1 ? "s" : ""}`;
    }
    if (u === "MINUTE") {
        if (duration >= 1440 && duration % 1440 === 0) {
            const days = duration / 1440;
            return `${days} jour${days > 1 ? "s" : ""}`;
        }
        if (duration >= 60 && duration % 60 === 0) {
            const hrs = duration / 60;
            return `${hrs} heure${hrs > 1 ? "s" : ""}`;
        }
        return `${duration} min`;
    }
    return `${duration} ${unit}`;
}

function Services() {
    const params = useParams();
    const [searchParams, setSearchParams] = useSearchParams();

    const routeCategoryId = params.categoryId;
    const queryCategoryId = searchParams.get("categoryId");
    const activeCategoryId = routeCategoryId || queryCategoryId || "";
    const queryZoneId = searchParams.get("zoneId") || "";
    const searchFilter = searchParams.get("search") || "";

    const [services, setServices] = useState([]);
    const [categories, setCategories] = useState([]);
    const [zones, setZones] = useState([]);
    const [selectedZone, setSelectedZone] = useState(queryZoneId);
    const [searchTerm, setSearchTerm] = useState(searchFilter);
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

    // Fetch services based on filters
    useEffect(() => {
        let active = true;

        const queryParts = [];
        if (activeCategoryId) queryParts.push(`categoryId=${activeCategoryId}`);
        if (selectedZone) queryParts.push(`zoneId=${selectedZone}`);
        if (searchTerm) queryParts.push(`search=${encodeURIComponent(searchTerm)}`);

        const qs = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
        api.get(`/services${qs}`)
            .then((res) => {
                if (active) {
                    setServices(res.data || []);
                    setError("");
                }
            })
            .catch((err) => {
                console.error("Error fetching services:", err);
                if (active) setError("Impossible de charger les services pour le moment.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [activeCategoryId, selectedZone, searchTerm]);

    const handleCategoryChange = (catId) => {
        const nextParams = new URLSearchParams(searchParams);
        if (catId) nextParams.set("categoryId", catId);
        else nextParams.delete("categoryId");
        setSearchParams(nextParams);
    };

    const handleZoneChange = (zId) => {
        setSelectedZone(zId);
        const nextParams = new URLSearchParams(searchParams);
        if (zId) nextParams.set("zoneId", zId);
        else nextParams.delete("zoneId");
        setSearchParams(nextParams);
    };

    const activeCategoryObj = categories.find((c) => String(c.id) === String(activeCategoryId));
    const activeZoneObj = zones.find((z) => String(z.id) === String(selectedZone));

    return (
        <div className="page-container">
            <div className="page-header">
                <span className="section-label">CATALOGUE DE PRESTATIONS</span>
                <h1>
                    {activeCategoryObj
                        ? `Services : ${activeCategoryObj.name}`
                        : "Tous les services disponibles"}
                    {activeZoneObj ? ` à ${activeZoneObj.name}` : ""}
                </h1>
                <p>
                    Sélectionnez un service pour consulter les créneaux disponibles et réserver instantanément.
                </p>

                {/* Search and Filters Bar */}
                <div className="services-filter-bar" style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
                    <div className="filter-search-box" style={{ flex: "1 1 250px" }}>
                        <span>🔍</span>
                        <input
                            type="text"
                            placeholder="Rechercher par nom, agence ou prestation..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                className="clear-search-btn"
                                onClick={() => setSearchTerm("")}
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    {/* Zone Dropdown Selector */}
                    <div className="zone-select-wrapper" style={{ flex: "0 1 220px" }}>
                        <select
                            className="form-select"
                            value={selectedZone}
                            onChange={(e) => handleZoneChange(e.target.value)}
                            style={{ margin: 0, padding: "10px 14px", height: "100%", borderRadius: "10px" }}
                        >
                            <option value="">📍 Toutes les zones</option>
                            {zones.map((z) => (
                                <option key={z.id} value={z.id}>
                                    📍 {z.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Category Pills */}
                <div className="category-pills">
                    <button
                        type="button"
                        className={`category-pill ${!activeCategoryId ? "active" : ""}`}
                        onClick={() => handleCategoryChange("")}
                    >
                        Toutes les catégories
                    </button>
                    {categories.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            className={`category-pill ${String(activeCategoryId) === String(c.id) ? "active" : ""}`}
                            onClick={() => handleCategoryChange(String(c.id))}
                        >
                            {c.name}
                        </button>
                    ))}
                </div>
            </div>

            {error && <div className="error-message">{error}</div>}

            {loading ? (
                <div className="page-loading">Chargement des prestations...</div>
            ) : (
                <>
                    <div className="service-grid">
                        {services.map((service) => (
                            <div key={service.id} className="service-card">
                                <div className="service-top">
                                    <span className="service-icon">⚡</span>
                                    <span className="price-tag">
                                        {service.price} DT
                                    </span>
                                </div>

                                <h2>{service.name}</h2>
                                <p className="service-desc">{service.description}</p>

                                <div className="service-meta">
                                    <span className="meta-item">
                                        ⏱️ {formatDuration(service.duration, service.durationUnit)}
                                    </span>
                                    {service.agency?.name && (
                                        <span className="meta-item">
                                            🏢 {service.agency.name}
                                        </span>
                                    )}
                                    {service.agency?.zoneName && (
                                        <span className="meta-item" style={{ color: "var(--primary-color)" }}>
                                            📍 {service.agency.zoneName}
                                        </span>
                                    )}
                                    {service.category?.name && (
                                        <span className="meta-item">
                                            📂 {service.category.name}
                                        </span>
                                    )}
                                </div>

                                <div className="service-actions">
                                    <Link
                                        to={`/calendar/${service.id}`}
                                        className="primary-button full-width"
                                    >
                                        📅 Choisir un créneau →
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>

                    {services.length === 0 && (
                        <div className="empty-state">
                            <div>🔎</div>
                            <h2>Aucun service trouvé</h2>
                            <p>
                                {activeZoneObj
                                    ? `Aucun service disponible dans la zone "${activeZoneObj.name}".`
                                    : "Aucun service ne correspond à vos critères de recherche."}
                            </p>
                            <button
                                type="button"
                                className="primary-button"
                                style={{ marginTop: "15px" }}
                                onClick={() => {
                                    setSelectedZone("");
                                    setSearchTerm("");
                                    handleCategoryChange("");
                                }}
                            >
                                Réinitialiser les filtres
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default Services;