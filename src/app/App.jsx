import { useMemo } from 'react';
import { RouterProvider } from 'react-router-dom';
import { PageLoader } from '@/components/common/Spinner';
import { createAppRouter } from './router';

const App = () => {
  const router = useMemo(() => createAppRouter(), []);
  return (
    <RouterProvider
      router={router}
      fallbackElement={<PageLoader fullScreen />}
      future={{ v7_startTransition: true }}
    />
  );
};

export default App;
