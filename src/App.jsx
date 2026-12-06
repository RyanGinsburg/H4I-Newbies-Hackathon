import { BrowserRouter, Routes, Route } from "react-router-dom";
import { NavBar } from "./components/navbar";
import Homepage from "./pages/home-page";
import Team from "./pages/team";
import Partnerships from "./pages/partnerships";
import ScrollToHash from "./components/scroll-to-hash";
import Footer from "./components/footer";
import Impacts from "./pages/impacts";
import Chapters from "./pages/chapters";
import Gallery from "./pages/gallery";
import Donate from "./pages/donate";
import Feedback from "./pages/feedback";
import Dashboard from "./pages/dashboard";

function App() {
  return (
    <BrowserRouter>
      <ScrollToHash />
      <NavBar />
      <main className="min-h-screen pt-[68px]">
        <Routes>
          <Route path="/" element={<Homepage />} />
          <Route path="/team" element={<Team />} />
          <Route path="/partnerships" element={<Partnerships />} />
          <Route path="/impacts" element={<Impacts />} />
          <Route path="/chapters" element={<Chapters />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/donate" element={<Donate />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  );
}
export default App;
