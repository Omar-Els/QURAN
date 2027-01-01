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
import Teachers from '../pages/Teachers';
import Students from '../pages/Students';
import StudentDetails from '../pages/StudentDetails';
import Schedule from '../pages/Schedule';
import Review from '../pages/Review';
import Competitions from '../pages/Competitions';
import SardProjects from '../pages/SardProjects';
import Settings from '../pages/Settings';
import Notifications from '../pages/Notifications';
import Profile from '../pages/Profile';
import Contact from '../pages/Contact';
import NotFound from '../pages/NotFound';
import { getEffectiveRole } from '../features/auth/authSlice';

// Protected route component
const ProtectedRoute = ({ children, adminOnly = false, allowedRoles = null }) => {
  const authState = useSelector((state) => state.auth);
  const { isAuthenticated } = authState;
  const effectiveRole = getEffectiveRole(authState);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && effectiveRole !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(effectiveRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Guest-only route component
const GuestRoute = ({ children }) => {
  const { isAuthenticated } = useSelector((state) => state.auth);
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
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
        path: 'teachers',
        element: (
          <ProtectedRoute allowedRoles={['admin']}>
            <Teachers />
          </ProtectedRoute>
        ),
      },
      {
        path: 'students',
        element: (
          <ProtectedRoute allowedRoles={['admin', 'teacher']}>
            <Students />
          </ProtectedRoute>
        ),
      },
      {
        path: 'students/:id',
        element: (
          <ProtectedRoute allowedRoles={['admin', 'teacher']}>
            <StudentDetails />
          </ProtectedRoute>
        ),
      },
      {
        path: 'students/edit/:id',
        element: (
          <ProtectedRoute allowedRoles={['admin', 'teacher']}>
            <StudentDetails isEditMode={true} />
          </ProtectedRoute>
        ),
      },
      {
        path: 'schedule',
        element: (
          <ProtectedRoute allowedRoles={['admin', 'teacher']}>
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
        path: 'sard-projects',
        element: (
          <ProtectedRoute allowedRoles={['admin', 'teacher']}>
            <SardProjects />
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
        element: (
          <GuestRoute>
            <Login />
          </GuestRoute>
        ),
      },
      {
        path: 'register',
        element: (
          <GuestRoute>
            <Register />
          </GuestRoute>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <NotFound />,
  },
], {
  basename: import.meta.env.BASE_URL,
});

const AppRouter = () => {
  return <RouterProvider router={router} />;
};

export default AppRouter;
