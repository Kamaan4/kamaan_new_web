import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import App from './App';
import '../../css/brand-tokens.css';
import '../../css/main.css';
import '../../css/animations.css';
/* Bundled once — do not add the same Lenis CDN <link> via Helmet (breaks head DOM under StrictMode). */
import 'lenis/dist/lenis.css';
import '../../css/blog.css';
import '../../css/blog-post.css';
import '../../css/case-study.css';
import '../../css/booking.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </HelmetProvider>
  </React.StrictMode>
);
