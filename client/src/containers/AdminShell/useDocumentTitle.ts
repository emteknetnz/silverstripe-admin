import { useEffect } from 'react';

/** Sets the browser title while the screen shows */
export const useDocumentTitle = (title: string) => {
  useEffect(() => {
    document.title = title;
  }, [title]);
};
