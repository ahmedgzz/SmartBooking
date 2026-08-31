import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/useAuth";

function Admin() {
    const { user } = useAuth();

    const [adminSection, setAdminSection] = useState("agencies"); // "agencies" | "reports" | "users" | "categories"

    // Agency validation state
    const [agencyFilterStatus, setAgencyFilterStatus] = useState("ALL"); // "ALL" | "Pending" | "Approved" | "Rejected"
    const [agencySearchQuery, setAgencySearchQuery] = useState("");
    const [agencyActionLoadingId, setAgencyActionLoadingId] = useState(null);

    // Users state
    const [users, setUsers] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [filterRole, setFilterRole] = useState("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [actionLoadingId, setActionLoadingId] = useState(null);

    // Categories state
    const [categories, setCategories] = useState([]);
    const [loadingCategories, setLoadingCategories] = useState(false);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [categoryForm, setCategoryForm] = useState({ name: "", description: "" });
    const [savingCategory, setSavingCategory] = useState(false);
    const [categorySearch, setCategorySearch] = useState("");
    const [categoryModalError, setCategoryModalError] = useState("");

    // Reports / Moderation state
    const [reports, setReports] = useState([]);
    const [loadingReports, setLoadingReports] = useState(true);
    const [reportActionLoadingId, setReportActionLoadingId] = useState(null);

    // Feedback
    const [message, setMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    const fetchCategories = () => {
        api.get("/categories")
            .then((res) => {
                setCategories(res.data || []);
            })
            .catch(() => {
                setErrorMessage("Impossible de charger les catégories.");
            })
            .finally(() => {
                setLoadingCategories(false);
            });
    };

    useEffect(() => {
        let isMounted = true;

        if (user?.role === "ADMIN") {
            api.get("/admin/reports")
                .then((res) => {
                    if (isMounted) setReports(res.data || []);
                })
                .catch(() => {
                    if (isMounted) setErrorMessage("Impossible de charger les signalements.");
                })
                .finally(() => {
                    if (isMounted) setLoadingReports(false);
                });

            api.get("/admin/users")
                .then((res) => {
                    if (isMounted) setUsers(res.data || []);
                })
                .catch(() => {
                    if (isMounted) setErrorMessage("Impossible de charger la liste des utilisateurs.");
                })
                .finally(() => {
                    if (isMounted) setLoadingUsers(false);
                });

            api.get("/categories")
                .then((res) => {
                    if (isMounted) setCategories(res.data || []);
                })
                .catch(() => {
                    if (isMounted) setErrorMessage("Impossible de charger les catégories.");
                })
                .finally(() => {
                    if (isMounted) setLoadingCategories(false);
                });
        }

        return () => {
            isMounted = false;
        };
    }, [user?.role]);

    // Handle block / unblock
    const handleToggleBlock = async (targetUser) => {
        const isCurrentlyBlocked = targetUser.isBlocked ?? targetUser.blocked ?? false;
        const endpoint = isCurrentlyBlocked
            ? `/admin/users/${targetUser.id}/unblock`
            : `/admin/users/${targetUser.id}/block`;

        setActionLoadingId(targetUser.id);
        setMessage("");
        setErrorMessage("");

        try {
            await api.put(endpoint);

            setUsers((prevUsers) =>
                prevUsers.map((u) =>
                    u.id === targetUser.id
                        ? { ...u, isBlocked: !isCurrentlyBlocked, blocked: !isCurrentlyBlocked }
                        : u
                )
            );

            setReports((prev) =>
                prev.map((r) =>
                    r.clientId === targetUser.id
                        ? { ...r, isClientBlocked: !isCurrentlyBlocked }
                        : r
                )
            );

            setMessage(
                `Utilisateur ${targetUser.firstName || targetUser.name || ""} ${
                    isCurrentlyBlocked ? "débloqué" : "bloqué"
                } avec succès.`
            );
        } catch (err) {
            console.error("Toggle block error:", err);
            setErrorMessage("Erreur lors de la mise à jour de l'état de l'utilisateur.");
        } finally {
            setActionLoadingId(null);
        }
    };

    // Agency Approval Actions
    const handleApproveAgency = async (agencyId, agencyName) => {
        setAgencyActionLoadingId(agencyId);
        setMessage("");
        setErrorMessage("");
        try {
            const res = await api.put(`/admin/agencies/${agencyId}/approve`);
            setUsers((prev) =>
                prev.map((u) => (u.id === agencyId ? { ...u, approvalStatus: "Approved" } : u))
            );
            setMessage(`✅ ${res.data?.message || `L'agence "${agencyName}" a été validée avec succès.`}`);
        } catch (err) {
            console.error("Approve agency error:", err);
            setErrorMessage(err.response?.data?.message || "Erreur lors de l'approbation de l'agence.");
        } finally {
            setAgencyActionLoadingId(null);
        }
    };

    const handleRejectAgency = async (agencyId, agencyName) => {
        setAgencyActionLoadingId(agencyId);
        setMessage("");
        setErrorMessage("");
        try {
            const res = await api.put(`/admin/agencies/${agencyId}/reject`);
            setUsers((prev) =>
                prev.map((u) => (u.id === agencyId ? { ...u, approvalStatus: "Rejected" } : u))
            );
            setMessage(`❌ ${res.data?.message || `La demande de l'agence "${agencyName}" a été refusée.`}`);
        } catch (err) {
            console.error("Reject agency error:", err);
            setErrorMessage(err.response?.data?.message || "Erreur lors du refus de l'agence.");
        } finally {
            setAgencyActionLoadingId(null);
        }
    };

    // Moderation Report actions
    const handleApproveReport = async (reportId) => {
        setReportActionLoadingId(reportId);
        setMessage("");
        setErrorMessage("");
        try {
            await api.put(`/admin/reports/${reportId}/approve`);
            setReports((prev) =>
                prev.map((r) => (r.id === reportId ? { ...r, status: "Approved" } : r))
            );
            setMessage("✅ Avis approuvé et publié publiquement.");
        } catch (err) {
            console.error("Approve report error:", err);
            setErrorMessage(err.response?.data?.message || "Erreur lors de l'approbation du signalement.");
        } finally {
            setReportActionLoadingId(null);
        }
    };

    const handleRejectReport = async (reportId) => {
        setReportActionLoadingId(reportId);
        setMessage("");
        setErrorMessage("");
        try {
            await api.put(`/admin/reports/${reportId}/reject`);
            setReports((prev) =>
                prev.map((r) => (r.id === reportId ? { ...r, status: "Rejected" } : r))
            );
            setMessage("❌ Avis rejeté et masqué définitivement.");
        } catch (err) {
            console.error("Reject report error:", err);
            setErrorMessage(err.response?.data?.message || "Erreur lors du rejet du signalement.");
        } finally {
            setReportActionLoadingId(null);
        }
    };

    // Category CRUD
    const handleOpenAddCategory = () => {
        setEditingCategory(null);
        setCategoryForm({ name: "", description: "" });
        setCategoryModalError("");
        setShowCategoryModal(true);
        setErrorMessage("");
    };

    const handleOpenEditCategory = (cat) => {
        setEditingCategory(cat);
        setCategoryForm({ name: cat.name || "", description: cat.description || "" });
        setCategoryModalError("");
        setShowCategoryModal(true);
        setErrorMessage("");
    };

    const handleSaveCategory = async (e) => {
        e.preventDefault();
        setMessage("");
        setErrorMessage("");
        setCategoryModalError("");

        if (!categoryForm.name.trim()) {
            setCategoryModalError("Le nom de la catégorie est obligatoire.");
            return;
        }

        setSavingCategory(true);
        try {
            if (editingCategory) {
                await api.put(`/categories/${editingCategory.id}`, {
                    name: categoryForm.name.trim(),
                    description: categoryForm.description.trim()
                });
                setMessage(`Catégorie "${categoryForm.name}" modifiée avec succès.`);
            } else {
                await api.post("/categories", {
                    name: categoryForm.name.trim(),
                    description: categoryForm.description.trim()
                });
                setMessage(`Catégorie "${categoryForm.name}" créée avec succès.`);
            }

            setShowCategoryModal(false);
            fetchCategories();
        } catch (err) {
            console.error("Save category error:", err);
            const backendMsg = err.response?.data?.message;
            const simCat = err.response?.data?.similarCategory;
            const score = err.response?.data?.score;
            if (simCat) {
                setCategoryModalError(`⚠️ Cette catégorie existe déjà ou est très similaire à « ${simCat} »${score ? ` (${score}% de similarité)` : ""}.`);
            } else {
                setCategoryModalError(backendMsg || "Erreur lors de l'enregistrement de la catégorie.");
            }
        } finally {
            setSavingCategory(false);
        }
    };

    const handleDeleteCategory = async (cat) => {
        if (!window.confirm(`Êtes-vous sûr de vouloir supprimer la catégorie "${cat.name}" ?`)) {
            return;
        }

        setMessage("");
        setErrorMessage("");

        try {
            await api.delete(`/categories/${cat.id}`);
            setMessage(`Catégorie "${cat.name}" supprimée avec succès.`);
            setCategories((prev) => prev.filter((c) => c.id !== cat.id));
        } catch (err) {
            console.error("Delete category error:", err);
            setErrorMessage(err.response?.data?.message || "Erreur lors de la suppression de la catégorie.");
        }
    };

    if (user?.role !== "ADMIN") {
        return (
            <div className="page-container">
                <div className="auth-card" style={{ margin: "auto", textAlign: "center" }}>
                    <h2>⛔ Accès réservé</h2>
                    <p>Vous devez posséder les privilèges Administrateur pour accéder à cette page.</p>
                </div>
            </div>
        );
    }

    // Filter Agencies
    const agenciesList = users.filter((u) => u.role?.toUpperCase() === "AGENCY");
    const pendingAgenciesCount = agenciesList.filter((a) => (a.approvalStatus || "Approved").toLowerCase() === "pending").length;

    const filteredAgencies = agenciesList.filter((a) => {
        const status = a.approvalStatus || "Approved";
        const matchesStatus =
            agencyFilterStatus === "ALL" || status.toLowerCase() === agencyFilterStatus.toLowerCase();

        const agencyName = (a.agencyName || "").toLowerCase();
        const managerName = `${a.firstName || ""} ${a.lastName || ""}`.toLowerCase();
        const email = (a.email || "").toLowerCase();
        const tax = (a.taxNumber || "").toLowerCase();
        const zone = (a.zoneName || "").toLowerCase();
        const q = agencySearchQuery.toLowerCase();

        const matchesSearch = !q || agencyName.includes(q) || managerName.includes(q) || email.includes(q) || tax.includes(q) || zone.includes(q);

        return matchesStatus && matchesSearch;
    });

    // Filter Users
    const filteredUsers = users.filter((u) => {
        const matchesRole =
            filterRole === "ALL" || u.role?.toUpperCase() === filterRole;

        const fullName = `${u.firstName || ""} ${u.lastName || ""}`.toLowerCase();
        const email = (u.email || "").toLowerCase();
        const q = searchQuery.toLowerCase();

        return matchesRole && (!q || fullName.includes(q) || email.includes(q));
    });

    // Filter Categories
    const filteredCategories = categories.filter((c) => {
        if (!categorySearch) return true;
        const q = categorySearch.toLowerCase();
        return c.name?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q);
    });

    const getRoleBadge = (role) => {
        switch (role?.toUpperCase()) {
            case "ADMIN":
                return <span className="role-badge admin">Admin</span>;
            case "AGENCY":
                return <span className="role-badge agency">Agence</span>;
            case "CLIENT":
                return <span className="role-badge client">Client</span>;
            default:
                return <span className="role-badge">{role}</span>;
        }
    };

    const pendingReportsCount = reports.filter((r) => r.status === "Pending").length;

    return (
        <div className="page-container">
            <div className="page-header">
                <span className="section-label">PANNEAU DE CONTRÔLE</span>
                <h1>Administration Système</h1>
                <p>Vérification des agences, modération des avis, gestion des utilisateurs et contrôle des catégories.</p>
            </div>

            {/* Global Alerts */}
            {message && <div className="alert-message" style={{ background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid #10b981" }}>{message}</div>}
            {errorMessage && <div className="error-message">{errorMessage}</div>}

            {/* Navigation Tabs */}
            <div className="agency-tabs-bar">
                <button
                    className={`agency-tab-btn ${adminSection === "agencies" ? "active" : ""}`}
                    onClick={() => { setAdminSection("agencies"); setMessage(""); setErrorMessage(""); }}
                >
                    🏢 Validation Agences {pendingAgenciesCount > 0 ? `(${pendingAgenciesCount} en attente)` : `(${agenciesList.length})`}
                </button>
                <button
                    className={`agency-tab-btn ${adminSection === "reports" ? "active" : ""}`}
                    onClick={() => { setAdminSection("reports"); setMessage(""); setErrorMessage(""); }}
                >
                    🚨 Modération & Signalements {pendingReportsCount > 0 ? `(${pendingReportsCount} en attente)` : `(${reports.length})`}
                </button>
                <button
                    className={`agency-tab-btn ${adminSection === "users" ? "active" : ""}`}
                    onClick={() => { setAdminSection("users"); setMessage(""); setErrorMessage(""); }}
                >
                    👥 Utilisateurs & Comptes ({users.length})
                </button>
                <button
                    className={`agency-tab-btn ${adminSection === "categories" ? "active" : ""}`}
                    onClick={() => { setAdminSection("categories"); setMessage(""); setErrorMessage(""); }}
                >
                    📂 Catégories & Détection Doublons ({categories.length})
                </button>
            </div>

            {/* SECTION 1: VALIDATION DES AGENCES */}
            {adminSection === "agencies" && (
                <div>
                    <div className="agency-section-top">
                        <div>
                            <h2>Vérification et certification des agences</h2>
                            <p className="text-muted">
                                Examinez le Matricule Fiscal, le registre de commerce et les informations des agences avant de valider ou refuser leur inscription.
                            </p>
                        </div>
                    </div>

                    {/* Stats Cards */}
                    <div className="stats-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "20px" }}>
                        <div className="stat-card" style={{ background: "white", padding: "16px 20px", borderRadius: "12px", border: "1px solid var(--border-color, #e2e8f0)", boxShadow: "0 2px 4px rgba(0,0,0,0.02)" }}>
                            <div style={{ color: "#eab308", fontWeight: "600", fontSize: "13px" }}>⏳ DEMANDES EN ATTENTE</div>
                            <div style={{ fontSize: "28px", fontWeight: "700", color: "#ca8a04", marginTop: "4px" }}>
                                {agenciesList.filter((a) => (a.approvalStatus || "Approved").toLowerCase() === "pending").length}
                            </div>
                        </div>
                        <div className="stat-card" style={{ background: "white", padding: "16px 20px", borderRadius: "12px", border: "1px solid var(--border-color, #e2e8f0)", boxShadow: "0 2px 4px rgba(0,0,0,0.02)" }}>
                            <div style={{ color: "#10b981", fontWeight: "600", fontSize: "13px" }}>🟢 AGENCES CERTIFIÉES</div>
                            <div style={{ fontSize: "28px", fontWeight: "700", color: "#059669", marginTop: "4px" }}>
                                {agenciesList.filter((a) => (a.approvalStatus || "Approved").toLowerCase() === "approved").length}
                            </div>
                        </div>
                        <div className="stat-card" style={{ background: "white", padding: "16px 20px", borderRadius: "12px", border: "1px solid var(--border-color, #e2e8f0)", boxShadow: "0 2px 4px rgba(0,0,0,0.02)" }}>
                            <div style={{ color: "#ef4444", fontWeight: "600", fontSize: "13px" }}>🔴 DEMANDES REFUSÉES</div>
                            <div style={{ fontSize: "28px", fontWeight: "700", color: "#dc2626", marginTop: "4px" }}>
                                {agenciesList.filter((a) => (a.approvalStatus || "Approved").toLowerCase() === "rejected").length}
                            </div>
                        </div>
                    </div>

                    {/* Filter & Search Bar */}
                    <div className="admin-controls-bar">
                        <div className="filter-pills">
                            {[
                                { id: "ALL", label: "Toutes les agences" },
                                { id: "Pending", label: "🟡 En attente" },
                                { id: "Approved", label: "🟢 Validées" },
                                { id: "Rejected", label: "🔴 Refusées" }
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    className={`filter-pill ${agencyFilterStatus === tab.id ? "active" : ""}`}
                                    onClick={() => setAgencyFilterStatus(tab.id)}
                                >
                                    {tab.label} (
                                    {tab.id === "ALL"
                                        ? agenciesList.length
                                        : agenciesList.filter((a) => (a.approvalStatus || "Approved").toLowerCase() === tab.id.toLowerCase()).length}
                                    )
                                </button>
                            ))}
                        </div>

                        <div className="filter-search-box" style={{ maxWidth: "340px" }}>
                            <span>🔍</span>
                            <input
                                type="text"
                                placeholder="Rechercher par nom, matricule, ville..."
                                value={agencySearchQuery}
                                onChange={(e) => setAgencySearchQuery(e.target.value)}
                            />
                        </div>
                    </div>

                    {loadingUsers ? (
                        <div className="page-loading">Chargement des dossiers d'agences...</div>
                    ) : filteredAgencies.length === 0 ? (
                        <div className="empty-state">
                            <div>🏢</div>
                            <h2>Aucune agence trouvée</h2>
                            <p>Aucun dossier d'agence ne correspond aux critères sélectionnés.</p>
                        </div>
                    ) : (
                        <div className="admin-table-card">
                            <div className="table-responsive">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>Agence & Responsable</th>
                                            <th>Gouvernorat & Adresse</th>
                                            <th>Vérification Légale (RNE / Patente)</th>
                                            <th>Contact</th>
                                            <th>Statut Dossier</th>
                                            <th style={{ textAlign: "center", minWidth: "220px" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredAgencies.map((agency) => {
                                            const status = (agency.approvalStatus || "Approved").toLowerCase();
                                            const isPending = status === "pending";
                                            const isApproved = status === "approved";
                                            const isRejected = status === "rejected";
                                            const isBlocked = agency.isBlocked ?? agency.blocked ?? false;
                                            const isLoading = agencyActionLoadingId === agency.id;

                                            return (
                                                <tr
                                                    key={agency.id}
                                                    style={{
                                                        background: isPending
                                                            ? "rgba(234, 179, 8, 0.05)"
                                                            : isBlocked
                                                            ? "rgba(239, 68, 68, 0.04)"
                                                            : "transparent"
                                                    }}
                                                >
                                                    <td>
                                                        <strong style={{ fontSize: "15px", color: "var(--primary-color, #4338ca)" }}>
                                                            🏢 {agency.agencyName || `${agency.firstName} ${agency.lastName}`}
                                                        </strong>
                                                        <div style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "2px" }}>
                                                            👤 Resp: {agency.firstName} {agency.lastName}
                                                        </div>
                                                        <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                                                            Inscrit le {agency.createdAt ? new Date(agency.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "-"}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "4px" }}>
                                                            {agency.zones && agency.zones.length > 0 ? (
                                                                agency.zones.map((z) => (
                                                                    <span key={z.id} className="location-badge" style={{ fontSize: "11px", padding: "2px 8px" }}>
                                                                        📍 {z.name}
                                                                    </span>
                                                                ))
                                                            ) : agency.zoneName ? (
                                                                agency.zoneName.split(",").map((zName, idx) => (
                                                                    <span key={idx} className="location-badge" style={{ fontSize: "11px", padding: "2px 8px" }}>
                                                                        📍 {zName.trim()}
                                                                    </span>
                                                                ))
                                                            ) : (
                                                                <span className="location-badge" style={{ fontSize: "11px" }}>📍 Tunisie</span>
                                                            )}
                                                        </div>
                                                        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                                                            {agency.businessAddress || "Adresse non renseignée"}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ marginBottom: "4px" }}>
                                                            <span style={{ fontSize: "11px", fontWeight: "600", color: "#64748b", textTransform: "uppercase" }}>Matricule / RNE:</span>
                                                            <div style={{ fontFamily: "monospace", fontWeight: "700", background: "rgba(0,0,0,0.04)", padding: "2px 6px", borderRadius: "4px", display: "inline-block", marginLeft: "4px" }}>
                                                                {agency.taxNumber || "Non renseigné"}
                                                            </div>
                                                        </div>
                                                        {agency.commercialRegister && (
                                                            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                                                                📄 RC/Patente: <strong>{agency.commercialRegister}</strong>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: "13px" }}>✉️ {agency.email}</div>
                                                        <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                                                            📞 {agency.phone || "-"}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-start" }}>
                                                            <span
                                                                className={`status-badge ${status}`}
                                                                style={{
                                                                    padding: "4px 10px",
                                                                    fontSize: "12px",
                                                                    fontWeight: "600",
                                                                    borderRadius: "20px",
                                                                    background: isPending ? "rgba(234, 179, 8, 0.15)" : isApproved ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                                                                    color: isPending ? "#a16207" : isApproved ? "#047857" : "#b91c1c"
                                                                }}
                                                            >
                                                                {isPending && "🟡 En attente de validation"}
                                                                {isApproved && "🟢 Certifiée & Validée"}
                                                                {isRejected && "🔴 Refusée"}
                                                            </span>

                                                            {isBlocked && (
                                                                <span className="role-badge admin" style={{ fontSize: "11px" }}>
                                                                    ⛔ Compte Bloqué
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td style={{ textAlign: "center" }}>
                                                        <div style={{ display: "flex", gap: "6px", justifyContent: "center", flexWrap: "wrap", alignItems: "center" }}>
                                                            {isPending ? (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="primary-button small"
                                                                        style={{ background: "#10b981", borderColor: "#10b981", padding: "6px 12px", fontSize: "12px", fontWeight: "600" }}
                                                                        disabled={isLoading}
                                                                        onClick={() => handleApproveAgency(agency.id, agency.agencyName || agency.firstName)}
                                                                    >
                                                                        ✅ Accepter
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="btn-agency-delete"
                                                                        style={{ padding: "6px 12px", fontSize: "12px", fontWeight: "600" }}
                                                                        disabled={isLoading}
                                                                        onClick={() => handleRejectAgency(agency.id, agency.agencyName || agency.firstName)}
                                                                    >
                                                                        ❌ Refuser
                                                                    </button>
                                                                </>
                                                            ) : isApproved ? (
                                                                <span style={{ fontSize: "11px", color: "#059669", fontWeight: "600", padding: "4px 8px", background: "rgba(16,185,129,0.1)", borderRadius: "6px" }}>
                                                                    🔒 Validée (Définitive)
                                                                </span>
                                                            ) : isRejected ? (
                                                                <span style={{ fontSize: "11px", color: "#dc2626", fontWeight: "600", padding: "4px 8px", background: "rgba(239,68,68,0.1)", borderRadius: "6px" }}>
                                                                    🔒 Refusée (Définitive)
                                                                </span>
                                                            ) : null}

                                                            <button
                                                                type="button"
                                                                className={`btn-action-toggle ${isBlocked ? "btn-unblock" : "btn-block"}`}
                                                                style={{ padding: "4px 10px", fontSize: "12px" }}
                                                                disabled={isLoading}
                                                                onClick={() => handleToggleBlock(agency)}
                                                            >
                                                                {isBlocked ? "Débloquer" : "Bloquer"}
                                                            </button>
                                                        </div>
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

            {/* SECTION 2: MODÉRATION DES AVIS & SIGNALEMENTS */}
            {adminSection === "reports" && (
                <div>
                    <div className="agency-section-top">
                        <div>
                            <h2>Commentaires et avis signalés</h2>
                            <p className="text-muted">
                                Les commentaires contenant des propos offensants ou inappropriés sont automatiquement détectés et mis en quarantaine.
                            </p>
                        </div>
                    </div>

                    {loadingReports ? (
                        <div className="page-loading">Chargement des signalements...</div>
                    ) : reports.length === 0 ? (
                        <div className="empty-state">
                            <div>🛡️</div>
                            <h2>Aucun signalement actif</h2>
                            <p>Tous les avis publiés respectent la charte d'utilisation.</p>
                        </div>
                    ) : (
                        <div className="admin-table-card">
                            <div className="table-responsive">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>Client & Contact</th>
                                            <th>Service / Agence</th>
                                            <th>Commentaire rédigé</th>
                                            <th>Raison de détection</th>
                                            <th>Date</th>
                                            <th>Statut</th>
                                            <th style={{ textAlign: "center", minWidth: "220px" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {reports.map((r) => {
                                            const isPending = r.status === "Pending";
                                            const isApproved = r.status === "Approved";
                                            const isRejected = r.status === "Rejected";
                                            const isActionLoading = reportActionLoadingId === r.id;

                                            return (
                                                <tr key={r.id} style={{ background: isPending ? "rgba(239, 68, 68, 0.05)" : "transparent" }}>
                                                    <td>
                                                        <strong>{r.clientName}</strong>
                                                        <div><small style={{ color: "var(--text-muted)" }}>{r.clientEmail}</small></div>
                                                        {r.isClientBlocked && (
                                                            <span className="role-badge admin" style={{ fontSize: "11px", marginTop: "2px" }}>Client Bloqué</span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <strong>{r.serviceName}</strong>
                                                        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>🏢 {r.agencyName}</div>
                                                    </td>
                                                    <td style={{ maxWidth: "260px" }}>
                                                        <div style={{ fontStyle: "italic", background: "rgba(0,0,0,0.03)", padding: "6px 10px", borderRadius: "6px" }}>
                                                            "{r.comment}"
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span style={{ color: "#ef4444", fontWeight: "600", fontSize: "13px" }}>
                                                            ⚠️ {r.reason}
                                                        </span>
                                                    </td>
                                                    <td style={{ fontSize: "13px" }}>
                                                        {new Date(r.createdAt).toLocaleDateString("fr-FR", {
                                                            day: "numeric",
                                                            month: "short",
                                                            year: "numeric"
                                                        })}
                                                    </td>
                                                    <td>
                                                        <span className={`status-badge ${r.status?.toLowerCase()}`}>
                                                            {isPending && "🟡 En quarantaine"}
                                                            {isApproved && "🟢 Approuvé"}
                                                            {isRejected && "🔴 Rejeté"}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: "center" }}>
                                                        <div style={{ display: "flex", gap: "6px", justifyContent: "center", flexWrap: "wrap" }}>
                                                            {isPending && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="primary-button small"
                                                                        style={{ background: "#10b981", borderColor: "#10b981", padding: "4px 8px", fontSize: "12px" }}
                                                                        disabled={isActionLoading}
                                                                        onClick={() => handleApproveReport(r.id)}
                                                                    >
                                                                        ✅ Approuver
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="btn-agency-delete"
                                                                        style={{ padding: "4px 8px", fontSize: "12px" }}
                                                                        disabled={isActionLoading}
                                                                        onClick={() => handleRejectReport(r.id)}
                                                                    >
                                                                        ❌ Rejeter
                                                                    </button>
                                                                </>
                                                            )}
                                                            {!r.isClientBlocked ? (
                                                                <button
                                                                    type="button"
                                                                    className="btn-action-toggle btn-block"
                                                                    style={{ padding: "4px 8px", fontSize: "12px" }}
                                                                    onClick={() => handleToggleBlock({ id: r.clientId, name: r.clientName, isBlocked: false })}
                                                                >
                                                                    ⛔ Bloquer client
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    className="btn-action-toggle btn-unblock"
                                                                    style={{ padding: "4px 8px", fontSize: "12px" }}
                                                                    onClick={() => handleToggleBlock({ id: r.clientId, name: r.clientName, isBlocked: true })}
                                                                >
                                                                    Débloquer client
                                                                </button>
                                                            )}
                                                        </div>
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

            {/* SECTION 2: GESTION DES UTILISATEURS */}
            {adminSection === "users" && (
                <div>
                    <div className="admin-controls-bar">
                        <div className="filter-pills">
                            {["ALL", "CLIENT", "AGENCY", "ADMIN"].map((r) => (
                                <button
                                    key={r}
                                    className={`filter-pill ${filterRole === r ? "active" : ""}`}
                                    onClick={() => setFilterRole(r)}
                                >
                                    {r === "ALL" ? "Tous" : r === "CLIENT" ? "Clients" : r === "AGENCY" ? "Agences" : "Admins"}
                                    {" "}
                                    ({users.filter((u) => r === "ALL" || u.role?.toUpperCase() === r).length})
                                </button>
                            ))}
                        </div>

                        <div className="filter-search-box" style={{ maxWidth: "300px" }}>
                            <span>🔍</span>
                            <input
                                type="text"
                                placeholder="Filtrer par nom ou email..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>

                    {loadingUsers ? (
                        <div className="page-loading">Chargement des utilisateurs...</div>
                    ) : (
                        <div className="admin-table-card">
                            <div className="table-responsive">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>Nom complet</th>
                                            <th>Email</th>
                                            <th>Zone</th>
                                            <th>Rôle</th>
                                            <th>Statut</th>
                                            <th style={{ textAlign: "center" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredUsers.map((u) => {
                                            const isBlocked = u.isBlocked ?? u.blocked ?? false;
                                            const isActionLoading = actionLoadingId === u.id;

                                            return (
                                                <tr key={u.id} className={isBlocked ? "row-blocked" : ""}>
                                                    <td>
                                                        <strong>
                                                            {u.agencyName ? u.agencyName : `${u.firstName || ""} ${u.lastName || ""}`}
                                                        </strong>
                                                        {u.agencyName && (
                                                            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                                                                👤 {u.firstName} {u.lastName}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td>{u.email}</td>
                                                    <td>
                                                        {u.zones && u.zones.length > 0 ? (
                                                            <div style={{ display: "flex", flexWrap: "wrap", gap: "3px" }}>
                                                                {u.zones.map((z) => (
                                                                    <span key={z.id} className="location-badge" style={{ fontSize: "11px", padding: "1px 6px" }}>
                                                                        📍 {z.name}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        ) : u.zoneName ? (
                                                            <span>📍 {u.zoneName}</span>
                                                        ) : "-"}
                                                    </td>
                                                    <td>{getRoleBadge(u.role)}</td>
                                                    <td>
                                                        {isBlocked ? (
                                                            <span className="status-indicator blocked">⛔ Bloqué</span>
                                                        ) : u.role === "AGENCY" ? (
                                                            (u.approvalStatus || "Approved").toLowerCase() === "pending" ? (
                                                                <span className="status-badge pending" style={{ fontSize: "11px", padding: "2px 8px" }}>
                                                                    🟡 En attente
                                                                </span>
                                                            ) : (u.approvalStatus || "Approved").toLowerCase() === "rejected" ? (
                                                                <span className="status-badge rejected" style={{ fontSize: "11px", padding: "2px 8px" }}>
                                                                    🔴 Refusée
                                                                </span>
                                                            ) : (
                                                                <span className="status-indicator active">
                                                                    ✅ Validée & Active
                                                                </span>
                                                            )
                                                        ) : (
                                                            <span className="status-indicator active">✅ Actif</span>
                                                        )}
                                                    </td>
                                                    <td style={{ textAlign: "center" }}>
                                                        {u.id === user.id ? (
                                                            <span className="text-muted">(Vous-même)</span>
                                                        ) : (
                                                            <button
                                                                className={`btn-action-toggle ${isBlocked ? "btn-unblock" : "btn-block"}`}
                                                                disabled={isActionLoading}
                                                                onClick={() => handleToggleBlock(u)}
                                                            >
                                                                {isActionLoading
                                                                    ? "En cours..."
                                                                    : isBlocked
                                                                    ? "Débloquer"
                                                                    : "Bloquer"}
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {filteredUsers.length === 0 && (
                                <div className="empty-table-state">
                                    <p>Aucun utilisateur ne correspond aux critères de recherche.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* SECTION 3: GESTION DES CATÉGORIES */}
            {adminSection === "categories" && (
                <div>
                    <div className="agency-section-top">
                        <div>
                            <h2>Catégories de prestations</h2>
                            <p className="text-muted">
                                Configurez les catégories. Le système vérifie automatiquement les doublons et synonymes pour refuser les doublons.
                            </p>
                        </div>
                        <button className="primary-button" onClick={handleOpenAddCategory}>
                            ➕ Ajouter une catégorie
                        </button>
                    </div>

                    <div className="admin-controls-bar" style={{ marginTop: "15px" }}>
                        <div className="filter-search-box" style={{ maxWidth: "350px", margin: "0" }}>
                            <span>🔍</span>
                            <input
                                type="text"
                                placeholder="Rechercher une catégorie..."
                                value={categorySearch}
                                onChange={(e) => setCategorySearch(e.target.value)}
                            />
                        </div>
                    </div>

                    {loadingCategories ? (
                        <div className="page-loading">Chargement des catégories...</div>
                    ) : (
                        <div className="admin-table-card">
                            <div className="table-responsive">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>ID</th>
                                            <th>Nom de la catégorie</th>
                                            <th>Description</th>
                                            <th>Services rattachés</th>
                                            <th style={{ textAlign: "center" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredCategories.map((cat) => (
                                            <tr key={cat.id}>
                                                <td>
                                                    <span className="meta-item">#{cat.id}</span>
                                                </td>
                                                <td>
                                                    <strong>{cat.name}</strong>
                                                </td>
                                                <td style={{ color: "var(--text-muted)", maxWidth: "350px" }}>
                                                    {cat.description || "Aucune description"}
                                                </td>
                                                <td>
                                                    <span className="price-tag" style={{ fontSize: "13px" }}>
                                                        {cat.servicesCount ?? cat.services?.length ?? 0} service(s)
                                                    </span>
                                                </td>
                                                <td style={{ textAlign: "center" }}>
                                                    <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
                                                        <button
                                                            className="btn-agency-plan"
                                                            style={{ padding: "6px 12px" }}
                                                            onClick={() => handleOpenEditCategory(cat)}
                                                        >
                                                            ✏️ Modifier
                                                        </button>
                                                        <button
                                                            className="btn-agency-delete"
                                                            style={{ padding: "6px 12px" }}
                                                            onClick={() => handleDeleteCategory(cat)}
                                                        >
                                                            🗑️ Supprimer
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {filteredCategories.length === 0 && (
                                <div className="empty-table-state">
                                    <p>Aucune catégorie trouvée.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* MODAL: AJOUTER / MODIFIER UNE CATÉGORIE */}
            {showCategoryModal && (
                <div className="modal-overlay" onClick={() => setShowCategoryModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>
                                {editingCategory ? "✏️ Modifier la catégorie" : "➕ Ajouter une nouvelle catégorie"}
                            </h2>
                            <button className="modal-close-btn" onClick={() => setShowCategoryModal(false)}>
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveCategory}>
                            <div className="form-group">
                                <label>Nom de la catégorie *</label>
                                <input
                                    type="text"
                                    placeholder="Ex: Location de voiture, Coiffure, Médecin..."
                                    value={categoryForm.name}
                                    style={categoryModalError ? { borderColor: "#ef4444", background: "rgba(239, 68, 68, 0.02)" } : {}}
                                    onChange={(e) => {
                                        setCategoryForm((prev) => ({ ...prev, name: e.target.value }));
                                        if (categoryModalError) setCategoryModalError("");
                                    }}
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="form-group">
                                <label>Description</label>
                                <textarea
                                    className="form-select"
                                    rows="3"
                                    placeholder="Courte description des prestations..."
                                    value={categoryForm.description}
                                    onChange={(e) =>
                                        setCategoryForm((prev) => ({ ...prev, description: e.target.value }))
                                    }
                                />
                            </div>

                            {categoryModalError && (
                                <div
                                    className="error-message"
                                    style={{
                                        background: "rgba(239, 68, 68, 0.08)",
                                        color: "#b91c1c",
                                        border: "1px solid rgba(239, 68, 68, 0.3)",
                                        padding: "10px 14px",
                                        borderRadius: "8px",
                                        marginBottom: "18px",
                                        fontSize: "13px",
                                        fontWeight: "500",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        lineHeight: "1.4"
                                    }}
                                >
                                    <span style={{ fontSize: "16px" }}>⚠️</span>
                                    <div>{categoryModalError}</div>
                                </div>
                            )}

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="secondary-btn"
                                    onClick={() => setShowCategoryModal(false)}
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    className="primary-button"
                                    disabled={savingCategory}
                                >
                                    {savingCategory
                                        ? "Vérification doublons..."
                                        : editingCategory
                                        ? "Mettre à jour"
                                        : "Créer la catégorie →"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Admin;