import React, { useState } from "react";

export const OnePieceCrewGenerator = ({
  initialCaptain = "Monkey D. Luffy",
  bg = "#090d16",
  accent = "#e11d48"
}) => {
  const alpha = (hex, op) => {
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return "rgba(" + r + "," + g + "," + b + "," + op + ")";
  };

  const characters = {
    "Monkey D. Luffy": {
      title: "Captain / Straw Hat",
      bounty: "3,000,000,000 Berries",
      fruit: "Gomu Gomu no Mi (Hito Hito no Mi, Model: Nika)",
      origin: "East Blue",
      image: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=600&q=80",
      quote: "I'm gonna be King of the Pirates!",
      color: "#e11d48"
    },
    "Roronoa Zoro": {
      title: "Combatant / Swordsman",
      bounty: "1,111,000,000 Berries",
      fruit: "None (Master Swordsman)",
      origin: "East Blue",
      image: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600&q=80",
      quote: "Nothing happened.",
      color: "#059669"
    },
    "Nami": {
      title: "Navigator",
      bounty: "366,000,000 Berries",
      fruit: "None (Weather Expert)",
      origin: "East Blue",
      image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&q=80",
      quote: "Life is not about money, it's about getting what you want!",
      color: "#d97706"
    },
    "Sanji": {
      title: "Cook",
      bounty: "1,032,000,000 Berries",
      fruit: "None (Modified Human / Black Leg)",
      origin: "North Blue",
      image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80",
      quote: "Never kick a woman, even if I die!",
      color: "#2563eb"
    },
    "Trafalgar Law": {
      title: "Captain of Heart Pirates",
      bounty: "3,000,000,000 Berries",
      fruit: "Ope Ope no Mi",
      origin: "North Blue",
      image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&q=80",
      quote: "The weak don't get to choose how they die.",
      color: "#7c3aed"
    }
  };

  const [selectedName, setSelectedName] = useState(initialCaptain);
  const [isHovered, setIsHovered] = useState(false);

  const current = characters[selectedName] || characters["Monkey D. Luffy"];
  const activeColor = current.color || accent;

  return (
    <div style={{
      background: bg,
      borderRadius: "20px",
      padding: "24px",
      width: "340px",
      fontFamily: "system-ui, sans-serif",
      color: "#fff",
      boxShadow: "0 20px 50px rgba(0,0,0,0.6)",
      border: "1px solid " + alpha(activeColor, 0.3),
      boxSizing: "border-box"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <div style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "1.5px", color: "rgba(255,255,255,0.4)", fontWeight: "700" }}>
            Wanted Poster / Crew Database
          </div>
          <div style={{ fontSize: "18px", fontWeight: "800", color: activeColor }}>
            {selectedName}
          </div>
        </div>
        <div style={{
          padding: "4px 10px",
          borderRadius: "20px",
          background: alpha(activeColor, 0.15),
          border: "1px solid " + alpha(activeColor, 0.4),
          fontSize: "10px",
          fontWeight: "700",
          color: activeColor
        }}>
          WANTED
        </div>
      </div>

      <div style={{ display: "flex", gap: "6px", marginBottom: "16px", flexWrap: "wrap" }}>
        {Object.keys(characters).map(name => (
          <button
            key={name}
            onClick={() => setSelectedName(name)}
            style={{
              background: selectedName === name ? activeColor : "rgba(255,255,255,0.06)",
              color: selectedName === name ? "#fff" : "rgba(255,255,255,0.6)",
              border: "none",
              padding: "5px 10px",
              borderRadius: "8px",
              fontSize: "11px",
              fontWeight: "600",
              cursor: "pointer",
              fontFamily: "inherit",
              transition: "all 0.2s"
            }}
          >
            {name.split(" ").pop()}
          </button>
        ))}
      </div>

      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          position: "relative",
          borderRadius: "14px",
          overflow: "hidden",
          height: "200px",
          marginBottom: "16px",
          border: "1px solid rgba(255,255,255,0.1)"
        }}
      >
        <img
          src={current.image}
          alt={selectedName}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: isHovered ? "scale(1.05)" : "scale(1)",
            transition: "transform 0.4s ease"
          }}
        />
        <div style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(to top, rgba(9,13,22,0.95) 0%, rgba(9,13,22,0.2) 60%, transparent 100%)"
        }} />
        <div style={{
          position: "absolute",
          bottom: "12px",
          left: "12px",
          right: "12px"
        }}>
          <div style={{ fontSize: "12px", fontWeight: "700", color: activeColor, marginBottom: "2px" }}>
            {current.title}
          </div>
          <div style={{ fontSize: "14px", fontStyle: "italic", color: "rgba(255,255,255,0.85)", lineHeight: 1.3 }}>
            "{current.quote}"
          </div>
        </div>
      </div>

      <div style={{
        background: "rgba(255,255,255,0.03)",
        borderRadius: "12px",
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        border: "1px solid rgba(255,255,255,0.05)"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
          <span style={{ color: "rgba(255,255,255,0.4)" }}>Bounty</span>
          <span style={{ fontWeight: "700", color: "#fbbf24" }}>{current.bounty}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
          <span style={{ color: "rgba(255,255,255,0.4)" }}>Devil Fruit</span>
          <span style={{ fontWeight: "600", color: "#fff", textAlign: "right", maxWidth: "180px" }}>{current.fruit}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
          <span style={{ color: "rgba(255,255,255,0.4)" }}>Origin</span>
          <span style={{ fontWeight: "600", color: "#fff" }}>{current.origin}</span>
        </div>
      </div>
    </div>
  );
};