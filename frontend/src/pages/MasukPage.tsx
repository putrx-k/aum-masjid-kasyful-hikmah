import { type FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError, getStoredAuth, loginStaff } from "../lib/api";
import { usePageMeta } from "../lib/usePageMeta";

export function MasukPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const existingAuth = getStoredAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    (location.state as { reason?: string } | null)?.reason ?? null
  );
  const [submitting, setSubmitting] = useState(false);

  usePageMeta(
    "Masuk Pengurus — Masjid Kasyful Hikmah",
    "Halaman login pengurus/takmir untuk mengelola berita dan pesan masuk Masjid Kasyful Hikmah."
  );

  if (existingAuth?.access && existingAuth.is_staff) {
    return <Navigate to="/kelola" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await loginStaff(username.trim(), password);
      navigate("/kelola", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError("Nama pengguna atau kata sandi salah.");
        } else {
          setError(err.message);
        }
      } else {
        setError(
          err instanceof Error ? err.message : "Gagal masuk ke sistem."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container section auth-wrapper">
      <div className="panel auth-card">
        <h1 className="page-title">Masuk Pengurus</h1>
        <p className="page-subtitle">
          Gunakan akun staf untuk mengelola berita dan pesan masyarakat.
        </p>

        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-username">Username</label>
            <input
              id="login-username"
              type="text"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Kata Sandi</label>
            <input
              id="login-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting}
          >
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>
      </div>
    </div>
  );
}
