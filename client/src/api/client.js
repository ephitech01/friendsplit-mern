import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Attach the signed-in user's token to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('jemawsplit.token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// If the token is no longer valid, clear it and let the app bounce to sign in.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('jemawsplit.token');
      window.dispatchEvent(new Event('jemawsplit:unauthorized'));
    }
    return Promise.reject(error);
  }
);

// Pull a friendly message out of an axios error.
export function apiErrorMessage(error, fallback = 'Something went wrong.') {
  return error?.response?.data?.error || error?.message || fallback;
}

export default api;
