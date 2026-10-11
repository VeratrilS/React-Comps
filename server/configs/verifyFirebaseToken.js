import axios from "axios"
import jwt from "jsonwebtoken"

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "react-comps"
const CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"

let certsCache = { certs: null, expiresAt: 0 }

const getCerts = async () => {
    if (certsCache.certs && Date.now() < certsCache.expiresAt) return certsCache.certs
    const res = await axios.get(CERTS_URL)
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers["cache-control"] || "")?.[1] || 3600)
    certsCache = { certs: res.data, expiresAt: Date.now() + maxAge * 1000 }
    return res.data
}

// Verifies a Firebase Auth ID token and returns its decoded payload
export const verifyFirebaseToken = async (idToken) => {
    const decoded = jwt.decode(idToken, { complete: true })
    const kid = decoded?.header?.kid
    const certs = await getCerts()
    if (!kid || !certs[kid]) throw new Error("Invalid token key")

    return jwt.verify(idToken, certs[kid], {
        algorithms: ["RS256"],
        audience: FIREBASE_PROJECT_ID,
        issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
    })
}
