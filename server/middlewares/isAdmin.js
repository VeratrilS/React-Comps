import User from "../models/user.model.js"

const isAdmin = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId)
        if (!user || user.role !== "admin") {
            return res.status(403).json({ message: "Admin access only" })
        }
        next()
    } catch (error) {
        return res.status(500).json({ message: `is admin error ${error}` })
    }
}
export default isAdmin
