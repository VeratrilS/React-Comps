import React, { useState } from "react";

export const Navbar = ({
  logo = "Logo",
  links = ["Home", "Features", "Pricing", "Contact"],
  accent = "#6366f1",
  bg = "#0f172a",
  onLinkClick = () => {}
}) => {
  const [active, setActive] = useState(links[0]);
  const alpha = (hex, op) => {
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return "rgba(" + r + "," + g + "," + b + "," + op + ")";
  };
  return (
    <nav style={{ background: bg, padding: "0 20px", height: "60px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid rgba(255,255,255,0.08)", fontFamily: "system-ui,sans-serif" }}>
      <div style={{ fontSize: "18px", fontWeight: "700", color: "#fff" }}>{logo}</div>
      <div style={{ display: "flex", gap: "8px" }}>
        {links.map(link => (
          <button
            key={link}
            onClick={() => { setActive(link); onLinkClick(link); }}
            style={{
              background: active === link ? alpha(accent, 0.12) : "transparent",
              border: "none",
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: active === link ? "700" : "500",
              color: active === link ? accent : "rgba(255,255,255,0.5)",
              cursor: "pointer",
              fontFamily: "inherit"
            }}
          >
            {link}
          </button>
        ))}
      </div>
    </nav>
  );
};