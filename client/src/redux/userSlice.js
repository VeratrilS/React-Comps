import { createSlice } from "@reduxjs/toolkit";


const userSlice = createSlice({
    name:"user",
    initialState:{
        userData:null,
        allUsers:[],
        allcomponents:[],
        authLoaded:false
    },
    reducers:{
        setUserData:(state,action)=>{
            state.userData = action.payload
        },
         setAllUsers:(state,action)=>{
            state.allUsers = action.payload
        },
         setAllComponents:(state,action)=>{
            state.allcomponents = action.payload
        },
         setAuthLoaded:(state,action)=>{
            state.authLoaded = action.payload
        },
        
    }
})

export const {setUserData } = userSlice.actions
export const {setAllUsers } = userSlice.actions
export const {setAllComponents } = userSlice.actions
export const {setAuthLoaded } = userSlice.actions
export default userSlice.reducer