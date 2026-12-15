import axios from 'axios';

export const TOKEN_KEY = 'pizza_token';

const api = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || ''}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired/invalid session anywhere logs the user out via an event the AuthContext listens to.
api.interceptors.response.use(
  (r) => r,
  (error) => {
    const url = error.config?.url || '';
    const isLoginCall = url.includes('/login');
    if (error.response?.status === 401 && !isLoginCall) window.dispatchEvent(new Event('auth:expired'));
    return Promise.reject(error);
  }
);

export const errMsg = (e, fallback = 'Something went wrong') => e?.response?.data?.message || fallback;

export default api;
