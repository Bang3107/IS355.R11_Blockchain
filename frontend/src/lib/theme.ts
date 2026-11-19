import { useCallback, useEffect, useState } from "react";

/*
 * Chế độ sáng / tối — UI · Phụ trách: Hương
 * Mặc định theo cài đặt hệ điều hành (prefers-color-scheme); người dùng bấm nút gạt → ghi nhớ trong localStorage.
 * Màu thực tế đặt trong index.css theo thuộc tính <html data-theme="light|dark">.
 * index.html có đoạn script nhỏ đọc lựa chọn đã lưu trước khi React chạy để trang không bị nháy màu.
 */

export type Theme = "light" | "dark";

/** Phải trùng khóa trong đoạn script ở index.html */
export const THEME_STORAGE_KEY = "vericred-theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function parseStoredTheme(value: unknown): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}

/** Lựa chọn đã lưu được ưu tiên; chưa chọn thì theo hệ điều hành. */
export function resolveTheme(stored: Theme | null, systemDark: boolean): Theme {
  return stored ?? (systemDark ? "dark" : "light");
}

function readStoredTheme(): Theme | null {
  try {
    return parseStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null; // chế độ ẩn danh / chặn lưu trữ → theo hệ điều hành
  }
}

function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // không lưu được thì chỉ áp dụng cho lần mở này
  }
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

/** [theme hiện tại, đổi theme (có ghi nhớ)] */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setThemeState] = useState<Theme>(() => resolveTheme(readStoredTheme(), systemPrefersDark()));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Chưa từng chọn → đổi theo hệ điều hành khi người dùng đổi cài đặt máy
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(DARK_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      if (!readStoredTheme()) setThemeState(e.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    storeTheme(next);
    setThemeState(next);
  }, []);

  return [theme, setTheme];
}
