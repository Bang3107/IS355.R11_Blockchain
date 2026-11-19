import { Link, Route, Routes } from "react-router";

import Layout from "./components/Layout";
import AdminPage from "./pages/AdminPage";
import HomePage from "./pages/HomePage";
import IssuerPortalPage from "./pages/IssuerPortalPage";
import PortfolioPage from "./pages/PortfolioPage";
import VerifierPage from "./pages/VerifierPage";

function NotFoundPage() {
  return (
    <section className="not-found">
      <p className="not-found-code" aria-hidden="true">
        404
      </p>
      <h1>Không tìm thấy trang</h1>
      <p className="lead">Đường dẫn không tồn tại hoặc đã bị đổi. Kiểm tra lại địa chỉ, hoặc quay về trang chủ.</p>
      <div className="actions">
        <Link to="/" className="btn">
          Về trang chủ
        </Link>
        <Link to="/verify" className="btn btn-outline">
          Xác thực chứng chỉ
        </Link>
      </div>
    </section>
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
