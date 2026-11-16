import "./styles/App.css";
import { Routes, Route } from "react-router-dom";
import Home from "./pages/home";
import { Error404 } from "./pages/error404";
import CookieAcceptance from "./components/cookie-acceptance";
import { Toaster } from "./components/ui/sonner"; // Import the Toaster component

import Header from "./components/header";
import Footer from "./components/footer";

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
          <Route path="*" element={<Error404 />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

export default App;
