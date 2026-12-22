import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        identifier,
        password,
      });

      const { token, user } = response.data;

      // Save token to localStorage
      localStorage.setItem("jwtToken", token);
      localStorage.setItem("user", JSON.stringify(user));

      // Navigate based on role
      const roleRoutes = {
        SuperAdmin: "/admin",
        Admin: "/admin",
        Teacher: "/teacher",
        Student: "/student",
        Parent: "/parent",
      };

      const route = roleRoutes[user.role] || "/";
      navigate(route);
    } catch (err) {
      const rateLimitMessage =
        "تم تجاوز الحد المسموح لمحاولات الدخول، يرجى الانتظار 15 دقيقة والمحاولة مرة أخرى.";
      setError(
        err.response?.status === 429
          ? err.response.data?.message || rateLimitMessage
          : err.response?.data?.message ||
              err.message ||
              "فشل تسجيل الدخول. يرجى المحاولة مرة أخرى.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-quran-50 to-white flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-quran-700 mb-2 font-kufi">
            مرحبًا بعودتك
          </h1>
          <p className="text-gray-600">سجّل الدخول للوصول إلى حسابك</p>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl shadow-lg p-8"
        >
          {/* Account identifier */}
          <div className="mb-6">
            <label
              htmlFor="identifier"
              className="block text-sm font-semibold text-gray-700 mb-2"
            >
              البريد الإلكتروني أو رقم الهاتف أو كود المسابقة
            </label>
            <input
              id="identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com أو 010... أو BDR-101"
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-quran-500 focus:border-transparent"
            />
          </div>

          {/* Password Input */}
          <div className="mb-6">
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-gray-700 mb-2"
            >
              كلمة المرور
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="●●●●●●●●"
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-quran-500 focus:border-transparent"
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-quran-600 text-white font-bold rounded-lg hover:bg-quran-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {loading ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-6 text-center text-gray-600 text-sm">
          <p>
            ليس لديك حساب؟{" "}
            <span className="text-quran-600 font-semibold">
              اتصل بمسؤول النظام
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
