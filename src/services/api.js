import axios from "axios";

import { getApiBaseUrl } from "../utils/apiBaseUrl";

const api = axios.create({
    baseURL: getApiBaseUrl(
        typeof window === "undefined" ? undefined : window.location.hostname,
        import.meta.env.VITE_API_URL
    ),
    withCredentials: true
});

export default api;
