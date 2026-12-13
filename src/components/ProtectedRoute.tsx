import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] text-slate-600 text-sm">
        Loading GramSeva AI...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/register" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const home = user.role === 'admin' ? '/admin' : user.role === 'staff' ? '/staff' : '/';
    return <Navigate to={home} replace />;
  }

  return <>{children}</>;
}

export function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] text-slate-600 text-sm">
        Loading GramSeva AI...
      </div>
    );
  }

  if (user) {
    const home = user.role === 'admin' ? '/admin' : user.role === 'staff' ? '/staff' : '/';
    return <Navigate to={home} replace />;
  }

  return <>{children}</>;
}
