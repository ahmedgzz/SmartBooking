import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

const TUNISIA_GOVERNORATES = [
    "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa",
    "Jendouba", "Kairouan", "Kasserine", "Kébili", "Le Kef", "Mahdia",
    "La Manouba", "Médenine", "Monastir", "Nabeul", "Sfax", "Sidi Bouzid",
    "Siliana", "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan"
];

function Register() {
    const navigate = useNavigate();
    const { register } = useAuth();

    const [form, setForm] = useState({
        firstName: "",
        lastName: "",
        agencyName: "",
        taxNumber: "",
        commercialRegister: "",
        businessAddress: "",
        email: "",
        phone: "",
        password: "",
        role: "CLIENT",
        zoneId: ""
    });

    const [selectedZoneIds, setSelectedZoneIds] = useState([]);
    const [zones, setZones] = useState([]);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [agencySubmitted, setAgencySubmitted] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let active = true;
        api.get("/zones")
            .then((res) => {
                if (active && res.data && res.data.length > 0) {
                    setZones(res.data);
                } else if (active) {
                    // Fallback to static Tunisian governorates
                    setZones(TUNISIA_GOVERNORATES.map((name, idx) => ({ id: idx + 1, name })));
                }
            })
            .catch(() => {
                if (active) {
                    setZones(TUNISIA_GOVERNORATES.map((name, idx) => ({ id: idx + 1, name })));
                }
            });
        return () => {
            active = false;
        };
    }, []);

    const toggleZoneSelection = (zoneId) => {
        const idNum = parseInt(zoneId, 10);
        if (!idNum) return;
        setSelectedZoneIds((prev) =>
            prev.includes(idNum) ? prev.filter((id) => id !== idNum) : [...prev, idNum]
        );
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");

        if (!form.firstName || !form.lastName || !form.email || !form.password) {
            setError("Veuillez remplir tous les champs obligatoires.");
            return;
        }

        if (form.role === "AGENCY") {
            if (!form.taxNumber.trim()) {
                setError("Le Matricule Fiscal ou l'identifiant RNE est obligatoire pour valider votre agence.");
                return;
            }
            if (selectedZoneIds.length === 0 && !form.zoneId) {
                setError("Veuillez sélectionner au moins une zone / ville d'implantation pour votre agence.");
                return;
            }
        }

        try {
            setLoading(true);
            const activeZoneIds = selectedZoneIds.length > 0
                ? selectedZoneIds
                : (form.zoneId ? [parseInt(form.zoneId, 10)] : []);

            const payload = {
                ...form,
                zoneId: activeZoneIds[0] || null,
                zoneIds: activeZoneIds
            };

            const res = await register(payload);

            if (form.role === "AGENCY" || res?.isPendingApproval) {
                setAgencySubmitted(true);
                setSuccess("Votre dossier d'agence a été soumis avec succès ! Un administrateur va vérifier vos informations et valider votre compte.");
            } else {
                setSuccess("Compte créé avec succès ! Redirection vers la page de connexion...");
                setTimeout(() => {
                    navigate("/login");
                }, 1500);
            }
        } catch (err) {
            console.error("Registration error:", err);
            const msg =
                err.response?.data?.message ||
                (typeof err.response?.data === "string" ? err.response.data : null) ||
                "Impossible de créer le compte.";
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    if (agencySubmitted) {
        return (
            <div className="auth-page">
                <div className="auth-card" style={{ textAlign: "center", maxWidth: "560px" }}>
                    <div style={{ fontSize: "52px", marginBottom: "16px" }}>⏳</div>
                    <h1 style={{ fontSize: "24px", color: "var(--primary-color, #4f46e5)", marginBottom: "12px" }}>
                        Demande d'inscription Agence en attente
                    </h1>
                    <p style={{ color: "var(--text-muted, #64748b)", lineHeight: "1.6", marginBottom: "20px" }}>
                        Merci d'avoir rejoint <strong>SmartBooking</strong>. Afin de garantir l'authenticité des prestataires, votre compte et votre <strong>Matricule Fiscal / RNE</strong> sont en cours de vérification par nos administrateurs.
                    </p>

                    <div style={{
                        background: "rgba(79, 70, 229, 0.06)",
                        border: "1px solid rgba(79, 70, 229, 0.2)",
                        borderRadius: "12px",
                        padding: "16px",
                        textAlign: "left",
                        marginBottom: "24px",
                        fontSize: "14px"
                    }}>
                        <div style={{ fontWeight: "600", marginBottom: "6px", color: "#4338ca" }}>
                            📋 Récapitulatif de votre dossier :
                        </div>
                        <div>🏢 <strong>Agence :</strong> {form.agencyName || `${form.firstName} ${form.lastName}`}</div>
                        <div>📄 <strong>Matricule Fiscal / RNE :</strong> {form.taxNumber}</div>
                        <div>👤 <strong>Responsable :</strong> {form.firstName} {form.lastName}</div>
                        <div>✉️ <strong>Email :</strong> {form.email}</div>
                    </div>

                    <p style={{ fontSize: "13px", color: "#64748b", marginBottom: "24px" }}>
                        Dès que l'administrateur aura vérifié et accepté votre demande, vous pourrez vous connecter et publier vos prestations.
                    </p>

                    <Link to="/login" className="primary-button" style={{ display: "inline-block", padding: "12px 28px", textDecoration: "none" }}>
                        Retour à la page de connexion
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="auth-page">
            <div className="auth-card register-card">
                <div className="auth-header">
                    <span className="auth-icon">✨</span>
                    <h1>Créer un compte</h1>
                    <p>Rejoignez SmartBooking en quelques secondes</p>
                </div>

                {error && <div className="error-message">{error}</div>}
                {success && <div className="success-message">{success}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Type de compte</label>
                        <select
                            name="role"
                            value={form.role}
                            onChange={handleChange}
                            className="form-select"
                            style={{ fontWeight: "600" }}
                        >
                            <option value="CLIENT">👤 Client (Particulier)</option>
                            <option value="AGENCY">🏢 Agence / Prestataire professionnel</option>
                        </select>
                    </div>

                    {form.role === "AGENCY" && (
                        <div style={{
                            background: "linear-gradient(135deg, rgba(79,70,229,0.06), rgba(99,102,241,0.02))",
                            border: "1px solid rgba(79,70,229,0.25)",
                            borderRadius: "12px",
                            padding: "16px",
                            marginBottom: "20px"
                        }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                                <span style={{ fontSize: "18px" }}>🛡️</span>
                                <strong style={{ color: "#4338ca", fontSize: "14px" }}>
                                    Vérification de l'Entreprise / Agence
                                </strong>
                            </div>
                            <p style={{ fontSize: "12px", color: "var(--text-muted, #64748b)", marginTop: "-4px", marginBottom: "14px" }}>
                                Ces informations permettent à l'administrateur de certifier l'authenticité de votre entreprise avant d'activer votre compte.
                            </p>

                            <div className="form-group">
                                <label>Nom commercial / Raison sociale de l'agence *</label>
                                <input
                                    type="text"
                                    name="agencyName"
                                    placeholder="Ex: AutoDrive Tunisie, Salon Élégance..."
                                    value={form.agencyName}
                                    onChange={handleChange}
                                    required={form.role === "AGENCY"}
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label>Matricule Fiscal / Identifiant RNE *</label>
                                    <input
                                        type="text"
                                        name="taxNumber"
                                        placeholder="Ex: 1458923/A/P/M/000"
                                        value={form.taxNumber}
                                        onChange={handleChange}
                                        required={form.role === "AGENCY"}
                                    />
                                </div>

                                <div className="form-group">
                                    <label>N° Registre de commerce / Patente</label>
                                    <input
                                        type="text"
                                        name="commercialRegister"
                                        placeholder="Ex: RC-B202100492"
                                        value={form.commercialRegister}
                                        onChange={handleChange}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Adresse du siège / Local commercial</label>
                                <input
                                    type="text"
                                    name="businessAddress"
                                    placeholder="Ex: 15 Avenue Habib Bourguiba, Centre Ville"
                                    value={form.businessAddress}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>
                    )}

                    <div className="form-row">
                        <div className="form-group">
                            <label>{form.role === "AGENCY" ? "Prénom du responsable *" : "Prénom *"}</label>
                            <input
                                type="text"
                                name="firstName"
                                placeholder="Ahmed"
                                value={form.firstName}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>{form.role === "AGENCY" ? "Nom du responsable *" : "Nom *"}</label>
                            <input
                                type="text"
                                name="lastName"
                                placeholder="Ben Ali"
                                value={form.lastName}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Adresse Email *</label>
                        <input
                            type="email"
                            name="email"
                            placeholder="contact@monagence.com"
                            value={form.email}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label>Numéro de téléphone *</label>
                            <input
                                type="tel"
                                name="phone"
                                placeholder="98 123 456"
                                value={form.phone}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {form.role !== "AGENCY" && (
                            <div className="form-group">
                                <label>Gouvernorat / Ville (Tunisie)</label>
                                <select
                                    name="zoneId"
                                    value={form.zoneId}
                                    onChange={handleChange}
                                    className="form-select"
                                >
                                    <option value="">-- Choisir une ville / gouvernorat --</option>
                                    {zones.map((z) => (
                                        <option key={z.id} value={z.id}>
                                            📍 {z.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    {form.role === "AGENCY" && (
                        <div className="form-group" style={{ marginBottom: "20px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                                <label style={{ margin: 0 }}>
                                    Zones / Villes couvertes par l'agence * ({selectedZoneIds.length} sélectionnée{selectedZoneIds.length > 1 ? "s" : ""})
                                </label>
                                <small style={{ color: "#6366f1", fontWeight: "600" }}>
                                    Sélection multiple autorisée
                                </small>
                            </div>

                            {/* Multi-select Dropdown to add */}
                            <select
                                className="form-select"
                                onChange={(e) => {
                                    if (e.target.value) {
                                        toggleZoneSelection(e.target.value);
                                        e.target.value = "";
                                    }
                                }}
                                style={{ marginBottom: "10px" }}
                            >
                                <option value="">➕ Ajouter une zone / ville à votre couverture...</option>
                                {zones.map((z) => (
                                    <option key={z.id} value={z.id} disabled={selectedZoneIds.includes(z.id)}>
                                        📍 {z.name} {selectedZoneIds.includes(z.id) ? "✓ (Déjà ajoutée)" : ""}
                                    </option>
                                ))}
                            </select>

                            {/* Clickable Quick-Toggle Chips for all 24 Governorates */}
                            <div style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: "6px",
                                maxHeight: "140px",
                                overflowY: "auto",
                                padding: "10px",
                                background: "rgba(0,0,0,0.02)",
                                border: "1px solid var(--border-color, #e2e8f0)",
                                borderRadius: "8px"
                            }}>
                                {zones.map((z) => {
                                    const isSelected = selectedZoneIds.includes(z.id);
                                    return (
                                        <button
                                            key={z.id}
                                            type="button"
                                            onClick={() => toggleZoneSelection(z.id)}
                                            style={{
                                                padding: "4px 10px",
                                                borderRadius: "20px",
                                                border: isSelected ? "1px solid #4f46e5" : "1px solid #cbd5e1",
                                                background: isSelected ? "linear-gradient(135deg, #4f46e5, #6366f1)" : "white",
                                                color: isSelected ? "white" : "#334155",
                                                fontSize: "12px",
                                                fontWeight: isSelected ? "600" : "400",
                                                cursor: "pointer",
                                                transition: "all 0.15s ease",
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "4px"
                                            }}
                                        >
                                            <span>{isSelected ? "✓" : "📍"}</span>
                                            {z.name}
                                        </button>
                                    );
                                })}
                            </div>

                            {selectedZoneIds.length === 0 && (
                                <small style={{ color: "#ef4444", marginTop: "4px", display: "block" }}>
                                    ⚠️ Veuillez cliquer sur au moins une ville / zone pour votre agence.
                                </small>
                            )}
                        </div>
                    )}

                    <div className="form-group">
                        <label>Mot de passe *</label>
                        <input
                            type="password"
                            name="password"
                            placeholder="••••••••"
                            value={form.password}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    {form.role === "AGENCY" && (
                        <div style={{
                            fontSize: "12px",
                            color: "#6366f1",
                            background: "rgba(99, 102, 241, 0.08)",
                            padding: "10px 14px",
                            borderRadius: "8px",
                            marginBottom: "16px"
                        }}>
                            ℹ️ <strong>Note importante :</strong> L'administrateur vérifiera l'authenticité de vos justificatifs avant de valider votre compte.
                        </div>
                    )}

                    <button
                        type="submit"
                        className="primary-button full-width"
                        disabled={loading}
                    >
                        {loading
                            ? "Création en cours..."
                            : form.role === "AGENCY"
                            ? "Soumettre le dossier d'agence →"
                            : "Créer mon compte →"}
                    </button>
                </form>

                <div className="auth-footer">
                    <p>Vous avez déjà un compte ?</p>
                    <Link to="/login">Se connecter</Link>
                </div>
            </div>
        </div>
    );
}

export default Register;