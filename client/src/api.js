import axios from 'axios';
export const apiOrigin = (import.meta.env.VITE_API_ORIGIN || (import.meta.env.DEV ? 'http://localhost:5000' : 'https://lets-play-node-server.onrender.com')).replace(/\/$/, '');
const api = axios.create({ baseURL: apiOrigin + '/api', timeout: 15000 });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});
export default api;
