# Suivi du Projet : Marketplace SaaS de Réservation (SmartBooking)

## 📌 Informations Générales
- **Stack** : ASP.NET Core (.NET 10) + React (Vite) + PostgreSQL (EF Core)
- **Architecture** : Clean Architecture (Domain / Application / Infrastructure / API)
- **Logging** : Serilog (Console + Fichier rotatif)
- **Jobs** : Hosted Services / Hangfire

---

## 📋 Tableau de Bord des Lots Fonctionnels

| Lot | Description | Statut | Date de Validation |
| :--- | :--- | :--- | :--- |
| **0. Initialisation** | Clean Architecture backend (.sln, 4 couches), Serilog, config PostgreSQL & arborescence React par feature | 🟡 **En cours** | - |
| **1. Modélisation BD** | Schéma entités, relations, contraintes, gestion concurrence (optimiste), migrations EF Core | 🟡 **En cours** | - |
| **2. Auth & Comptes** | JWT, rôles (Client / Agence / Admin), OAuth Google, validation statut Agence "En attente" | ⚪ À venir | - |
| **3. Catalogue Agence** | CRUD services, validation prix > 0 et durée > 0, association catégories | ⚪ À venir | - |
| **4. Recherche & Détail** | Recherche multicritères, filtres par catégorie, géolocalisation/ville, fiches services | ⚪ À venir | - |
| **5. Calendrier & Concurrence**| Disponibilités temps réel, verrouillage optimiste/pessimiste contre le double-booking | ⚪ À venir | - |
| **6. Tunnel Réservation & Notifs** | Sélection créneau → validation, politiques d'annulation (délai X), notifications email/in-app | ⚪ À venir | - |
| **7. Avis & Notations** | Notation autorisée uniquement après RDV "Terminé", moyenne pondérée agence | ⚪ À venir | - |
| **8. Back-office Admin** | Validation agences en attente, gestion des taxonomies, dashboard global, CMS | ⚪ À venir | - |
| **9. Recommandation IA** | Modèle hybride (contenu + collaboratif), scoring asynchrone (Hosted Service), RGPD | ⚪ À venir | - |

---

## 📝 Journal des Décisions d'Architecture (ADR)
- **ADR-01** : Clean Architecture stricte pour garantir l'indépendance de la logique métier vis-à-vis du framework web et de la base de données.
- **ADR-02** : Gestion de la concurrence sur les créneaux par `RowVersion` / `xmin` (PostgreSQL) et vérification transactionnelle pour garantir "Premier POST gagnant".
- **ADR-03** : Découpage Frontend par fonctionnalité (`features/`) avec modules autonomes (`auth`, `agency`, `client`, `admin`, `recommendation`).
