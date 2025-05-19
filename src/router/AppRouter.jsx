import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';

// Layouts
import MainLayout from '../components/layouts/MainLayout';
import AuthLayout from '../components/layouts/AuthLayout';

// Pages
import Home from '../pages/Home';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Dashboard from '../pages/Dashboard';
import Students from '../pages/Students';
import StudentDetails from '../pages/StudentDetails';
import Schedule from '../pages/Schedule';
import Review from '../pages/Review';
import Competitions from '../pages/Competitions';
import Settings from '../pages/Settings';
import Notifications from '../pages/Notifications';
import Profile from '../pages/Profile';
import Contact from '../pages/Contact';
import NotFound from '../pages/NotFound';

const AppRouter = () => {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  // Protected route component
  const ProtectedRoute = ({ children, adminOnly = false }) => {
    console.log('ProtectedRoute check - isAuthenticated:', isAuthenticated);
    console.log('ProtectedRoute check - user:', user);

    if (!isAuthenticated) {
      console.log('Not authenticated, redirecting to login');
      return <Navigate to="/login" replace />;
    }

    if (adminOnly && user?.role !== 'admin') {
      console.log('Not admin, redirecting to dashboard');
      return <Navigate to="/dashboard" replace />;
    }

    console.log('Access granted to protected route');
    return children;
  };

  const router = createBrowserRouter([
    {
      path: '/',
      element: <MainLayout />,
      children: [
        {
          index: true,
          element: <Home />,
        },
        {
          path: 'dashboard',
          element: (
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          ),
        },
        {
          path: 'students',
          element: (
            <ProtectedRoute>
              <Students />
            </ProtectedRoute>
          ),
        },
        {
          path: 'students/:id',
          element: (
            <ProtectedRoute>
              <StudentDetails />
            </ProtectedRoute>
          ),
        },
        {
          path: 'students/edit/:id',
          element: (
            <ProtectedRoute>
              <StudentDetails isEditMode={true} />
            </ProtectedRoute>
          ),
        },
        {
          path: 'schedule',
          element: (
            <ProtectedRoute>
              <Schedule />
            </ProtectedRoute>
          ),
        },
        {
          path: 'review',
          element: (
            <ProtectedRoute>
              <Review />
            </ProtectedRoute>
          ),
        },
        {
          path: 'competitions',
          element: (
            <ProtectedRoute>
              <Competitions />
            </ProtectedRoute>
          ),
        },
        {
          path: 'settings',
          element: (
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          ),
        },
        {
          path: 'notifications',
          element: (
            <ProtectedRoute>
              <Notifications />
            </ProtectedRoute>
          ),
        },
        {
          path: 'profile',
          element: (
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          ),
        },
        {
          path: 'contact',
          element: <Contact />,
        },
      ],
    },
    {
      path: '/',
      element: <AuthLayout />,
      children: [
        {
          path: 'login',
          element: isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />,
        },
        {
          path: 'register',
          element: isAuthenticated ? <Navigate to="/dashboard" replace /> : <Register />,
        },
      ],
    },
    {
      path: '*',
      element: <NotFound />,
    },
  ]);

  return <RouterProvider router={router} />;
};

export default AppRouter;
