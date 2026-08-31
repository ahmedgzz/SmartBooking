import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

const DEFAULT_CATEGORIES = [
    { id: 1, icon: "🚗", name: "Location de voitures", description: "Trouvez une voiture adaptée à vos besoins." },
    { id: 2, icon: "💇", name: "Coiffure", description: "Réservez votre coiffeur facilement." },
    { id: 3, icon: "🩺", name: "Médecin", description: "Trouvez et réservez un rendez-vous médical." },
    { id: 4, icon: "💅", name: "Beauté & Soins", description: "Découvrez les meilleurs instituts de beauté." },
    { id: 5, icon: "🏋️", name: "Sport & Fitness", description: "Réservez vos activités et cours de sport." },
    { id: 6, icon: "🔧", name: "Services divers", description: "Dépannage, plomberie et services d'experts." }
];

const ICONS = ["🚗", "💇", "🩺", "💅", "🏋️", "🔧", "🏨", "✈️", "🍽️", "🎨"];

function Home() {
    const navigate = useNavigate();
    const [search, setSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [selectedZone, setSelectedZone] = useState("");
    const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
    const [zones, setZones] = useState([]);

    useEffect(() => {
        let active = true;

        // Fetch categories & zones in parallel
        Promise.allSettled([
            api.get("/categories"),
            api.get("/zones")
        ]).then(([catRes, zoneRes]) => {
            if (!active) return;
            if (catRes.status === "fulfilled" && catRes.value.data?.length > 0) {
                const mapped = catRes.value.data.map((cat, idx) => ({
                    ...cat,
                    icon: ICONS[idx % ICONS.length]
                }));
                setCategories(mapped);
            }
            if (zoneRes.status === "fulfilled" && zoneRes.value.data?.length > 0) {
                setZones(zoneRes.value.data);
            }
        });

        return () => {
            active = false;
        };
    }, []);

    const handleSearch = (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (selectedCategory) params.set("categoryId", selectedCategory);
        if (selectedZone) params.set("zoneId", selectedZone);

        const qs = params.toString();
        navigate(`/services${qs ? `?${qs}` : ""}`);
    };

    return (
        <div className="home-page">
            {/* HERO SECTION */}
            <section className="hero">
                <div className="container hero-content">
                    <div className="hero-text">
                        <div className="badge">✨ Réservation intelligente & multi-agences</div>
                        <h1>
                            Réservez le service <span>qui vous convient</span>
                        </h1>
                        <p>
                            Trouvez facilement les meilleures agences et services près de chez vous.
                            Notre intelligence artificielle évalue les prestataires pour vous garantir la meilleure expérience.
                        </p>

                        <form className="search-box modern-search-box" onSubmit={handleSearch}>
                            <div className="search-input-group">
                                <span className="search-icon">🔍</span>
                                <input
                                    type="text"
                                    placeholder="Rechercher un service ou une agence..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>

                            <div className="search-selects-group">
                                <select
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                    className="search-select"
                                >
                                    <option value="">📂 Toutes les catégories</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                                </select>

                                <select
                                    value={selectedZone}
                                    onChange={(e) => setSelectedZone(e.target.value)}
                                    className="search-select"
                                >
                                    <option value="">📍 Toutes les zones</option>
                                    {zones.map((zone) => (
                                        <option key={zone.id} value={zone.id}>
                                            {zone.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <button type="submit" className="search-submit-btn">
                                🔍 Rechercher
                            </button>
                        </form>

                        <div className="hero-buttons">
                            <Link to="/recommendation" className="hero-btn">
                                🤖 Recommandation IA →
                            </Link>
                            <Link to="/categories" className="secondary-btn">
                                Parcourir les catégories
                            </Link>
                        </div>
                    </div>

                    <div className="hero-card">
                        <div className="hero-card-header">
                            <span style={{ fontSize: "24px" }}>🔎</span>
                            <strong>Recherche & Recommandation Instantanée</strong>
                        </div>

                        <div className="category-preview">
                            {categories.slice(0, 4).map((cat) => (
                                <Link
                                    key={cat.id}
                                    to={`/services?categoryId=${cat.id}`}
                                    className="mini-category"
                                >
                                    <div>{cat.icon || "✨"}</div>
                                    <span>{cat.name}</span>
                                </Link>
                            ))}
                        </div>

                        <div className="ai-result">
                            <div className="ai-icon">🤖</div>
                            <div>
                                <strong>Algorithme SmartBooking IA</strong>
                                <p>Analyse des notes, prix et disponibilités par zone géographique</p>
                            </div>
                            <span className="score">98% Match</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* CATEGORIES SECTION */}
            <section className="categories-section">
                <div className="container">
                    <div className="section-header">
                        <div>
                            <span className="section-label">SERVICES & PRESTATAIRES</span>
                            <h2>Que recherchez-vous aujourd'hui ?</h2>
                        </div>
                        <Link to="/categories" className="view-all-link">
                            Voir toutes les catégories →
                        </Link>
                    </div>

                    <div className="category-grid">
                        {categories.map((cat) => (
                            <Link
                                key={cat.id}
                                to={`/services?categoryId=${cat.id}`}
                                className="category-card"
                            >
                                <div className="category-icon">{cat.icon || "✨"}</div>
                                <h3>{cat.name}</h3>
                                <p>{cat.description}</p>
                                <span className="card-arrow">→</span>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            {/* AI HIGHLIGHT SECTION */}
            <section className="ai-section">
                <div className="container">
                    <div className="ai-content">
                        <div className="ai-icon-large">🤖</div>
                        <div>
                            <span className="ai-label">SMART RECOMMENDATION ENGINE</span>
                            <h2>Laissez notre IA trouver la meilleure agence</h2>
                            <p>
                                SmartBooking analyse en temps réel les évaluations clients, la réactivité,
                                le rapport qualité/prix et les créneaux disponibles pour vous recommander
                                instantanément le meilleur prestataire.
                            </p>
                            <Link to="/recommendation" className="primary-button small">
                                Découvrir le classement IA →
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* HOW IT WORKS */}
            <section className="how-section">
                <div className="container">
                    <div className="section-title">
                        <span>SIMPLE, RAPIDE ET EFFICACE</span>
                        <h2>Comment ça marche ?</h2>
                    </div>

                    <div className="steps">
                        <div className="step">
                            <div className="step-number">01</div>
                            <h3>1. Choisissez un service & une zone</h3>
                            <p>Filtrez par type de prestation et ville pour trouver les agences disponibles.</p>
                        </div>

                        <div className="step">
                            <div className="step-number">02</div>
                            <h3>2. Sélectionnez votre créneau</h3>
                            <p>Envoyez votre demande de réservation sur le créneau idéal en statut En attente.</p>
                        </div>

                        <div className="step">
                            <div className="step-number">03</div>
                            <h3>3. Validation par l'agence</h3>
                            <p>L'agence confirme votre rendez-vous et bloque votre créneau en direct.</p>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}

export default Home;