import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import LiveAdPopup from './components/LiveAdPopup';
import RouteFallback from './components/RouteFallback';

/*
 * Home ships in the first bundle because it is what most people land on.
 * Everything else is fetched when it is first visited, which keeps the
 * initial download small — the admin panel and the live studio alone are
 * a large share of the code and almost nobody loads them.
 */
const Programs     = lazy(() => import('./pages/Programs'));
const RadioLive    = lazy(() => import('./pages/RadioLive'));
const LiveViewer   = lazy(() => import('./pages/LiveViewer'));
const Podcast      = lazy(() => import('./pages/Podcast'));
const Testimonies  = lazy(() => import('./pages/Testimonies'));
const Media        = lazy(() => import('./pages/Media'));
const About        = lazy(() => import('./pages/About'));
const Blog         = lazy(() => import('./pages/Blog'));
const BlogPost     = lazy(() => import('./pages/BlogPost'));
const AdminPanel   = lazy(() => import('./components/AdminPanel'));
const ConfirmEmail = lazy(() => import('./pages/ConfirmEmail'));
const NotFound     = lazy(() => import('./pages/NotFound'));

/**
 * Routing a SPA leaves you wherever the last page was scrolled to, so every
 * navigation starts at the top — unless the link carries a hash, in which
 * case we scroll to that section once it has rendered.
 */
const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    // The target may belong to a route that is still being fetched.
    let tries = 0;
    const find = () => {
      const el = document.getElementById(hash.slice(1));
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (tries++ < 20) window.setTimeout(find, 100);
    };
    find();
  }, [pathname, hash]);

  return null;
};

const AppContent = () => {
  const location = useLocation();
  const isAdmin =
    location.pathname.startsWith('/admin') || location.pathname.startsWith('/auth');

  return (
    <div className="min-h-screen bg-white">
      <ScrollToTop />
      {!isAdmin && <Header />}
      {!isAdmin && <LiveAdPopup />}
      <main className={!isAdmin ? 'pt-16 lg:pt-20' : ''}>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/programs" element={<Programs />} />
            <Route path="/radio" element={<RadioLive />} />
            <Route path="/live" element={<LiveViewer />} />
            <Route path="/podcast" element={<Podcast />} />
            <Route path="/podcast/:slug" element={<Podcast />} />
            <Route path="/testimonies" element={<Testimonies />} />
            <Route path="/media" element={<Media />} />
            <Route path="/about" element={<About />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:id" element={<BlogPost />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="/auth/confirm" element={<ConfirmEmail />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!isAdmin && <Footer />}
    </div>
  );
};

const App = () => (
  <Router>
    <AppContent />
  </Router>
);

export default App;
