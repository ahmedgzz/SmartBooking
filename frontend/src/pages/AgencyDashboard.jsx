import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/useAuth";

function formatDuration(duration, unit) {
    if (!duration || duration <= 0) duration = 1;
    const u = (unit || "HOUR").toUpperCase();
    if (u === "DAY") return `${duration} jour${duration > 1 ? "s" : ""}`;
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

function AgencyDashboard() {
    const { user } = useAuth();

    const [activeTab, setActiveTab] = useState("reservations"); // default to reservations to see pending requests
    const [services, setServices] = useState([]);
    const [categories, setCategories] = useState([]);
    const [reservations, setReservations] = useState([]);

    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    // Modal state for adding a service
    const [showAddModal, setShowAddModal] = useState(false);
    const [newService, setNewService] = useState({
        name: "",
        description: "",
        price: "",
        duration: 1,
        durationUnit: "HOUR",
        categoryId: ""
    });
    const [creatingService, setCreatingService] = useState(false);

    const refreshData = () => {
        Promise.allSettled([
            api.get("/services/my-services"),
            api.get("/categories"),
            api.get("/reservations/agency")
        ]).then(([servicesRes, categoriesRes, reservationsRes]) => {
            if (servicesRes.status === "fulfilled" && servicesRes.value.data) {
                setServices(servicesRes.value.data);
            }
            if (categoriesRes.status === "fulfilled" && categoriesRes.value.data) {
                setCategories(categoriesRes.value.data);
            }
            if (reservationsRes.status === "fulfilled" && reservationsRes.value.data) {
                setReservations(reservationsRes.value.data);
            }
        });
    };

    useEffect(() => {
        let isMounted = true;

        Promise.allSettled([
            api.get("/services/my-services"),
            api.get("/categories"),
            api.get("/reservations/agency")
        ]).then(([servicesRes, categoriesRes, reservationsRes]) => {
            if (!isMounted) return;
            if (servicesRes.status === "fulfilled" && servicesRes.value.data) {
                setServices(servicesRes.value.data);
            }
            if (categoriesRes.status === "fulfilled" && categoriesRes.value.data) {
                setCategories(categoriesRes.value.data);
            }
            if (reservationsRes.status === "fulfilled" && reservationsRes.value.data) {
                setReservations(reservationsRes.value.data);
            }
        }).catch(() => {
            if (isMounted) setErrorMessage("Erreur lors du chargement des données.");
        }).finally(() => {
            if (isMounted) setLoading(false);
        });

        return () => {
            isMounted = false;
        };
    }, [user?.id]);

    // Handle create service
    const handleCreateService = async (e) => {
        e.preventDefault();
        setMessage("");
        setErrorMessage("");

        if (!newService.name || !newService.price) {
            setErrorMessage("Veuillez renseigner le nom et le tarif du service.");
            return;
        }

        setCreatingService(true);
        try {
            const payload = {
                name: newService.name,
                description: newService.description,
                price: parseFloat(newService.price),
                duration: parseInt(newService.duration, 10) || 1,
                durationUnit: newService.durationUnit || "HOUR",
                categoryId: parseInt(newService.categoryId, 10) || (categories[0]?.id ?? 1),
                agencyId: user?.id
            };

            await api.post("/services", payload);

            setMessage("Nouveau service ajouté avec succès !");
            setShowAddModal(false);
            setNewService({
                name: "",
                description: "",
                price: "",
                duration: 1,
                durationUnit: "HOUR",
                categoryId: categories[0]?.id ? String(categories[0].id) : ""
            });

            refreshData();
        } catch (err) {
            console.error("Failed to create service:", err);
            setErrorMessage(err.response?.data?.message || "Impossible de créer le service.");
        } finally {
            setCreatingService(false);
        }
    };

    // Handle delete service
    const handleDeleteService = async (id) => {
        if (!window.confirm("Êtes-vous sûr de vouloir supprimer ce service ?")) {
            return;
        }

        try {
            await api.delete(`/services/${id}`);
            setMessage("Service supprimé avec succès.");
            setServices((prev) => prev.filter((s) => s.id !== id));
        } catch (err) {
            console.error("Delete service error:", err);
            setErrorMessage("Erreur lors de la suppression du service.");
        }
    };

    // Handle ACCEPT reservation
    const handleAcceptReservation = async (resId) => {
        setMessage("");
        setErrorMessage("");
        try {
            await api.put(`/reservations/${resId}/accept`);
            setReservations((prev) =>
                prev.map((r) => (r.id === resId ? { ...r, status: "ACCEPTED" } : r))
            );
            setMessage("✅ Réservation acceptée avec succès ! Le créneau a été bloqué.");
            if (selectedServiceId) fetchSlotsForService(selectedServiceId);
        } catch (err) {
            console.error("Error accepting reservation:", err);
            setErrorMessage(err.response?.data?.message || "Erreur lors de l'acceptation de la réservation.");
        }
    };

    // Handle REJECT reservation
    const handleRejectReservation = async (resId) => {
        if (!window.confirm("Êtes-vous sûr de vouloir refuser cette réservation ?")) return;

        setMessage("");
        setErrorMessage("");
        try {
            await api.put(`/reservations/${resId}/reject`);
            setReservations((prev) =>
                prev.map((r) => (r.id === resId ? { ...r, status: "REJECTED" } : r))
            );
            setMessage("Réservation refusée. Le créneau reste disponible.");
            if (selectedServiceId) fetchSlotsForService(selectedServiceId);
        } catch (err) {
            console.error("Error rejecting reservation:", err);
            setErrorMessage(err.response?.data?.message || "Erreur lors du refus de la réservation.");
        }
    };

    const pendingCount = reservations.filter((r) => r.status === "PENDING").length;

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <span className="section-label">PORTAIL PRESTATAIRE & AGENCE</span>
                <h1>Espace Agence : {user?.firstName} {user?.lastName}</h1>
                <p>
                    Gérez votre catalogue de services, publiez vos disponibilités et acceptez ou refusez les demandes de réservations de vos clients.
                </p>
            </div>

            {/* Global Alerts */}
            {message && <div className="alert-message" style={{ background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid #10b981" }}>{message}</div>}
            {errorMessage && <div className="error-message">{errorMessage}</div>}

            {/* Navigation Tabs */}
            <div className="agency-tabs-bar">
                <button
                    className={`agency-tab-btn ${activeTab === "reservations" ? "active" : ""}`}
                    onClick={() => setActiveTab("reservations")}
                >
                    👥 Demandes de réservation {pendingCount > 0 ? `(${pendingCount} en attente)` : `(${reservations.length})`}
                </button>
                <button
                    className={`agency-tab-btn ${activeTab === "services" ? "active" : ""}`}
                    onClick={() => setActiveTab("services")}
                >
                    📌 Mes Services ({services.length})
                </button>
            </div>

            {loading ? (
                <div className="page-loading">Chargement de votre espace agence...</div>
            ) : (
                <>
                    {/* TAB 1: DEMANDES & RÉSERVATIONS REÇUES */}
                    {activeTab === "reservations" && (
                        <div>
                            <div className="agency-section-top">
                                <div>
                                    <h2>Demandes de rendez-vous reçues</h2>
                                    <p className="text-muted">
                                        Acceptez ou refusez les réservations envoyées par vos clients.
                                    </p>
                                </div>
                            </div>

                            {reservations.length === 0 ? (
                                <div className="empty-state">
                                    <div>👥</div>
                                    <h2>Aucune réservation pour le moment</h2>
                                    <p>Vous n'avez pas encore reçu de demandes de la part de clients.</p>
                                </div>
                            ) : (
                                <div className="admin-table-card">
                                    <div className="table-responsive">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>Client</th>
                                                    <th>Contact</th>
                                                    <th>Service & Durée</th>
                                                    <th>Date du RDV</th>
                                                    <th>Horaire</th>
                                                    <th>Statut</th>
                                                    <th style={{ textAlign: "center", minWidth: "190px" }}>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reservations.map((r) => {
                                                    const isPending = r.status === "PENDING";
                                                    const isAccepted = r.status === "ACCEPTED" || r.status === "CONFIRMED";
                                                    const isRejected = r.status === "REJECTED";
                                                    const isCancelled = r.status === "CANCELLED";

                                                    return (
                                                        <tr key={r.id} style={{ background: isPending ? "rgba(245, 158, 11, 0.05)" : "transparent" }}>
                                                            <td><strong>{r.clientName || "Client"}</strong></td>
                                                            <td>
                                                                <div>{r.clientEmail || "-"}</div>
                                                                <small style={{ color: "var(--text-muted)" }}>{r.clientPhone || ""}</small>
                                                            </td>
                                                            <td>
                                                                <strong>{r.serviceName}</strong>
                                                                <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                                                                    ⏱️ {formatDuration(r.duration, r.durationUnit)} • {r.servicePrice > 0 ? `${r.servicePrice} DT` : ""}
                                                                </div>
                                                            </td>
                                                            <td>
                                                                {new Date(r.date).toLocaleDateString("fr-FR", {
                                                                    weekday: "short",
                                                                    day: "numeric",
                                                                    month: "short",
                                                                    year: "numeric"
                                                                })}
                                                            </td>
                                                            <td>
                                                                <strong>{r.startTime?.substring(0, 5)} - {r.endTime?.substring(0, 5)}</strong>
                                                            </td>
                                                            <td>
                                                                <span className={`status-badge ${r.status?.toLowerCase()}`}>
                                                                    {isPending && "🟡 En attente"}
                                                                    {isAccepted && "🟢 Confirmée"}
                                                                    {isRejected && "🔴 Refusée"}
                                                                    {isCancelled && "⚪ Annulée / Expirée"}
                                                                </span>
                                                            </td>
                                                            <td style={{ textAlign: "center" }}>
                                                                {isPending ? (
                                                                    <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
                                                                        <button
                                                                            type="button"
                                                                            className="primary-button small"
                                                                            style={{ background: "#10b981", borderColor: "#10b981", padding: "6px 14px" }}
                                                                            onClick={() => handleAcceptReservation(r.id)}
                                                                        >
                                                                            ✅ Accepter
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            className="btn-agency-delete"
                                                                            style={{ padding: "6px 12px" }}
                                                                            onClick={() => handleRejectReservation(r.id)}
                                                                        >
                                                                            ❌ Refuser
                                                                        </button>
                                                                    </div>
                                                                ) : isAccepted ? (
                                                                    <div style={{ display: "flex", gap: "6px", justifyContent: "center", alignItems: "center" }}>
                                                                        <span style={{ color: "#10b981", fontWeight: "600", fontSize: "13px", padding: "4px 8px", background: "rgba(16,185,129,0.1)", borderRadius: "6px" }}>
                                                                            ✓ Confirmée
                                                                        </span>
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-muted" style={{ fontSize: "13px" }}>
                                                                        {isRejected ? "Refusée" : "Annulée / Expirée"}
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 2: MES SERVICES */}
                    {activeTab === "services" && (
                        <div>
                            <div className="agency-section-top">
                                <h2>Vos prestations actives</h2>
                                <button
                                    className="primary-button"
                                    onClick={() => setShowAddModal(true)}
                                >
                                    ➕ Ajouter un nouveau service
                                </button>
                            </div>

                            {services.length === 0 ? (
                                <div className="empty-state">
                                    <div>⚡</div>
                                    <h2>Vous n'avez pas encore publié de service</h2>
                                    <p>Cliquez sur le bouton ci-dessous pour ajouter votre première prestation.</p>
                                    <button
                                        className="primary-button"
                                        style={{ marginTop: "15px" }}
                                        onClick={() => setShowAddModal(true)}
                                    >
                                        ➕ Créer mon premier service
                                    </button>
                                </div>
                            ) : (
                                <div className="service-grid">
                                    {services.map((service) => (
                                        <div key={service.id} className="service-card">
                                            <div className="service-top">
                                                <span className="service-icon">⚡</span>
                                                <span className="price-tag">{service.price} DT</span>
                                            </div>

                                            <h2>{service.name}</h2>
                                            <p className="service-desc">{service.description}</p>

                                            <div className="service-meta">
                                                <span className="meta-item">
                                                    ⏱️ {formatDuration(service.duration, service.durationUnit)}
                                                </span>
                                                <span className="meta-item">
                                                    📂 {service.category?.name || "Catégorie"}
                                                </span>
                                                <span className="meta-item">
                                                    📅 {service.slotsCount ?? 0} créneau(x) libre(s)
                                                </span>
                                            </div>

                                            <div className="agency-card-actions-row">
                                                <button
                                                    className="btn-agency-plan"
                                                    onClick={() => {
                                                        setSelectedServiceId(String(service.id));
                                                        setActiveTab("calendar");
                                                    }}
                                                >
                                                    📅 Gérer créneaux
                                                </button>
                                                <button
                                                    className="btn-agency-delete"
                                                    onClick={() => handleDeleteService(service.id)}
                                                >
                                                    🗑️ Supprimer
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* MODAL: AJOUTER UN SERVICE */}
            {showAddModal && (
                <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>➕ Publier une nouvelle prestation</h2>
                            <button className="modal-close-btn" onClick={() => setShowAddModal(false)}>
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleCreateService}>
                            <div className="form-group">
                                <label>Nom du service *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: Location SUV Automatique, Coupe & Brushing..."
                                    value={newService.name}
                                    onChange={(e) =>
                                        setNewService((prev) => ({ ...prev, name: e.target.value }))
                                    }
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Description détaillée</label>
                                <textarea
                                    className="form-select"
                                    rows="3"
                                    placeholder="Décrivez votre prestation, conditions, etc..."
                                    value={newService.description}
                                    onChange={(e) =>
                                        setNewService((prev) => ({ ...prev, description: e.target.value }))
                                    }
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label>Tarif (DT) *</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        placeholder="Ex: 50"
                                        value={newService.price}
                                        onChange={(e) =>
                                            setNewService((prev) => ({ ...prev, price: e.target.value }))
                                        }
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Durée *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="1"
                                        value={newService.duration}
                                        onChange={(e) =>
                                            setNewService((prev) => ({ ...prev, duration: e.target.value }))
                                        }
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Unité *</label>
                                    <select
                                        className="form-select"
                                        value={newService.durationUnit}
                                        onChange={(e) =>
                                            setNewService((prev) => ({ ...prev, durationUnit: e.target.value }))
                                        }
                                    >
                                        <option value="MINUTE">Minute(s)</option>
                                        <option value="HOUR">Heure(s)</option>
                                        <option value="DAY">Jour(s)</option>
                                    </select>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Catégorie</label>
                                <select
                                    className="form-select"
                                    value={newService.categoryId}
                                    onChange={(e) =>
                                        setNewService((prev) => ({ ...prev, categoryId: e.target.value }))
                                    }
                                >
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="secondary-btn"
                                    onClick={() => setShowAddModal(false)}
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    className="primary-button"
                                    disabled={creatingService}
                                >
                                    {creatingService ? "Enregistrement..." : "Créer le service →"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AgencyDashboard;
