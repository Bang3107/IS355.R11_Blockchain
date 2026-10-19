/**
 * Đánh dấu chức năng chưa hiện thực (khung dự án). Gọi tới sẽ ném lỗi ghi rõ người phụ trách.
 * Truyền tham số của hàm vào `context` để TypeScript không báo "unused parameter".
 *
 * Xem toàn bộ việc còn lại: tìm "TODO(" trong VS Code hoặc `grep -rn "TODO(" src`.
 */
export function todo(owner: string, task: string, ...context: unknown[]): never {
  void context;
  throw new Error(`[TODO ${owner}] Chưa hiện thực: ${task}`);
}
