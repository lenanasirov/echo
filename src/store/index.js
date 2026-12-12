import { configureStore } from "@reduxjs/toolkit";

import  { memoriesReducer }  from "./slices/memoriesSlice";
import { echoCyclesReducer } from "./slices/echoCyclesSlice";
import { friendsReducer } from "./slices/friendsSlice";
import { notificationsReducer } from "./slices/notificationsSlice";


export const store = configureStore({
  reducer: {
    memories: memoriesReducer,
    echoCycle: echoCyclesReducer,
    friends: friendsReducer,
    notifications: notificationsReducer
  },
});