import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isAuthenticated, logout } = useAuth();

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    const isActive = (path) => {
        if (path === "/" && location.pathname === "/") return "active";
        if (path !== "/" && location.pathname.startsWith(path)) return "active";
        return "";
    };

    return (
        <header className="navbar-header">
            <div className="container nav-container">
                <Link to="/" className="nav-logo">
                    <span className="logo-icon">⚡</span>
                    Smart<span className="logo-highlight">Booking</span>
                </Link>

                <nav className="nav-links">
                    <Link to="/" className={`nav-link ${isActive("/")}`}>
                        Accueil
                    </Link>
                    <Link to="/categories" className={`nav-link ${isActive("/categories")}`}>
                        Catégories
                    </Link>
                    <Link to="/services" className={`nav-link ${isActive("/services")}`}>
                        Services
                    </Link>
                    <Link to="/recommendation" className={`nav-link ${isActive("/recommendation")}`}>
                        ✨ Recommandation IA
                    </Link>

                    {isAuthenticated && user?.role === "CLIENT" && (
                        <Link to="/reservations" className={`nav-link ${isActive("/reservations")}`}>
                            📅 Mes réservations
                        </Link>
                    )}

                    {isAuthenticated && user?.role === "AGENCY" && (
                        <Link to="/agency" className={`nav-link ${isActive("/agency")}`} style={{ color: "var(--primary)", fontWeight: "700" }}>
                            🏢 Mon Espace Agence
                        </Link>
                    )}

                    {isAuthenticated && user?.role === "ADMIN" && (
                        <Link to="/admin" className={`nav-link ${isActive("/admin")}`}>
                            🛡️ Administration
                        </Link>
                    )}
                </nav>

                <div className="nav-actions">
                    {!isAuthenticated ? (
                        <>
                            <Link to="/login" className="btn-nav-login">
                                Connexion
                            </Link>
                            <Link to="/register" className="btn-nav-register">
                                Créer un compte
                            </Link>
                        </>
                    ) : (
                        <div className="user-profile-menu">
                            <span className="user-badge">
                                {user?.role === "AGENCY" ? "🏢" : user?.role === "ADMIN" ? "🛡️" : "👤"}{" "}
                                {user?.firstName || "Utilisateur"} ({user?.role})
                            </span>
                            <button onClick={handleLogout} className="btn-logout">
                                Déconnexion
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}

export default Navbar;