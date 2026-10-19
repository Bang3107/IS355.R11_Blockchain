export interface TodoItem {
  /** Người phụ trách (Bằng / Vũ / Hương / Bảo) */
  owner: string;
  task: string;
  done?: boolean;
}

/** Danh sách việc còn lại của trang — xóa component này khi trang đã hoàn thiện. */
export default function TodoChecklist({ title = "Việc cần làm", items }: { title?: string; items: TodoItem[] }) {
  return (
    <section className="card todo">
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item.task} className={item.done ? "done" : undefined}>
            <span className="owner">{item.owner}</span>
            <span>{item.task}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
