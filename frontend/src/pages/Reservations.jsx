import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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

function StarRating({ value, onChange, readOnly = false }) {
    const [hovered, setHovered] = useState(0);

    return (
        <div className="star-rating">
            {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    className={`star-btn ${star <= (hovered || value) ? "star-active" : ""}`}
                    onClick={() => !readOnly && onChange(star)}
                    onMouseEnter={() => !readOnly && setHovered(star)}
                    onMouseLeave={() => !readOnly && setHovered(0)}
                    disabled={readOnly}
                    aria-label={`${star} étoile${star > 1 ? "s" : ""}`}
                >
                    ★
                </button>
            ))}
            {value > 0 && (
                <span className="star-label">
                    {value === 1 && "Très mauvais"}
                    {value === 2 && "Mauvais"}
                    {value === 3 && "Correct"}
                    {value === 4 && "Bien"}
                    {value === 5 && "Excellent !"}
                </span>
            )}
        </div>
    );
}

function ReviewModal({ reservation, onClose, onSuccess }) {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (rating === 0) {
            setError("Veuillez sélectionner une note.");
            return;
        }
        setSubmitting(true);
        setError("");
        try {
            const res = await api.post("/reviews", {
                serviceId: reservation.serviceId,
                rating,
                comment
            });
            onSuccess(reservation.serviceId, res.data?.isFlagged);
        } catch (err) {
            const msg = err.response?.data?.message || "Erreur lors de la soumission de l'avis.";
            setError(msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div>
                        <h2>Laisser un avis</h2>
                        <p style={{ color: "var(--text-muted)", marginTop: "4px" }}>📦 {reservation.serviceName}</p>
                    </div>
                    <button className="modal-close-btn" onClick={onClose} aria-label="Fermer">×</button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Votre note *</label>
                        <StarRating value={rating} onChange={setRating} />
                    </div>

                    <div className="form-group">
                        <label htmlFor="review-comment">Votre commentaire</label>
                        <textarea
                            id="review-comment"
                            className="form-select"
                            placeholder="Partagez votre expérience avec cette prestation..."
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            rows={4}
                            maxLength={1000}
                        />
                        <small style={{ color: "var(--text-muted)", display: "block", textAlign: "right" }}>
                            {comment.length}/1000
                        </small>
                    </div>

                    {error && <div className="error-message">{error}</div>}

                    <div className="modal-actions">
                        <button type="button" className="secondary-btn" onClick={onClose}>
                            Annuler
                        </button>
                        <button
                            type="submit"
                            className="primary-button"
                            disabled={submitting || rating === 0}
                        >
                            {submitting ? "Envoi en cours..." : "Soumettre l'avis ⭐"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function Reservations() {
    const { user } = useAuth();
    const [reservations, setReservations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [cancellingId, setCancellingId] = useState(null);
    const [reviewedServiceIds, setReviewedServiceIds] = useState(new Set());
    const [reviewModal, setReviewModal] = useState(null);

    useEffect(() => {
        let isMounted = true;

        Promise.allSettled([
            api.get("/reservations/my"),
            api.get("/reviews/my")
        ]).then(([resResponse, revResponse]) => {
            if (!isMounted) return;

            if (resResponse.status === "fulfilled" && resResponse.value.data) {
                setReservations(resResponse.value.data);
            } else if (user?.id) {
                api.get(`/reservations/client/${user.id}`)
                    .then((fb) => {
                        if (isMounted) setReservations(fb.data || []);
                    })
                    .catch(() => {});
            }

            if (revResponse.status === "fulfilled" && revResponse.value.data) {
                const ids = new Set(revResponse.value.data.map((r) => r.serviceId));
                setReviewedServiceIds(ids);
            }
        }).catch(() => {
            if (isMounted) setMessage("Impossible de charger vos réservations.");
        }).finally(() => {
            if (isMounted) setLoading(false);
        });

        return () => {
            isMounted = false;
        };
    }, [user?.id]);

    const handleCancel = async (id) => {
        if (!window.confirm("Êtes-vous sûr de vouloir annuler cette demande de réservation ?")) {
            return;
        }

        setCancellingId(id);
        setMessage("");

        try {
            await api.put(`/reservations/${id}/cancel`);
            setReservations((prev) =>
                prev.map((r) => (r.id === id ? { ...r, status: "CANCELLED" } : r))
            );
            setMessage("Réservation annulée avec succès.");
        } catch (err) {
            console.error("Cancel failed:", err);
            setMessage("Erreur lors de l'annulation de la réservation.");
        } finally {
            setCancellingId(null);
        }
    };

    const handleReviewSuccess = (serviceId, isFlagged) => {
        setReviewedServiceIds((prev) => new Set([...prev, serviceId]));
        setReviewModal(null);
        if (isFlagged) {
            setMessage("⚠️ Votre avis a été enregistré et sera examiné par l'équipe de modération.");
        } else {
            setMessage("✅ Merci ! Votre avis a bien été publié avec succès.");
        }
    };

    const getStatusBadge = (status) => {
        const s = (status || "PENDING").toUpperCase();
        switch (s) {
            case "ACCEPTED":
            case "CONFIRMED":
                return <span className="status-badge confirmed">🟢 Confirmée</span>;
            case "PENDING":
                return <span className="status-badge pending">🟡 En attente de confirmation</span>;
            case "REJECTED":
                return <span className="status-badge cancelled">🔴 Refusée par l'agence</span>;
            case "CANCELLED":
                return <span className="status-badge cancelled">⚪ Annulée / Expirée</span>;
            default:
                return <span className="status-badge">{status}</span>;
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return "-";
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString("fr-FR", {
            weekday: "short",
            year: "numeric",
            month: "short",
            day: "numeric"
        });
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <span className="section-label">ESPACE CLIENT</span>
                <h1>Mes réservations</h1>
                <p>Suivez l'état de vos demandes de réservation et consultez vos rendez-vous confirmés.</p>
            </div>

            {message && <div className="alert-message">{message}</div>}

            {loading ? (
                <div className="page-loading">Chargement de vos réservations...</div>
            ) : reservations.length === 0 ? (
                <div className="empty-state">
                    <div>📅</div>
                    <h2>Aucune réservation trouvée</h2>
                    <p>Vous n'avez pas encore réservé de service.</p>
                    <Link to="/services" className="primary-button" style={{ marginTop: "15px" }}>
                        Découvrir les services disponibles →
                    </Link>
                </div>
            ) : (
                <div className="reservations-grid">
                    {reservations.map((r) => {
                        const isAccepted = r.status === "ACCEPTED" || r.status === "CONFIRMED";
                        const isPending = r.status === "PENDING";
                        const isClosed = r.status === "CANCELLED" || r.status === "REJECTED";

                        return (
                            <div key={r.id} className={`reservation-card ${isClosed ? "card-cancelled" : ""}`}>
                                <div className="reservation-card-header">
                                    <div>
                                        <span className="res-icon">⚡</span>
                                        <h3 className="res-title">{r.serviceName || "Service"}</h3>
                                    </div>
                                    {getStatusBadge(r.status)}
                                </div>

                                <div className="res-details">
                                    <div className="res-detail-row">
                                        <span>🏢 Prestataire :</span>
                                        <strong>{r.agencyName || "Agence"}</strong>
                                    </div>
                                    {r.zoneName && (
                                        <div className="res-detail-row">
                                            <span>📍 Zone :</span>
                                            <strong>{r.zoneName}</strong>
                                        </div>
                                    )}
                                    {r.duration && (
                                        <div className="res-detail-row">
                                            <span>⏱️ Durée :</span>
                                            <strong>{formatDuration(r.duration, r.durationUnit)}</strong>
                                        </div>
                                    )}
                                    <div className="res-detail-row">
                                        <span>📅 Date :</span>
                                        <strong>{formatDate(r.date)}</strong>
                                    </div>
                                    <div className="res-detail-row">
                                        <span>⏰ Horaire :</span>
                                        <strong>
                                            {r.startTime?.substring(0, 5) || "09:00"}
                                            {r.endTime ? ` - ${r.endTime.substring(0, 5)}` : ""}
                                        </strong>
                                    </div>
                                    {r.servicePrice > 0 && (
                                        <div className="res-detail-row">
                                            <span>💰 Tarif :</span>
                                            <strong className="res-price">{r.servicePrice} DT</strong>
                                        </div>
                                    )}
                                </div>

                                <div className="res-card-actions">
                                    {isPending ? (
                                        <button
                                            className="btn-cancel"
                                            disabled={cancellingId === r.id}
                                            onClick={() => handleCancel(r.id)}
                                        >
                                            {cancellingId === r.id
                                                ? "Annulation..."
                                                : "Annuler la demande"}
                                        </button>
                                    ) : isAccepted ? (
                                        <span style={{ fontSize: "13px", color: "#059669", fontWeight: "600", padding: "6px 12px", background: "rgba(16,185,129,0.1)", borderRadius: "8px" }}>
                                            🔒 Confirmée
                                        </span>
                                    ) : (
                                        <span className="text-muted" style={{ fontSize: "13px" }}>
                                            {r.status === "REJECTED" ? "Réservation refusée par l'agence" : "Cette réservation est annulée / expirée"}
                                        </span>
                                    )}

                                    {/* Bouton Laisser un avis — uniquement si ACCEPTED / CONFIRMED */}
                                    {isAccepted && (
                                        reviewedServiceIds.has(r.serviceId) ? (
                                            <span className="review-done-badge" style={{ padding: "6px 12px", background: "rgba(16,185,129,0.1)", color: "#10b981", borderRadius: "8px", fontWeight: "600" }}>
                                                ⭐ Avis déposé
                                            </span>
                                        ) : (
                                            <button
                                                className="primary-button small"
                                                onClick={() => setReviewModal(r)}
                                            >
                                                ✏️ Laisser un avis
                                            </button>
                                        )
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modale de review */}
            {reviewModal && (
                <ReviewModal
                    reservation={reviewModal}
                    onClose={() => setReviewModal(null)}
                    onSuccess={handleReviewSuccess}
                />
            )}
        </div>
    );
}

export default Reservations;