import axios from 'axios';

const AUTH_TOKEN_LS = 'cinema_auth_token';

const client = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

client.interceptors.request.use((config) => {
  const t = localStorage.getItem(AUTH_TOKEN_LS);
  if (t) {
    config.headers.Authorization = `Bearer ${t}`;
  }
  return config;
});

client.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err.response?.status;
    if (status === 401) {
      localStorage.removeItem(AUTH_TOKEN_LS);
      const p = window.location.pathname;
      if (p.startsWith('/login') || p.startsWith('/register')) {
        return Promise.reject(err);
      }
      const q = encodeURIComponent(p + window.location.search);
      window.location.href = `/login?redirect=${q}`;
    }
    return Promise.reject(err);
  },
);

export default client;
