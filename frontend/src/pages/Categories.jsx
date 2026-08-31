import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../services/api";

const DEFAULT_CATEGORIES = [
    { id: 1, icon: "🚗", name: "Location de voitures", description: "Louez une voiture rapidement et simplement." },
    { id: 2, icon: "💇", name: "Coiffure", description: "Trouvez les meilleurs salons de coiffure et barbiers." },
    { id: 3, icon: "🩺", name: "Médecin", description: "Prenez rendez-vous avec un médecin ou spécialiste." },
    { id: 4, icon: "💅", name: "Beauté & Bien-être", description: "Découvrez les soins du visage, corps et spas." },
    { id: 5, icon: "🏋️", name: "Sport & Fitness", description: "Trouvez des cours de fitness et activités sportives." },
    { id: 6, icon: "🔧", name: "Services divers", description: "Découvrez nos prestataires de dépannage et entretien." }
];

const ICONS = ["🚗", "💇", "🩺", "💅", "🏋️", "🔧", "🏨", "✈️", "🍽️", "🎨"];

function Categories() {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialSearch = searchParams.get("search") || "";

    const [search, setSearch] = useState(initialSearch);
    const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        api.get("/categories")
            .then((res) => {
                if (active && res.data && res.data.length > 0) {
                    const mapped = res.data.map((cat, idx) => ({
                        ...cat,
                        icon: ICONS[idx % ICONS.length]
                    }));
                    setCategories(mapped);
                }
            })
            .catch((err) => {
                console.warn("Could not fetch API categories, using defaults", err);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const filteredCategories = search
        ? categories.filter((c) =>
              c.name.toLowerCase().includes(search.toLowerCase()) ||
              c.description.toLowerCase().includes(search.toLowerCase())
          )
        : categories;

    const handleSearchChange = (e) => {
        const val = e.target.value;
        setSearch(val);
        if (val) {
            setSearchParams({ search: val });
        } else {
            setSearchParams({});
        }
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <span className="section-label">SMARTBOOKING</span>
                <h1>Toutes les catégories</h1>
                <p>
                    Choisissez une catégorie pour découvrir les prestations et agences disponibles.
                </p>

                <div className="filter-search-box">
                    <span>🔍</span>
                    <input
                        type="text"
                        placeholder="Filtrer les catégories..."
                        value={search}
                        onChange={handleSearchChange}
                    />
                    {search && (
                        <button
                            type="button"
                            className="clear-search-btn"
                            onClick={() => {
                                setSearch("");
                                setSearchParams({});
                            }}
                        >
                            ✕
                        </button>
                    )}
                </div>
            </div>

            {search && (
                <div className="search-result-info">
                    Résultats de recherche pour : <strong>"{search}"</strong> ({filteredCategories.length} résultat{filteredCategories.length > 1 ? "s" : ""})
                </div>
            )}

            {loading ? (
                <div className="page-loading">Chargement des catégories...</div>
            ) : (
                <div className="category-grid large">
                    {filteredCategories.map((category) => (
                        <Link
                            key={category.id}
                            to={`/services/${category.id}`}
                            className="category-card"
                        >
                            <div className="category-icon">{category.icon || "✨"}</div>
                            <h3>{category.name}</h3>
                            <p>{category.description}</p>
                            <div className="category-link">
                                Voir les services →
                            </div>
                        </Link>
                    ))}
                </div>
            )}

            {!loading && filteredCategories.length === 0 && (
                <div className="empty-state">
                    <div>🔎</div>
                    <h2>Aucune catégorie trouvée</h2>
                    <p>Aucune catégorie ne correspond à "{search}".</p>
                    <button
                        className="btn-primary"
                        style={{ marginTop: "15px" }}
                        onClick={() => {
                            setSearch("");
                            setSearchParams({});
                        }}
                    >
                        Réinitialiser la recherche
                    </button>
                </div>
            )}
        </div>
    );
}

export default Categories;