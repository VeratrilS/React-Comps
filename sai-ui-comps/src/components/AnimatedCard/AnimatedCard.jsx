import React, { useState, useRef, useEffect } from "react";

export const AnimatedCard = ({
  title = "Interactive Card",
  description = "Hover or tap to see the animation effects",
  accent = "#6366f1",
  bg = "#0f172a",
  width = "280px",
  height = "320px",
  onHover = () => {}
}) => {
  const [hovered, setHovered] = useState(false);
  const cardRef = useRef(null);
  const alpha = (hex, op) => {
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return "rgba(" + r + "," + g + "," + b + "," + op + ")";
  };
  
  useEffect(() => {
    if (!cardRef.current) return;
    const card = cardRef.current;
    
    const handleMove = (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const angleX = (y - centerY) / 20;
      const angleY = (centerX - x) / 20;
      
      card.style.transform = `perspective(1000px) rotateX(${angleX}deg) rotateY(${angleY}deg)`;
    };
    
    const handleLeave = () => {
      card.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg)";
      setHovered(false);
    };
    
    card.addEventListener("mousemove", handleMove);
    card.addEventListener("mouseleave", handleLeave);
    
    return () => {
      card.removeEventListener("mousemove", handleMove);
      card.removeEventListener("mouseleave", handleLeave);
    };
  }, []);
  
  return (
    <div 
      ref={cardRef}
      onMouseEnter={() => { setHovered(true); onHover(); }}
      style={{
        width: width,
        height: height,
        background: bg,
        borderRadius: "20px",
        padding: "24px",
        boxSizing: "border-box",
        border: "1px solid " + alpha(accent, 0.2),
        boxShadow: hovered ? "0 20px 50px " + alpha(accent, 0.3) : "0 10px 30px rgba(0,0,0,0.3)",
        transition: "transform 0.1s ease, box-shadow 0.3s ease",
        transformStyle: "preserve-3d",
        position: "relative",
        overflow: "hidden",
        fontFamily: "system-ui,sans-serif"
      }}
    >
      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: "5px",
        background: "linear-gradient(90deg, " + accent + ", " + alpha(accent, 0.3) + ")"
      }} />
      <h3 style={{
        fontSize: "20px",
        fontWeight: "700",
        color: "#fff",
        margin: "0 0 12px",
        transition: "transform 0.3s ease",
        transform: hovered ? "translateX(5px)" : "translateX(0)"
      }}>{title}</h3>
      <p style={{
        fontSize: "14px",
        color: "rgba(255,255,255,0.6)",
        lineHeight: "1.5",
        margin: "0 0 24px",
        transition: "transform 0.3s ease 0.1s",
        transform: hovered ? "translateX(8px)" : "translateX(0)"
      }}>{description}</p>
      <div style={{
        position: "absolute",
        bottom: "20px",
        right: "20px",
        width: "40px",
        height: "40px",
        borderRadius: "50%",
        background: accent,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "transform 0.3s ease",
        transform: hovered ? "scale(1.1) rotate(20deg)" : "scale(1)"
      }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="5" y1="12" x2="19" y2="12"></line>
          <polyline points="12 5 19 12 12 19"></polyline>
        </svg>
      </div>
      {hovered && (
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          width: "300px",
          height: "300px",
          background: "radial-gradient(circle, " + alpha(accent, 0.1) + " 0%, transparent 70%)",
          transform: "translate(-50%, -50%)",
          borderRadius: "50%"
        }} />
      )}
    </div>
  );
};