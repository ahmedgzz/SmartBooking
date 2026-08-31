import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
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

const COMMON_TIMES = [
    "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
    "11:00", "11:30", "12:00", "13:00", "14:00", "14:30",
    "15:00", "15:30", "16:00", "16:30", "17:00", "18:00"
];

function Calendar() {
    const { serviceId } = useParams();
    const navigate = useNavigate();
    const { user, isAuthenticated } = useAuth();

    const [service, setService] = useState(null);
    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [bookingSlotId, setBookingSlotId] = useState(null);
    const [successMessage, setSuccessMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    // Custom Booking Form State
    const todayStr = new Date().toISOString().split("T")[0];
    const [bookingDate, setBookingDate] = useState(todayStr);
    const [bookingDuration, setBookingDuration] = useState(1);
    const [pickupTime, setPickupTime] = useState("09:00");
    const [bookingNotes, setBookingNotes] = useState("");
    const [activeView, setActiveView] = useState("custom"); // "custom" | "slots"

    useEffect(() => {
        let isMounted = true;

        if (serviceId) {
            Promise.allSettled([
                api.get(`/services/${serviceId}`),
                api.get(`/calendar/service/${serviceId}`)
            ]).then(([serviceRes, slotsRes]) => {
                if (!isMounted) return;
                if (serviceRes.status === "fulfilled" && serviceRes.value.data) {
                    const serv = serviceRes.value.data;
                    setService(serv);
                    // Set default duration based on service
                    const initialDur = (serv.duration && serv.duration > 0 && serv.duration < 100) ? serv.duration : 1;
                    setBookingDuration(initialDur);
                }
                if (slotsRes.status === "fulfilled" && slotsRes.value.data) {
                    setSlots(slotsRes.value.data);
                }
            }).catch(() => {
                if (isMounted) setErrorMessage("Erreur lors du chargement des informations du service.");
            }).finally(() => {
                if (isMounted) setLoading(false);
            });
        }

        return () => {
            isMounted = false;
        };
    }, [serviceId]);

    // Unit detection
    const isDaily = service?.durationUnit?.toUpperCase() === "DAY" ||
        (service?.name && (
            service.name.toLowerCase().includes("location") ||
            service.name.toLowerCase().includes("voiture") ||
            service.name.toLowerCase().includes("suv") ||
            service.name.toLowerCase().includes("auto")
        ));

    const isHourly = !isDaily && (service?.durationUnit?.toUpperCase() === "HOUR" || !service?.durationUnit);

    // Calculate End Date / Return Date
    const calculateEndDate = () => {
        if (!bookingDate) return "";
        const startDateObj = new Date(bookingDate);
        if (isNaN(startDateObj.getTime())) return "";

        if (isDaily) {
            const endDateObj = new Date(startDateObj);
            endDateObj.setDate(startDateObj.getDate() + Math.max(1, parseInt(bookingDuration, 10) || 1));
            return endDateObj.toISOString().split("T")[0];
        }
        return bookingDate;
    };

    // Calculate End Time
    const calculateEndTime = () => {
        if (!pickupTime) return "10:00";
        if (isDaily) return pickupTime; // Same time on return day
        const [hours, mins] = pickupTime.split(":").map(Number);
        const durHours = Math.max(1, parseInt(bookingDuration, 10) || 1);
        const endHour = (hours + durHours) % 24;
        return `${String(endHour).padStart(2, "0")}:${String(mins || 0).padStart(2, "0")}`;
    };

    // Calculate Total Price
    const calculateTotalPrice = () => {
        if (!service) return 0;
        const unitPrice = parseFloat(service.price) || 0;
        const count = Math.max(1, parseInt(bookingDuration, 10) || 1);
        return unitPrice * count;
    };

    // Submit Custom Reservation
    const handleCustomBookingSubmit = async (e) => {
        e.preventDefault();

        if (!isAuthenticated) {
            navigate("/login");
            return;
        }

        if (!bookingDate) {
            setErrorMessage("Veuillez sélectionner une date de réservation.");
            return;
        }

        if (!pickupTime) {
            setErrorMessage("Veuillez sélectionner une heure de prise en charge.");
            return;
        }

        setSubmitting(true);
        setSuccessMessage("");
        setErrorMessage("");

        try {
            const durationVal = Math.max(1, parseInt(bookingDuration, 10) || 1);
            const unitVal = isDaily ? "DAY" : (isHourly ? "HOUR" : "MINUTE");
            const totalPriceVal = calculateTotalPrice();

            const response = await api.post("/reservations", {
                serviceId: Number(serviceId),
                clientId: user?.id,
                date: bookingDate,
                startTime: `${pickupTime}:00`,
                duration: durationVal,
                durationUnit: unitVal,
                totalPrice: totalPriceVal,
                notes: bookingNotes
            });

            setSuccessMessage(
                response.data?.message || "Demande de réservation soumise avec succès ! L'agence confirmera votre demande sous peu."
            );
        } catch (err) {
            console.error("Reservation submit error:", err);
            setErrorMessage(
                err.response?.data?.message ||
                "Impossible d'enregistrer la réservation. Veuillez réessayer."
            );
        } finally {
            setSubmitting(false);
        }
    };

    // Reserve from direct fixed slot
    const handleReserveSlot = async (slot) => {
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }

        setBookingSlotId(slot.id);
        setSuccessMessage("");
        setErrorMessage("");

        try {
            const response = await api.post("/reservations", {
                serviceId: Number(serviceId),
                calendarSlotId: slot.id,
                clientId: user?.id
            });

            setSuccessMessage(
                response.data?.message || "Demande de réservation envoyée ! En attente de confirmation par l'agence."
            );

            setSlots((prev) => prev.filter((s) => s.id !== slot.id));
        } catch (err) {
            console.error("Reservation slot error:", err);
            setErrorMessage(
                err.response?.data?.message ||
                "Impossible de réserver ce créneau horaire. Veuillez réessayer."
            );
        } finally {
            setBookingSlotId(null);
        }
    };

    const formatDateFrench = (dateStr) => {
        if (!dateStr) return "-";
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString("fr-FR", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    };

    const returnDateStr = calculateEndDate();
    const returnTimeStr = calculateEndTime();
    const totalPrice = calculateTotalPrice();

    return (
        <div className="page-container" style={{ maxWidth: "1000px", margin: "0 auto" }}>
            {/* Header */}
            <div className="page-header" style={{ textAlign: "center", marginBottom: "28px" }}>
                <span className="section-label">RÉSERVATION SUR MESURE</span>
                <h1 style={{ fontSize: "28px", marginTop: "4px", color: "var(--text-color, #1e293b)" }}>
                    {service ? `Réserver : ${service.name}` : "Planifier votre réservation"}
                </h1>
                {service && (
                    <div style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "12px",
                        background: "rgba(79, 70, 229, 0.08)",
                        padding: "8px 16px",
                        borderRadius: "30px",
                        marginTop: "10px",
                        fontSize: "14px",
                        color: "#4338ca",
                        fontWeight: "500",
                        flexWrap: "wrap",
                        justifyContent: "center"
                    }}>
                        <span>💰 <strong>{service.price} DT</strong> {isDaily ? "/ jour" : isHourly ? "/ heure" : ""}</span>
                        <span>•</span>
                        <span>⏱️ Durée standard : {formatDuration(service.duration, isDaily ? "DAY" : service.durationUnit)}</span>
                        <span>•</span>
                        <span>🏢 {service.agency?.name || "Agence"}{service.agency?.zoneName ? ` (📍 ${service.agency.zoneName})` : ""}</span>
                    </div>
                )}
            </div>

            {/* Login banner if not logged in */}
            {!isAuthenticated && (
                <div className="alert-message" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "20px" }}>
                    <span>ℹ️ Vous n'êtes pas encore connecté. Vous pouvez configurer votre réservation puis vous connecter pour valider.</span>
                    <Link to="/login" className="primary-button small">
                        Se connecter
                    </Link>
                </div>
            )}

            {/* Success Message Banner */}
            {successMessage && (
                <div className="success-banner" style={{ marginBottom: "24px" }}>
                    <div>
                        <strong>✅ {successMessage}</strong>
                        <p style={{ marginTop: "4px", fontSize: "14px" }}>
                            L'agence a été notifiée et vous répondra très rapidement pour confirmer votre réservation.
                        </p>
                    </div>
                    <Link to="/reservations" className="primary-button small" style={{ whiteSpace: "nowrap" }}>
                        Voir mes réservations →
                    </Link>
                </div>
            )}

            {errorMessage && <div className="error-message" style={{ marginBottom: "20px" }}>{errorMessage}</div>}

            {loading ? (
                <div className="page-loading">Chargement des paramètres de réservation...</div>
            ) : (
                <div>
                    {/* View Switcher (Custom Form vs Preset Slots) */}
                    {slots.length > 0 && (
                        <div style={{ display: "flex", justifyContent: "center", gap: "10px", marginBottom: "24px" }}>
                            <button
                                type="button"
                                className={`filter-pill ${activeView === "custom" ? "active" : ""}`}
                                onClick={() => setActiveView("custom")}
                                style={{ padding: "8px 18px", fontSize: "14px" }}
                            >
                                🎯 Réservation personnalisée (Date & Durée)
                            </button>
                            <button
                                type="button"
                                className={`filter-pill ${activeView === "slots" ? "active" : ""}`}
                                onClick={() => setActiveView("slots")}
                                style={{ padding: "8px 18px", fontSize: "14px" }}
                            >
                                📅 Créneaux proposés ({slots.length})
                            </button>
                        </div>
                    )}

                    {activeView === "custom" ? (
                        <div style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                            gap: "24px",
                            alignItems: "start"
                        }}>
                            {/* FORM COLUMN */}
                            <div style={{
                                background: "white",
                                borderRadius: "16px",
                                border: "1px solid var(--border-color, #e2e8f0)",
                                padding: "24px",
                                boxShadow: "0 4px 12px rgba(0,0,0,0.03)"
                            }}>
                                <h2 style={{ fontSize: "18px", marginBottom: "18px", display: "flex", alignItems: "center", gap: "8px", color: "#1e293b" }}>
                                    <span>⚙️</span> Configurer votre réservation
                                </h2>

                                <form onSubmit={handleCustomBookingSubmit}>
                                    {/* 1. Date de début */}
                                    <div className="form-group" style={{ marginBottom: "20px" }}>
                                        <label style={{ fontWeight: "600", fontSize: "14px", display: "flex", alignItems: "center", gap: "6px" }}>
                                            <span>📅</span> {isDaily ? "Date de prise en charge (Début) *" : "Date du rendez-vous *"}
                                        </label>
                                        <input
                                            type="date"
                                            value={bookingDate}
                                            min={todayStr}
                                            onChange={(e) => setBookingDate(e.target.value)}
                                            required
                                            style={{ fontSize: "15px", padding: "10px 14px", borderRadius: "8px" }}
                                        />
                                    </div>

                                    {/* 2. Durée (Nombre de jours ou d'heures) */}
                                    <div className="form-group" style={{ marginBottom: "20px" }}>
                                        <label style={{ fontWeight: "600", fontSize: "14px", display: "flex", alignItems: "center", gap: "6px" }}>
                                            <span>⏱️</span> {isDaily ? "Combien de jours ? (Durée de location) *" : "Durée souhaitée (heures) *"}
                                        </label>

                                        {isDaily ? (
                                            <div>
                                                {/* Quick Chips */}
                                                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
                                                    {[1, 2, 3, 5, 7, 10, 14, 21, 30].map((days) => (
                                                        <button
                                                            key={days}
                                                            type="button"
                                                            onClick={() => setBookingDuration(days)}
                                                            style={{
                                                                padding: "6px 12px",
                                                                borderRadius: "20px",
                                                                border: bookingDuration === days ? "1px solid #4f46e5" : "1px solid #cbd5e1",
                                                                background: bookingDuration === days ? "linear-gradient(135deg, #4f46e5, #6366f1)" : "#f8fafc",
                                                                color: bookingDuration === days ? "white" : "#334155",
                                                                fontSize: "13px",
                                                                fontWeight: bookingDuration === days ? "600" : "500",
                                                                cursor: "pointer",
                                                                transition: "all 0.15s ease"
                                                            }}
                                                        >
                                                            {days} jour{days > 1 ? "s" : ""}
                                                        </button>
                                                    ))}
                                                </div>

                                                {/* Number stepper input */}
                                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setBookingDuration((prev) => Math.max(1, (parseInt(prev, 10) || 1) - 1))}
                                                        style={{
                                                            width: "40px",
                                                            height: "40px",
                                                            borderRadius: "8px",
                                                            border: "1px solid #cbd5e1",
                                                            background: "#f1f5f9",
                                                            fontSize: "18px",
                                                            cursor: "pointer",
                                                            fontWeight: "bold"
                                                        }}
                                                    >
                                                        -
                                                    </button>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max="365"
                                                        value={bookingDuration}
                                                        onChange={(e) => setBookingDuration(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                                        style={{
                                                            textAlign: "center",
                                                            fontWeight: "700",
                                                            fontSize: "16px",
                                                            padding: "8px",
                                                            maxWidth: "100px"
                                                        }}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setBookingDuration((prev) => (parseInt(prev, 10) || 1) + 1)}
                                                        style={{
                                                            width: "40px",
                                                            height: "40px",
                                                            borderRadius: "8px",
                                                            border: "1px solid #cbd5e1",
                                                            background: "#f1f5f9",
                                                            fontSize: "18px",
                                                            cursor: "pointer",
                                                            fontWeight: "bold"
                                                        }}
                                                    >
                                                        +
                                                    </button>
                                                    <span style={{ fontSize: "14px", color: "#64748b", fontWeight: "500" }}>
                                                        jour{bookingDuration > 1 ? "s" : ""} de location
                                                    </span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="24"
                                                    value={bookingDuration}
                                                    onChange={(e) => setBookingDuration(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                                    style={{ maxWidth: "120px", fontSize: "15px", padding: "10px" }}
                                                />
                                                <span style={{ fontSize: "14px", color: "#64748b" }}>
                                                    heure{bookingDuration > 1 ? "s" : ""}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* 3. Heure de prise en charge / Début */}
                                    <div className="form-group" style={{ marginBottom: "20px" }}>
                                        <label style={{ fontWeight: "600", fontSize: "14px", display: "flex", alignItems: "center", gap: "6px" }}>
                                            <span>⏰</span> {isDaily ? "Heure de prise en charge du véhicule *" : "Heure de début *"}
                                        </label>

                                        {/* Quick Time Chips */}
                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
                                            {COMMON_TIMES.map((timeStr) => (
                                                <button
                                                    key={timeStr}
                                                    type="button"
                                                    onClick={() => setPickupTime(timeStr)}
                                                    style={{
                                                        padding: "4px 10px",
                                                        borderRadius: "6px",
                                                        border: pickupTime === timeStr ? "1px solid #4f46e5" : "1px solid #e2e8f0",
                                                        background: pickupTime === timeStr ? "#4f46e5" : "white",
                                                        color: pickupTime === timeStr ? "white" : "#475569",
                                                        fontSize: "12px",
                                                        fontWeight: pickupTime === timeStr ? "600" : "400",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    {timeStr}
                                                </button>
                                            ))}
                                        </div>

                                        <input
                                            type="time"
                                            value={pickupTime}
                                            onChange={(e) => setPickupTime(e.target.value)}
                                            required
                                            style={{ fontSize: "15px", padding: "10px 14px", borderRadius: "8px" }}
                                        />
                                    </div>

                                    {/* 4. Notes éventuelles */}
                                    <div className="form-group" style={{ marginBottom: "24px" }}>
                                        <label style={{ fontSize: "13px", color: "#64748b" }}>
                                            Remarques / Demandes particulières (Optionnel)
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Ex: Siège bébé souhaité, besoin de confirmation rapide..."
                                            value={bookingNotes}
                                            onChange={(e) => setBookingNotes(e.target.value)}
                                            style={{ fontSize: "13px" }}
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        className="primary-button full-width"
                                        disabled={submitting}
                                        style={{
                                            padding: "14px",
                                            fontSize: "16px",
                                            fontWeight: "700",
                                            background: "linear-gradient(135deg, #4f46e5, #6366f1)",
                                            boxShadow: "0 4px 14px rgba(79, 70, 229, 0.3)"
                                        }}
                                    >
                                        {submitting ? "Envoi en cours..." : `Confirmer et Réserver (${totalPrice} DT) →`}
                                    </button>
                                </form>
                            </div>

                            {/* LIVE SUMMARY COLUMN */}
                            <div style={{
                                background: "linear-gradient(145deg, #f8fafc, #ffffff)",
                                borderRadius: "16px",
                                border: "1px solid #e2e8f0",
                                padding: "24px",
                                boxShadow: "0 4px 16px rgba(0,0,0,0.04)",
                                position: "sticky",
                                top: "20px"
                            }}>
                                <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#1e293b", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                                    <span>📋</span> Récapitulatif de votre réservation
                                </h3>

                                <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: "14px" }}>
                                    <div style={{ paddingBottom: "12px", borderBottom: "1px solid #f1f5f9" }}>
                                        <span style={{ fontSize: "12px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>Service</span>
                                        <div style={{ fontWeight: "700", color: "#0f172a", fontSize: "16px", marginTop: "2px" }}>
                                            {service?.name || "Service sélectionné"}
                                        </div>
                                        <div style={{ fontSize: "13px", color: "#475569", marginTop: "2px" }}>
                                            🏢 {service?.agency?.name || "Prestataire"}{service?.agency?.zoneName ? ` • 📍 ${service.agency.zoneName}` : ""}
                                        </div>
                                    </div>

                                    {/* Prise en charge */}
                                    <div style={{ background: "rgba(79, 70, 229, 0.05)", padding: "12px", borderRadius: "10px", border: "1px solid rgba(79,70,229,0.15)" }}>
                                        <div style={{ fontSize: "12px", color: "#4338ca", fontWeight: "700", textTransform: "uppercase" }}>
                                            🟢 {isDaily ? "Prise en charge (Départ)" : "Début du rendez-vous"}
                                        </div>
                                        <div style={{ fontSize: "15px", fontWeight: "700", color: "#1e293b", marginTop: "4px" }}>
                                            📅 {formatDateFrench(bookingDate)}
                                        </div>
                                        <div style={{ fontSize: "14px", color: "#4338ca", fontWeight: "600", marginTop: "2px" }}>
                                            ⏰ Heure : {pickupTime}
                                        </div>
                                    </div>

                                    {/* Restitution */}
                                    <div style={{ background: "rgba(245, 158, 11, 0.06)", padding: "12px", borderRadius: "10px", border: "1px solid rgba(245,158,11,0.2)" }}>
                                        <div style={{ fontSize: "12px", color: "#b45309", fontWeight: "700", textTransform: "uppercase" }}>
                                            🏁 {isDaily ? "Restitution prévue (Fin)" : "Fin estimée"}
                                        </div>
                                        <div style={{ fontSize: "15px", fontWeight: "700", color: "#1e293b", marginTop: "4px" }}>
                                            📅 {formatDateFrench(returnDateStr)}
                                        </div>
                                        <div style={{ fontSize: "14px", color: "#b45309", fontWeight: "600", marginTop: "2px" }}>
                                            ⏰ Heure : {returnTimeStr}
                                        </div>
                                    </div>

                                    {/* Durée totale */}
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #f1f5f9" }}>
                                        <span style={{ color: "#64748b" }}>⏱️ Durée totale :</span>
                                        <strong style={{ color: "#1e293b", fontSize: "15px" }}>
                                            {bookingDuration} {isDaily ? `jour${bookingDuration > 1 ? "s" : ""}` : `heure${bookingDuration > 1 ? "s" : ""}`}
                                        </strong>
                                    </div>

                                    {/* Tarif unitaire */}
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", color: "#64748b", fontSize: "13px" }}>
                                        <span>Tarif de base :</span>
                                        <span>{service?.price} DT {isDaily ? "/ jour" : "/ heure"}</span>
                                    </div>

                                    {/* TOTAL PRICE BOX */}
                                    <div style={{
                                        background: "linear-gradient(135deg, #10b981, #059669)",
                                        color: "white",
                                        padding: "16px",
                                        borderRadius: "12px",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        marginTop: "8px",
                                        boxShadow: "0 4px 12px rgba(16, 185, 129, 0.25)"
                                    }}>
                                        <div>
                                            <div style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", opacity: 0.9 }}>
                                                Total à payer
                                            </div>
                                            <div style={{ fontSize: "11px", opacity: 0.85 }}>
                                                ({service?.price} DT × {bookingDuration} {isDaily ? "j" : "h"})
                                            </div>
                                        </div>
                                        <div style={{ fontSize: "26px", fontWeight: "800" }}>
                                            {totalPrice} DT
                                        </div>
                                    </div>

                                    <div style={{ fontSize: "12px", color: "#94a3b8", textAlign: "center", marginTop: "4px" }}>
                                        ℹ️ Aucun paiement immédiat requis. Vous payez directement auprès de l'agence.
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* PRESET SLOTS VIEW */
                        <div>
                            <div className="calendar-dates-container">
                                {Object.entries(
                                    slots.reduce((acc, slot) => {
                                        const key = slot.date || "Prochainement";
                                        if (!acc[key]) acc[key] = [];
                                        acc[key].push(slot);
                                        return acc;
                                    }, {})
                                ).map(([dateStr, dateSlots]) => (
                                    <div key={dateStr} className="date-group-card">
                                        <h3 className="date-group-title">
                                            📅 {formatDateFrench(dateStr)}
                                        </h3>

                                        <div className="slots-grid">
                                            {dateSlots.map((slot) => (
                                                <div key={slot.id} className="slot-item-card">
                                                    <div className="slot-time-info">
                                                        <span className="slot-clock">⏰</span>
                                                        <div>
                                                            <strong>
                                                                {slot.startTime?.substring(0, 5) || "09:00"}
                                                                {slot.endTime ? ` - ${slot.endTime.substring(0, 5)}` : ""}
                                                            </strong>
                                                            <span className="slot-status">Disponible</span>
                                                        </div>
                                                    </div>

                                                    <button
                                                        className="btn-reserve"
                                                        disabled={bookingSlotId === slot.id}
                                                        onClick={() => handleReserveSlot(slot)}
                                                    >
                                                        {bookingSlotId === slot.id ? "Envoi..." : "Réserver ce créneau"}
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default Calendar;