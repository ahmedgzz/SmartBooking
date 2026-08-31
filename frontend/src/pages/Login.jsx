import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!email || !password) {
            setError("Veuillez remplir tous les champs.");
            return;
        }

        try {
            setLoading(true);
            const data = await login(email, password);

            const userRole = data?.user?.role?.toUpperCase();

            if (userRole === "ADMIN") {
                navigate("/admin");
            } else if (userRole === "AGENCY") {
                navigate("/agency");
            } else {
                const from = location.state?.from?.pathname || "/";
                navigate(from);
            }
        } catch (err) {
            console.error("Login failed:", err);
            const msg =
                err.response?.data?.message ||
                (typeof err.response?.data === "string" ? err.response.data : null) ||
                "Email ou mot de passe incorrect.";
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <div className="auth-header">
                    <span className="auth-icon">⚡</span>
                    <h1>Connexion</h1>
                    <p>Accédez à votre espace SmartBooking</p>
                </div>

                {error && <div className="error-message">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Adresse Email</label>
                        <input
                            type="email"
                            placeholder="exemple@smartbooking.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label>Mot de passe</label>
                        <input
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        className="primary-button full-width"
                        disabled={loading}
                    >
                        {loading ? "Connexion en cours..." : "Se connecter →"}
                    </button>
                </form>

                <div className="auth-demo-credentials">
                    <p><strong>Comptes de démonstration (cliquez pour remplir) :</strong></p>
                    <div className="demo-pills">
                        <span onClick={() => { setEmail("agency@smartbooking.com"); setPassword("Agency123!"); }}>
                            🏢 Agence / Prestataire (agency@smartbooking.com)
                        </span>
                        <span onClick={() => { setEmail("client@smartbooking.com"); setPassword("Client123!"); }}>
                            👤 Client (client@smartbooking.com)
                        </span>
                        <span onClick={() => { setEmail("admin@smartbooking.com"); setPassword("Admin123!"); }}>
                            🛡️ Administrateur (admin@smartbooking.com)
                        </span>
                    </div>
                </div>

                <div className="auth-footer">
                    <p>Vous n'avez pas encore de compte ?</p>
                    <Link to="/register">Créer un compte gratuitement</Link>
                </div>
            </div>
        </div>
    );
}

export default Login;