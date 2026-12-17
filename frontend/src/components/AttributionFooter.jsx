export default function AttributionFooter({ className = "", darkSurface = false }) {
  return (
    <footer
      className={`text-center ${className}`.trim()}
      style={{
        color: darkSurface ? "#94a3b8" : "var(--nx-subtle)",
        fontSize: "0.85rem",
      }}
    >
      Built by{" "}
      <a
        href="https://prajindev.vercel.app/"
        target="_blank"
        rel="noopener noreferrer"
        style={{
          color: "#38bdf8",
          textDecoration: "none",
          fontWeight: 600,
        }}
      >
        Prajin M
      </a>{" "}
      — Software &amp; AI Developer
    </footer>
  );
}
