import { useEffect, useState } from "react";
import { Link } from "react-router";

import { BACKEND_URL, CHAIN, DEPLOYMENT, IPFS_GATEWAY, RPC_URL } from "../config";
import { getRegistry } from "../lib/contracts";

const PORTALS = [
  {
    to: "/issuer",
    title: "Issuer Portal",
    who: "Trường học / Doanh nghiệp",
    desc: "Nhập thông tin, upload bằng lên IPFS và bấm “Ký xác nhận” để phát hành chứng chỉ + SBT.",
  },
  {
    to: "/portfolio",
    title: "User Portfolio",
    who: "Sinh viên / Ứng viên",
    desc: "Xem các bằng cấp đang sở hữu trong ví, tạo link/QR chia sẻ cho nhà tuyển dụng.",
  },
  {
    to: "/verify",
    title: "Verifier Tool",
    who: "Nhà tuyển dụng",
    desc: "Nhập hoặc quét mã chứng chỉ để biết Hợp lệ / Không hợp lệ ngay lập tức — không cần ví.",
  },
];

type ChainCheck = { state: "loading" } | { state: "ok"; total: bigint } | { state: "error"; message: string };

/** Kiểm tra nhanh cấu hình: đọc totalCredentials() từ hợp đồng qua RPC chỉ-đọc. */
function SystemStatus() {
  const [check, setCheck] = useState<ChainCheck>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const total: bigint = await getRegistry().totalCredentials();
        if (!cancelled) setCheck({ state: "ok", total });
      } catch (err) {
        if (!cancelled) setCheck({ state: "error", message: err instanceof Error ? err.message : String(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="card">
      <h3>Trạng thái cấu hình</h3>
      <dl className="kv">
        <dt>Mạng</dt>
        <dd>
          {CHAIN.name} (chainId {CHAIN.chainId})
        </dd>
        <dt>RPC chỉ-đọc</dt>
        <dd>
          <code>{RPC_URL}</code>
        </dd>
        <dt>CredentialRegistry</dt>
        <dd>
          <code>{DEPLOYMENT?.CredentialRegistry ?? "chưa deploy"}</code>
        </dd>
        <dt>CredentialSBT</dt>
        <dd>
          <code>{DEPLOYMENT?.CredentialSBT ?? "chưa deploy"}</code>
        </dd>
        <dt>Backend</dt>
        <dd>
          <code>{BACKEND_URL}</code>
        </dd>
        <dt>IPFS gateway</dt>
        <dd>
          <code>{IPFS_GATEWAY}</code>
        </dd>
        <dt>Kết nối hợp đồng</dt>
        <dd>
          {check.state === "loading" && "Đang kiểm tra..."}
          {check.state === "ok" && <span className="badge ok">OK — {check.total.toString()} chứng chỉ on-chain</span>}
          {check.state === "error" && <span className="badge error">Lỗi: {check.message}</span>}
        </dd>
      </dl>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <h1>Xác thực bằng cấp & kinh nghiệm làm việc trên Blockchain</h1>
      <p className="lead">
        Trường học/doanh nghiệp phát hành chứng chỉ số gắn với ví người học (Soulbound Token), file gốc lưu trên
        IPFS. Nhà tuyển dụng chỉ cần mã chứng chỉ để xác thực tức thì, không phải liên hệ bên thứ ba.
      </p>

      <div className="grid">
        {PORTALS.map((p) => (
          <Link key={p.to} to={p.to} className="card portal">
            <span className="who">{p.who}</span>
            <h3>{p.title}</h3>
            <p>{p.desc}</p>
          </Link>
        ))}
      </div>

      <SystemStatus />
    </>
  );
}
