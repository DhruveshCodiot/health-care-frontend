import { useEffect } from 'react';
import { APP_CONFIG } from '@/config/app.config';

export const useDocumentTitle = (title) => {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} · ${APP_CONFIG.shortName}` : APP_CONFIG.name;
    return () => {
      document.title = previous;
    };
  }, [title]);
};
