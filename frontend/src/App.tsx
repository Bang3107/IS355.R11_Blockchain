import { Link, Route, Routes } from "react-router";

import Layout from "./components/Layout";
import AdminPage from "./pages/AdminPage";
import HomePage from "./pages/HomePage";
import IssuerPortalPage from "./pages/IssuerPortalPage";
import PortfolioPage from "./pages/PortfolioPage";
import VerifierPage from "./pages/VerifierPage";

function NotFoundPage() {
  return (
    <>
      <h1>Không tìm thấy trang</h1>
      <p>
        <Link to="/">Về trang chủ</Link>
      </p>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="issuer" element={<IssuerPortalPage />} />
        <Route path="portfolio" element={<PortfolioPage />} />
        <Route path="verify" element={<VerifierPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
