import { boot } from 'quasar/wrappers';
import axios, { AxiosError, AxiosInstance } from 'axios';
import { Store } from 'vuex';
import { Router } from 'vue-router';
import { StateInterface } from 'src/store';

declare module '@vue/runtime-core' {
  interface ComponentCustomProperties {
    $axios: AxiosInstance;
  }
}

// Be careful when using SSR for cross-request state pollution
// due to creating a Singleton instance here;
// If any client changes this (global) instance, it might be a
// good idea to move this instance creation inside of the
// "export default () => {}" function below (which runs individually
// for each client)
const api = axios.create({ baseURL: process.env.API_URL });

let appStore: Store<StateInterface> | null = null;
let appRouter: Router | null = null;

// The eskart token from the user store (persisted to localStorage by vuex-persist).
const getToken = (): string => appStore?.state.user.token || '';

const authHeader = (): Record<string, string> => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Called when the API rejects our token: forget the stale user and send them to log in again.
const handleUnauthorized = () => {
  if (appStore) {
    void appStore.dispatch('user/setUser', { id: null, email: '', firstName: '', token: '' });
  }
  if (appRouter && appRouter.currentRoute.value.path !== '/login') {
    void appRouter.push('/login');
  }
};

export default boot(({ app, store, router }) => {
  appStore = store as Store<StateInterface>;
  appRouter = router;

  api.interceptors.request.use((config) => {
    if (getToken()) {
      config.headers = { ...authHeader(), ...(config.headers as Record<string, string>) };
    }
    return config;
  });

  api.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      if (error.response?.status === 401) handleUnauthorized();
      return Promise.reject(error);
    }
  );

  // for use inside Vue files (Options API) through this.$axios and this.$api

  app.config.globalProperties.$axios = axios;
  // ^ ^ ^ this will allow you to use this.$axios (for Vue Options API form)
  //       so you won't necessarily have to import axios in each vue file

  app.config.globalProperties.$api = api;
  // ^ ^ ^ this will allow you to use this.$api (for Vue Options API form)
  //       so you can easily perform requests against your app's API
});

export { api, authHeader, handleUnauthorized };
