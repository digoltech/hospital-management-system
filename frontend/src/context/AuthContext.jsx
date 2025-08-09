/* eslint-disable react/prop-types */
import { createContext, useEffect, useReducer } from 'react';
import { toast } from 'react-hot-toast';

import { BASE_URL } from '../config.js';

const initialState = {
  role: null,
  token: null,
  user: null, // Added to store user profile data
  isLoading: true,
  error: null,
};

export const authContext = createContext(initialState);

const authReducer = (state, action) => {
  switch (action.type) {
    case 'LOGIN_START':
      return { ...state, isLoading: true, error: null };

    case 'LOGIN_SUCCESS':
      return {
        token: true,
        role: action.payload.role,
        user: action.payload.user, 
        isLoading: false,
        error: null,
      };

    case 'LOGOUT':
      return { token: null, role: null, user: null, isLoading: false, error: null };

    case 'REFRESH':
      return {
        token: action.payload?.token || state.token,
        role: action.payload?.role || state.role,
        user: action.payload?.user || state.user,
        isLoading: false,
        error: null,
      };

    case 'SET_ERROR':
      return { ...state, isLoading: false, error: action.payload };

    default:
      return state;
  }
};

export const AuthContextProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  useEffect(() => {
    const checkUserSession = async () => {
      if (state.token) return; // Skip if already authenticated
      dispatch({ type: 'LOGIN_START' });
      try {
        const response = await fetch(`${BASE_URL}/users/profile`, {
          method: 'GET',
          credentials: 'include',
        });

        if (!response.ok) throw new Error('Session expired or user not authenticated');

        const result = await response.json();
        const userRole = result.data?.role || result.role;
        const userName = result.data?.name || result.name;
        const userEmail = result.data?.email || result.email;
        console.log('User profile fetched:', result.data);

        if (userRole) {
          dispatch({
            type: 'REFRESH',
            payload: {
              role: userRole,
              token: true,
              user: { name: userName, email: userEmail, role: userRole },
            },
          });
        } else {
          throw new Error('Role information not found in response');
        }
      } catch (error) {
        dispatch({ type: 'SET_ERROR', payload: error.message });
        dispatch({ type: 'LOGOUT' });
        toast.error(error.message || 'Failed to authenticate user');
      }
    };

    if (!state.token) {
      checkUserSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    try {
      const response = await fetch(`${BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!response.ok) throw new Error('Logout failed');
      dispatch({ type: 'LOGOUT' });
      toast.success('Logged out successfully');
    } catch (err) {
      console.error('Error logging out:', err);
      toast.error(err.message || 'Failed to log out');
    }
  };

  return (
    <authContext.Provider
      value={{
        token: state.token,
        role: state.role,
        user: state.user,
        isLoading: state.isLoading,
        error: state.error,
        dispatch,
        handleLogout,
      }}
    >
      {children}
    </authContext.Provider>
  );
};
