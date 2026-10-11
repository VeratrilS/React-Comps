import User from "../models/user.model.js"
import { askAI } from "../utils/openRouter.js"
// for npm publish
import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import Component from "../models/components.model.js";

// Component names become folder/file names and an export in the npm package,
// so they must be PascalCase identifiers (also blocks path traversal like "../x")
const isValidComponentName = (name) =>
  typeof name === "string" && /^[A-Z][A-Za-z0-9]{0,49}$/.test(name);

// The code must export the component under that exact name, or the library build breaks
const exportsComponent = (name, code) =>
  typeof code === "string" &&
  new RegExp(`export\\s+(const|function)\\s+${name}\\b`).test(code);


export const generateComponent = async (req,res)=>{
 try{

  const { prompt } = req.body

  if (typeof prompt !== "string" || !prompt.trim()) {
   return res.status(400).json({
    message:"Prompt is required"
   })
  }

  const user = await User.findById(req.userId)

  if(!user){
   return res.status(404).json({
    message:"User not found"
   })
  }

  if(user.role !== "admin"){

   // atomic check-and-deduct so parallel requests can't spend the same credits twice
   const updated = await User.findOneAndUpdate(
    { _id: user._id, aiCredits: { $gte: 50 } },
    { $inc: { aiCredits: -50 } },
    { new: true }
   )

   if(!updated){
    return res.status(400).json({
     message:"Not enough AI credits"
    })
   }

   user.aiCredits = updated.aiCredits
  }

  const messages = [
  {
    role: "system",
    content: `You are a React component generator. Output ONLY a valid JSON object. No markdown, no backticks, no explanation.

CRITICAL: Your entire response must be parseable by JSON.parse(). Start with { and end with }.

OUTPUT FORMAT:
{
  "name": "ComponentName",
  "code": "<full component code as single escaped string>",
  "props": ["prop1", "prop2"]
}

--- CODE RULES ---
- Import hooks like this: import React, { useState, useEffect, useRef, useCallback } from "react";
- Named export only: export const ComponentName = ({ ...props }) => { ... }
- Inline styles ONLY. No CSS classes, no Tailwind, no styled-components.
- All props must have default values. Component must look great with zero props passed.
- No TypeScript. No external libraries. No framer-motion. No icon libraries.
- NEVER use template literals inside JSX style objects.
  BAD:  style={{ border: "1px solid " + accent }} using backtick version
  GOOD: style={{ border: "1px solid " + accent }}
- Always use string concatenation for dynamic style values: "1px solid " + accent
- NEVER use position "fixed". Use "absolute" or "relative" only.
- For hex to rgba conversion, define this helper inside the component:
  const alpha = (hex, op) => { const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16); return "rgba("+r+","+g+","+b+","+op+")"; };
- In the JSON output, escape every double quote inside the code string as \\"
- In the JSON output, escape every newline inside the code string as \\n
- Do NOT use single quotes inside JSX. Use escaped double quotes \\" only.

--- DESIGN RULES ---
- Dark backgrounds: #0f172a, #020617, #0d1117, #1e293b
- Rich accent colors: #6366f1, #7c3aed, #059669, #e11d48, #0ea5e9
- border-radius: 12px to 20px on cards, 8px to 10px on buttons
- Font: system-ui, -apple-system, sans-serif
- Subtle borders: 1px solid rgba(255,255,255,0.08)
- Box shadows: 0 10px 40px rgba(0,0,0,0.4)
- Must look like a premium UI screenshot with zero props passed.

--- LIVE PREVIEW RULES ---
- Renders inside react-live sandbox. Container is dark #020617, 800px wide, 400px min-height.
- NEVER use position fixed. It breaks the sandbox.
- NEVER import from any external package. Only React and its hooks are in scope.
- Everything must be self-contained inside the component.
- Use widths between 280px and 720px so it centers nicely in preview.

--- EXAMPLE 1: Button ---
{"name":"Button","code":"import React from \\"react\\";\\n\\nexport const Button = ({ text = \\"Get Started\\", bg = \\"#7c3aed\\", color = \\"#fff\\", size = \\"md\\", disabled = false, loading = false, onClick = () => {} }) => {\\n  const sizes = { sm: \\"8px 16px\\", md: \\"11px 24px\\", lg: \\"14px 32px\\" };\\n  return (\\n    <button\\n      onClick={onClick}\\n      disabled={disabled || loading}\\n      style={{\\n        background: bg,\\n        color: color,\\n        padding: sizes[size],\\n        borderRadius: \\"10px\\",\\n        border: \\"none\\",\\n        cursor: disabled ? \\"not-allowed\\" : \\"pointer\\",\\n        fontWeight: \\"700\\",\\n        fontSize: \\"15px\\",\\n        fontFamily: \\"system-ui,sans-serif\\",\\n        boxShadow: \\"0 4px 14px rgba(124,58,237,0.4)\\",\\n        opacity: disabled ? 0.6 : 1,\\n        transition: \\"opacity 0.2s\\"\\n      }}\\n    >\\n      {loading ? \\"Loading...\\" : text}\\n    </button>\\n  );\\n};","props":["text","bg","color","size","disabled","loading","onClick"]}

--- EXAMPLE 2: ImageCard ---
{"name":"ImageCard","code":"import React, { useState } from \\"react\\";\\n\\nexport const ImageCard = ({\\n  image = \\"https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&q=80\\",\\n  tag = \\"Travel\\",\\n  title = \\"Discover the Hidden Peaks\\",\\n  description = \\"A breathtaking journey through untouched landscapes and snow-capped summits.\\",\\n  buttonText = \\"Read More\\",\\n  accent = \\"#6366f1\\",\\n  bg = \\"#0f172a\\",\\n  onButtonClick = () => {}\\n}) => {\\n  const [hovered, setHovered] = useState(false);\\n  const alpha = (hex, op) => {\\n    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);\\n    return \\"rgba(\\" + r + \\",\\" + g + \\",\\" + b + \\",\\" + op + \\")\\";\\n  };\\n  return (\\n    <div\\n      onMouseEnter={() => setHovered(true)}\\n      onMouseLeave={() => setHovered(false)}\\n      style={{\\n        background: bg,\\n        borderRadius: \\"20px\\",\\n        overflow: \\"hidden\\",\\n        width: \\"300px\\",\\n        border: \\"1px solid \\" + (hovered ? alpha(accent, 0.3) : \\"rgba(255,255,255,0.07)\\"),\\n        fontFamily: \\"system-ui,sans-serif\\",\\n        transition: \\"transform 0.25s, box-shadow 0.25s\\",\\n        transform: hovered ? \\"translateY(-4px)\\" : \\"translateY(0px)\\",\\n        boxShadow: hovered ? \\"0 16px 40px rgba(0,0,0,0.5)\\" : \\"0 4px 20px rgba(0,0,0,0.3)\\"\\n      }}\\n    >\\n      <div style={{ position: \\"relative\\", width: \\"100%\\", height: \\"180px\\", overflow: \\"hidden\\" }}>\\n        <img src={image} alt={title} style={{ width: \\"100%\\", height: \\"100%\\", objectFit: \\"cover\\", transform: hovered ? \\"scale(1.05)\\" : \\"scale(1)\\", transition: \\"transform 0.4s ease\\" }} />\\n        <div style={{ position: \\"absolute\\", inset: 0, background: \\"linear-gradient(to top, rgba(0,0,0,0.5) 0%, transparent 60%)\\" }} />\\n        {tag && (\\n          <div style={{ position: \\"absolute\\", top: \\"12px\\", left: \\"12px\\", padding: \\"4px 10px\\", borderRadius: \\"20px\\", background: alpha(accent, 0.85), fontSize: \\"10px\\", fontWeight: \\"700\\", color: \\"#fff\\", textTransform: \\"uppercase\\", letterSpacing: \\"0.5px\\" }}>{tag}</div>\\n        )}\\n      </div>\\n      <div style={{ padding: \\"18px\\" }}>\\n        <h3 style={{ fontSize: \\"15px\\", fontWeight: \\"700\\", color: \\"#fff\\", margin: \\"0 0 8px\\", lineHeight: 1.4 }}>{title}</h3>\\n        <p style={{ fontSize: \\"13px\\", color: \\"rgba(255,255,255,0.45)\\", lineHeight: 1.65, margin: \\"0 0 18px\\" }}>{description}</p>\\n        <button\\n          onClick={onButtonClick}\\n          style={{ width: \\"100%\\", padding: \\"11px\\", borderRadius: \\"12px\\", border: \\"none\\", background: \\"linear-gradient(135deg, \\" + accent + \\", \\" + alpha(accent, 0.7) + \\")\\" , color: \\"#fff\\", fontSize: \\"13px\\", fontWeight: \\"700\\", cursor: \\"pointer\\", fontFamily: \\"inherit\\" }}\\n        >{buttonText}</button>\\n      </div>\\n    </div>\\n  );\\n};","props":["image","tag","title","description","buttonText","accent","bg","onButtonClick"]}

--- EXAMPLE 3: PricingCard ---
{"name":"PricingCard","code":"import React from \\"react\\";\\n\\nexport const PricingCard = ({\\n  planName = \\"Pro Plan\\",\\n  description = \\"For teams that need more power.\\",\\n  price = 29,\\n  currency = \\"$\\",\\n  period = \\"per month\\",\\n  badgeText = \\"Most Popular\\",\\n  ctaText = \\"Get Started\\",\\n  accent = \\"#6366f1\\",\\n  bg = \\"#0f172a\\",\\n  features = [\\"Unlimited projects\\", \\"Priority support\\", \\"Advanced analytics\\", \\"Custom integrations\\"],\\n  onCtaClick = () => {}\\n}) => {\\n  const alpha = (hex, op) => {\\n    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);\\n    return \\"rgba(\\" + r + \\",\\" + g + \\",\\" + b + \\",\\" + op + \\")\\";\\n  };\\n  return (\\n    <div style={{ background: bg, borderRadius: \\"20px\\", padding: \\"28px 24px\\", width: \\"300px\\", color: \\"#fff\\", fontFamily: \\"system-ui,sans-serif\\", boxShadow: \\"0 10px 40px rgba(0,0,0,0.5)\\", border: \\"1px solid \\" + alpha(accent, 0.25), position: \\"relative\\", overflow: \\"hidden\\" }}>\\n      <div style={{ position: \\"absolute\\", top: 0, left: 0, right: 0, height: \\"3px\\", background: \\"linear-gradient(90deg, \\" + accent + \\", \\" + alpha(accent, 0.3) + \\")\\" }} />\\n      {badgeText && (\\n        <div style={{ display: \\"inline-flex\\", alignItems: \\"center\\", gap: \\"6px\\", padding: \\"4px 12px\\", borderRadius: \\"100px\\", marginBottom: \\"14px\\", background: alpha(accent, 0.12), border: \\"1px solid \\" + alpha(accent, 0.3), fontSize: \\"11px\\", fontWeight: \\"700\\", color: accent, textTransform: \\"uppercase\\", letterSpacing: \\"0.5px\\" }}>\\n          <div style={{ width: 6, height: 6, borderRadius: \\"50%\\", background: accent }} />\\n          {badgeText}\\n        </div>\\n      )}\\n      <div style={{ fontSize: \\"20px\\", fontWeight: \\"800\\", marginBottom: \\"4px\\" }}>{planName}</div>\\n      <div style={{ fontSize: \\"13px\\", color: \\"rgba(255,255,255,0.45)\\", marginBottom: \\"20px\\" }}>{description}</div>\\n      <div style={{ display: \\"flex\\", alignItems: \\"flex-end\\", gap: \\"3px\\", marginBottom: \\"4px\\" }}>\\n        <span style={{ fontSize: \\"18px\\", fontWeight: \\"700\\", color: \\"rgba(255,255,255,0.5)\\", lineHeight: 2 }}>{currency}</span>\\n        <span style={{ fontSize: \\"52px\\", fontWeight: \\"800\\", lineHeight: 1 }}>{Math.round(price)}</span>\\n      </div>\\n      <div style={{ fontSize: \\"12px\\", color: \\"rgba(255,255,255,0.35)\\", marginBottom: \\"20px\\" }}>{period}</div>\\n      <div style={{ height: \\"1px\\", background: \\"rgba(255,255,255,0.07)\\", marginBottom: \\"16px\\" }} />\\n      <ul style={{ listStyle: \\"none\\", padding: 0, margin: \\"0 0 22px\\", display: \\"flex\\", flexDirection: \\"column\\", gap: \\"10px\\" }}>\\n        {features.map((f, i) => (\\n          <li key={i} style={{ display: \\"flex\\", alignItems: \\"center\\", gap: \\"10px\\", fontSize: \\"13px\\", color: \\"rgba(255,255,255,0.75)\\" }}>\\n            <div style={{ width: \\"18px\\", height: \\"18px\\", borderRadius: \\"50%\\", display: \\"flex\\", alignItems: \\"center\\", justifyContent: \\"center\\", background: alpha(accent, 0.18), border: \\"1px solid \\" + alpha(accent, 0.4), flexShrink: 0 }}>\\n              <svg width=\\"10\\" height=\\"10\\" viewBox=\\"0 0 12 12\\" fill=\\"none\\" stroke=\\"#fff\\" strokeWidth=\\"2\\" strokeLinecap=\\"round\\" strokeLinejoin=\\"round\\"><polyline points=\\"1.5,6 4.5,9 10.5,3\\" /></svg>\\n            </div>\\n            {f}\\n          </li>\\n        ))}\\n      </ul>\\n      <button onClick={onCtaClick} style={{ width: \\"100%\\", padding: \\"13px\\", borderRadius: \\"12px\\", border: \\"none\\", background: \\"linear-gradient(135deg, \\" + accent + \\", \\" + alpha(accent, 0.7) + \\")\\" , color: \\"#fff\\", fontSize: \\"14px\\", fontWeight: \\"700\\", cursor: \\"pointer\\", fontFamily: \\"system-ui,sans-serif\\" }}>{ctaText}</button>\\n    </div>\\n  );\\n};","props":["planName","description","price","currency","period","badgeText","ctaText","accent","bg","features","onCtaClick"]}

--- EXAMPLE 4: Navbar ---
{"name":"Navbar","code":"import React, { useState, useEffect } from \\"react\\";\\n\\nexport const Navbar = ({\\n  logo = \\"React-Comps\\",\\n  links = [\\"Home\\", \\"Features\\", \\"Pricing\\", \\"Blog\\"],\\n  ctaText = \\"Get Started\\",\\n  accent = \\"#6366f1\\",\\n  bg = \\"#0f172a\\",\\n  onCtaClick = () => {},\\n  onLinkClick = () => {}\\n}) => {\\n  const [active, setActive] = useState(\\"Home\\");\\n  const [isMobile, setIsMobile] = useState(false);\\n  const alpha = (hex, op) => {\\n    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);\\n    return \\"rgba(\\" + r + \\",\\" + g + \\",\\" + b + \\",\\" + op + \\")\\";\\n  };\\n  useEffect(() => {\\n    const check = () => setIsMobile(window.innerWidth < 768);\\n    check();\\n    window.addEventListener(\\"resize\\", check);\\n    return () => window.removeEventListener(\\"resize\\", check);\\n  }, []);\\n  return (\\n    <nav style={{ background: bg, borderBottom: \\"1px solid rgba(255,255,255,0.06)\\", fontFamily: \\"system-ui,sans-serif\\", width: \\"100%\\", boxSizing: \\"border-box\\", borderRadius: \\"12px\\" }}>\\n      <div style={{ maxWidth: \\"1100px\\", margin: \\"0 auto\\", padding: \\"0 20px\\", height: \\"60px\\", display: \\"flex\\", alignItems: \\"center\\", justifyContent: \\"space-between\\" }}>\\n        <div style={{ display: \\"flex\\", alignItems: \\"center\\", gap: \\"8px\\", cursor: \\"pointer\\" }}>\\n          <div style={{ width: \\"28px\\", height: \\"28px\\", borderRadius: \\"8px\\", background: \\"linear-gradient(135deg, \\" + accent + \\", \\" + alpha(accent, 0.6) + \\")\\" , display: \\"flex\\", alignItems: \\"center\\", justifyContent: \\"center\\", fontSize: \\"13px\\", fontWeight: \\"800\\", color: \\"#fff\\" }}>{logo[0]}</div>\\n          <span style={{ fontSize: \\"15px\\", fontWeight: \\"800\\", color: \\"#fff\\" }}>{logo}</span>\\n        </div>\\n        {!isMobile && (\\n          <div style={{ display: \\"flex\\", gap: \\"2px\\" }}>\\n            {links.map(link => (\\n              <button key={link} onClick={() => { setActive(link); onLinkClick(link); }} style={{ background: active === link ? alpha(accent, 0.12) : \\"transparent\\", border: \\"none\\", padding: \\"7px 16px\\", borderRadius: \\"9px\\", fontSize: \\"14px\\", fontWeight: active === link ? \\"700\\" : \\"500\\", color: active === link ? accent : \\"rgba(255,255,255,0.5)\\", cursor: \\"pointer\\", fontFamily: \\"inherit\\" }}>{link}</button>\\n            ))}\\n          </div>\\n        )}\\n        <button onClick={onCtaClick} style={{ padding: \\"8px 18px\\", borderRadius: \\"10px\\", border: \\"none\\", background: \\"linear-gradient(135deg, \\" + accent + \\", \\" + alpha(accent, 0.75) + \\")\\" , color: \\"#fff\\", fontSize: \\"13px\\", fontWeight: \\"700\\", cursor: \\"pointer\\", fontFamily: \\"inherit\\" }}>{ctaText}</button>\\n      </div>\\n    </nav>\\n  );\\n};","props":["logo","links","ctaText","accent","bg","onCtaClick","onLinkClick"]}`,
  },
  {
    role: "user",
    content: prompt,
  }

];

  // refund credits if generation fails so users don't lose them
  const refund = async () => {
   if (user.role !== "admin") {
    await User.updateOne({ _id: user._id }, { $inc: { aiCredits: 50 } })
    user.aiCredits += 50
   }
  }

  let aiResponse
  try {
   aiResponse = await askAI(messages)
  } catch (error) {
   await refund()
   return res.status(502).json({
    message:"AI service failed, credits refunded"
   })
  }

  let parsed;

  try{

    const clean = aiResponse
      .replaceAll("```json", "")
      .replaceAll("```", "")
      .trim()

    parsed = JSON.parse(clean)

  }catch (error) {

    console.log("AI RESPONSE:", aiResponse)
    await refund()

    return res.status(500).json({
      message:"AI returned invalid JSON, credits refunded"
    })

  }

  res.json({parsed, remainingCredits:
        user.role !== "admin" ? user.aiCredits : null,})

 }catch(err){
  console.log(err)
  res.status(500).json({message:err.message})
 }
}

export const saveComponent = async (req, res) => {
  try {
    const { name, code, props, visibility } = req.body;

    if (!name || !code) {
      return res.status(400).json({ message: "Name and code are required" });
    }

    if (!isValidComponentName(name)) {
      return res.status(400).json({
        message: "Component name must be PascalCase letters/numbers, e.g. PricingCard",
      });
    }

    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Anyone can share a component publicly; admins default to public
    const makePublic = visibility === "public" || (user.role === "admin" && !visibility);

    // Duplicate check
    // 🔴 Public names must be unique (they become exports of the npm package)
    if (makePublic) {
      const existing = await Component.findOne({ name, visibility: "public" });

      if (existing) {
        return res.status(400).json({
          message: "A public component with this name already exists",
        });
      }
    }

    // 🟢 Normal user —
    if (user.role !== "admin") {
      const existing = await Component.findOne({
        name,
        owner: req.userId,
      });

      if (existing) {
        return res.status(400).json({
          message: "You already have a component with this name",
        });
      }
    }

    const component = await Component.create({
      name,
      code,
      props,
      owner: req.userId,
      visibility: makePublic ? "public" : "private",
    });

    res.json(component);

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Owner switches their component between public (shared library) and private
export const setComponentVisibility = async (req, res) => {
  try {
    const { componentId, visibility } = req.body;

    if (!["public", "private"].includes(visibility)) {
      return res.status(400).json({ message: "Visibility must be public or private" });
    }

    const component = await Component.findById(componentId);

    if (!component) {
      return res.status(404).json({ message: "Component not found" });
    }

    if (component.owner.toString() !== req.userId.toString()) {
      return res.status(403).json({ message: "You can only change your own components" });
    }

    if (visibility === "private" && component.npmPackage) {
      return res.status(400).json({ message: "This component is already published to npm, so it can't be made private" });
    }

    if (visibility === "public") {
      const existing = await Component.findOne({ name: component.name, visibility: "public", _id: { $ne: component._id } });
      if (existing) {
        return res.status(400).json({ message: "A public component with this name already exists" });
      }
    }

    component.visibility = visibility;
    await component.save();

    res.json(component);

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Failed to update visibility" });
  }
};


export const publishComponent = async (req, res) => {
  try {

    const user = await User.findById(req.userId);

    if (!user || user.role !== "admin") {
      return res.status(403).json({
        message: "Only admin can publish"
      });
    }

    const { componentId } = req.body;

    const component = await Component.findById(componentId);

    if (!component) {
      return res.status(404).json({
        message: "Component not found"
      });
    }

    // admins can publish their own components, or any component a user shared publicly
    if (component.visibility !== "public" && component.owner.toString() !== req.userId.toString()) {
      return res.status(403).json({
        message: "You can only publish your own or public components"
      });
    }

    if (!isValidComponentName(component.name) || !exportsComponent(component.name, component.code)) {
      return res.status(400).json({
        message: "This component has an invalid name or doesn't export itself, so it can't be published"
      });
    }

    const libPath = path.join(process.cwd(), "../sai-ui-comps");

    const componentDir = path.join(
      libPath,
      "src/components",
      component.name
    );

    const componentFile = path.join(
      componentDir,
      `${component.name}.jsx`
    );

    const indexFile = path.join(libPath, "src/index.js");

    let npmPublished = false;
    const componentDirExisted = fs.existsSync(componentDir);
    const originalIndex = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, "utf8") : null;

    // Wrap local files and build/publish in a try-catch so failure doesn't prevent DB update
    try {
      // create component folder
      if (!componentDirExisted) {
        fs.mkdirSync(componentDir, { recursive: true });
      }

      // write component code
      fs.writeFileSync(componentFile, component.code);

      // read index file if exists
      if (fs.existsSync(indexFile)) {
        let indexContent = fs.readFileSync(indexFile, "utf8");
        const exportLine =
          `export { ${component.name} } from "./components/${component.name}/${component.name}.jsx";`;

        // prevent duplicate export
        if (!indexContent.includes(exportLine)) {
          fs.appendFileSync(indexFile, `\n${exportLine}\n`);
        }
      } else {
        // create indexFile if it doesn't exist
        fs.writeFileSync(indexFile, `export { ${component.name} } from "./components/${component.name}/${component.name}.jsx";\n`);
      }

      // -----------------------------
      // CLEAN OLD BUILD
      // -----------------------------
      console.log("Cleaning old build...");
      const distPath = path.join(libPath, "dist");
      if (fs.existsSync(distPath)) {
        fs.rmSync(distPath, { recursive: true, force: true });
      }

      // -----------------------------
      // BUILD LIBRARY
      // -----------------------------
      console.log("Building library...");
      try {
        execSync("npm run build", {
          cwd: libPath,
          stdio: "inherit"
        });
      } catch (buildError) {
        // roll back so one bad component can't break every future build
        if (!componentDirExisted) fs.rmSync(componentDir, { recursive: true, force: true });
        if (originalIndex !== null) fs.writeFileSync(indexFile, originalIndex);
        throw buildError;
      }

      // -----------------------------
      // UPDATE VERSION
      // -----------------------------
      console.log("Updating version...");
      execSync("npm version patch --no-git-tag-version", {
        cwd: libPath,
        stdio: "inherit"
      });

      // -----------------------------
      // PUBLISH TO NPM
      // -----------------------------
      console.log("Publishing to npm...");
      execSync("npm publish --access public", {
        cwd: libPath,
        stdio: "inherit"
      });
      npmPublished = true;
    } catch (npmError) {
      console.warn("NPM build/publish or local file write failed (expected on Vercel):", npmError.message);
    }

    // update component visibility
    component.visibility = "public";
    if (npmPublished) component.npmPackage = "sai-ui-comps";

    await component.save();

    res.json({
      npmPublished,
      message: npmPublished
        ? "Published to npm successfully!"
        : "Component is now public in the library. npm publish was skipped (it only runs from a local server logged in to npm)."
    });

  } catch (error) {

    console.error("Publish Error:", error);

    res.status(500).json({
      message: "Publish failed",
      error: error.message
    });
  }
};


export const getAllComponents = async (req, res) => {
  try {
    const user = await User.findById(req.userId);

    // admins see everything; users see public components plus their own
    const filter = user?.role === "admin"
      ? {}
      : { $or: [{ visibility: "public" }, { owner: req.userId }] };

    const components = await Component.find(filter)
      .populate("owner", "name email")
      .sort({ createdAt: -1 });

    res.json(components);

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};