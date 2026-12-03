import { Provider } from 'react-redux';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import ToastContainer from '@/components/common/Toast';
import ReauthDialog from '@/features/auth/components/ReauthDialog';
import AuthProvider from './AuthProvider';

/** All app-wide providers in one place. */
const AppProviders = ({ store, children }) => (
  <ErrorBoundary>
    <Provider store={store}>
      <AuthProvider>
        {children}
        <ToastContainer />
        <ReauthDialog />
      </AuthProvider>
    </Provider>
  </ErrorBoundary>
);

export default AppProviders;
