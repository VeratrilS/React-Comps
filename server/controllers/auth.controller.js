import { genToken } from "../configs/token.js"
import User from "../models/user.model.js"
import { verifyFirebaseToken } from "../configs/verifyFirebaseToken.js"



export const googleSignup = async (req,res) => {
    try {
        const { idToken } = req.body
        if (!idToken) {
            return res.status(400).json({ message: "idToken is required" })
        }
        let decoded
        try {
            decoded = await verifyFirebaseToken(idToken)
        } catch (err) {
            return res.status(401).json({ message: "Invalid Google sign-in token" })
        }
        const email = decoded.email
        const name = decoded.name || email
        if (!email || decoded.email_verified !== true) {
            return res.status(400).json({ message: "Google account has no verified email" })
        }
        let user= await User.findOne({email})
        if(!user){
            user = await User.create({
            name , email 
        })
        }
        let token =await genToken(user._id)
        res.cookie("token",token,{
            httpOnly:true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000
        })
        return res.status(200).json(user)


    } catch (error) {
        console.log(error)
         return res.status(500).json({message:`googleSignup  ${error}`})
    }
    
}

export const logOut = async(req,res)=>{
    try {
        await res.clearCookie("token")
        return res.status(200).json({message:"logOut Successfully"})
    } catch (error) {
        return res.status(500).json({message:`logout Error ${error}`})
    }
}
