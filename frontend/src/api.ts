import axios from 'axios';
const api = axios.create();
api.interceptors.request.use(c => { const t = localStorage.getItem('ua_token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
export default api;
