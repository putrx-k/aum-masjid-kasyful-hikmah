import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AgendaPage } from "./pages/AgendaPage";
import { BeritaDetailPage } from "./pages/BeritaDetailPage";
import { BeritaListPage } from "./pages/BeritaListPage";
import { HomePage } from "./pages/HomePage";
import { KelolaPage } from "./pages/KelolaPage";
import { KontakPage } from "./pages/KontakPage";
import { LayananDetailPage } from "./pages/LayananDetailPage";
import { LayananListPage } from "./pages/LayananListPage";
import { MasukPage } from "./pages/MasukPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProfilPage } from "./pages/ProfilPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="profil" element={<ProfilPage />} />
          <Route path="layanan" element={<LayananListPage />} />
          <Route path="layanan/:slug" element={<LayananDetailPage />} />
          <Route path="berita" element={<BeritaListPage />} />
          <Route path="berita/:slug" element={<BeritaDetailPage />} />
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="kontak" element={<KontakPage />} />
          <Route path="masuk" element={<MasukPage />} />
          <Route path="kelola" element={<KelolaPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
