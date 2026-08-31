import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Categories from "./pages/Categories.jsx";
import Services from "./pages/Services.jsx";
import Calendar from "./pages/Calendar.jsx";
import Reservations from "./pages/Reservations.jsx";
import Recommendation from "./pages/Recommendation.jsx";
import Admin from "./pages/Admin.jsx";
import AgencyDashboard from "./pages/AgencyDashboard.jsx";

function Footer() {
    return (
        <footer className="footer">
            <div className="container footer-content">
                <div>
                    <div className="logo">
                        Smart<span>Booking</span>
                    </div>
                    <p>
                        La plateforme de réservation intelligente nouvelle génération.
                    </p>
                </div>
                <div className="footer-links">
                    <Link to="/categories">Catégories</Link>
                    <Link to="/services">Services</Link>
                    <Link to="/recommendation">Recommandation IA</Link>
                </div>
                <div>
                    <strong>SmartBooking</strong>
                    <p>© 2026 Tous droits réservés.</p>
                </div>
            </div>
        </footer>
    );
}

function App() {
    return (
        <BrowserRouter>
            <div className="app-layout">
                <Navbar />
                <main className="main-content">
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/categories" element={<Categories />} />
                        <Route path="/services" element={<Services />} />
                        <Route path="/services/:categoryId" element={<Services />} />
                        <Route path="/calendar/:serviceId" element={<Calendar />} />
                        <Route path="/recommendation" element={<Recommendation />} />
                        <Route path="/recommendation/:categoryId" element={<Recommendation />} />
                        <Route
                            path="/reservations"
                            element={
                                <ProtectedRoute role="CLIENT">
                                    <Reservations />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/agency"
                            element={
                                <ProtectedRoute role="AGENCY">
                                    <AgencyDashboard />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/admin"
                            element={
                                <ProtectedRoute role="ADMIN">
                                    <Admin />
                                </ProtectedRoute>
                            }
                        />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </main>
                <Footer />
            </div>
        </BrowserRouter>
    );
}

export default App;