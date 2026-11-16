import "./styles/App.css";
import { Routes, Route } from "react-router-dom";
import Home from "./pages/home";
import Login from "./pages/login";
import Register from "./pages/register";
import Articles from "./pages/articles";
import Article from "./pages/article";
import Legal from "./pages/legal";
import Bookings from "./pages/bookings";
import Installations from "./pages/installations";
import Consultations from "./pages/consultations";
import Document from "./pages/document";
import { Error404 } from "./pages/error404";
import Calculators from "./pages/calculators";
import CarbonCalculator from "./pages/carbon-calculator";
import EnergyCalculator from "./pages/energy-calculator";
import ContactUs from "./pages/contact-us";
import CookieAcceptance from "./components/cookie-acceptance";
import ProtectedRoute from './components/protected-route';
import Admin from "./pages/admin";
import { Toaster } from "./components/ui/sonner"; // Import the Toaster component

import Header from "./components/header";
import Footer from "./components/footer";
import Account from "./pages/account";

function App() {
  return (
    <>
      <Toaster position="top-center" /> {/* Add Toaster component */}
      <CookieAcceptance />
      <Header />
      <main className="h-fit min-h-screen w-full">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<Error404 />} />
          <Route path="/articles" element={<Articles />} />
          <Route path="/articles/:id" element={<Article />}></Route>
          <Route path="/legal" element={<Legal />} />
          <Route path="/legal/:title" element={<Document />}></Route>
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/bookings/installations" element={<Installations />} />
          <Route path="/bookings/consultations" element={<Consultations />} />
          <Route path="/calculators" element={<Calculators />} />
          <Route
            path="/calculators/carbon-footprint"
            element={<CarbonCalculator />}
          />
          <Route
            path="/calculators/energy-usage"
            element={<EnergyCalculator />}
          />
          <Route path="/contact" element={<ContactUs />} />
          <Route path="/account" element={<Account/>} />
          <Route 
            path="/account/*" 
            element={
              <ProtectedRoute>
                <Account />
              </ProtectedRoute>
            } 
          />
          <Route path="/admin" element={
            <ProtectedRoute>
              <Admin />
            </ProtectedRoute>
            } 
          />
          <Route 
          path="/admin/*" 
          element={
            <ProtectedRoute>
              <Admin />
            </ProtectedRoute>
            } 
          />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

export default App;
