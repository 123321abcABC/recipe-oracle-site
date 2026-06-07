import Link from "next/link";

export default function HomePage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ maxWidth: 560, textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: "clamp(2rem, 8vw, 4rem)" }}>今天吃什么？</h1>
        <p style={{ color: "#6f5945", lineHeight: 1.7 }}>
          进入菜谱推荐工具，先确定食材，再按口味和用时生成一份今天的菜单。
        </p>
        <Link
          href="/recipe-oracle"
          style={{
            display: "inline-flex",
            minHeight: 48,
            alignItems: "center",
            borderRadius: 999,
            background: "#e64b2e",
            color: "#fff",
            padding: "0 22px",
            textDecoration: "none",
            fontWeight: 800,
            boxShadow: "0 14px 30px rgba(193, 68, 38, 0.22)"
          }}
        >
          打开选择困难终结器
        </Link>
      </div>
    </main>
  );
}
