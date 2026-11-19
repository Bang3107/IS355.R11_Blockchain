import { describe, expect, it } from "vitest";

import { parseStoredTheme, resolveTheme } from "./theme";

describe("theme", () => {
  it("chỉ chấp nhận giá trị light / dark đã lưu", () => {
    expect(parseStoredTheme("light")).toBe("light");
    expect(parseStoredTheme("dark")).toBe("dark");
    expect(parseStoredTheme("blue")).toBeNull();
    expect(parseStoredTheme(null)).toBeNull();
  });

  it("lựa chọn đã lưu được ưu tiên hơn cài đặt hệ điều hành", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("chưa chọn → theo hệ điều hành", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
  });
});
