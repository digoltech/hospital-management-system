/* eslint-disable unused-imports/no-unused-vars */
/* eslint-disable no-unused-vars */
import { useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';

import { authContext } from '../../../context/AuthContext';
import { Button } from '../../UI/Button';
import BreadcrumbNavigation from './Components/BreadcrumbNavigation';
import ContextualInfoCard from './Components/ContextualInfoCard';
import ProfileDropdown from './Components/ProfileDropdown';
import SearchBar from './Components/SearchBar';

const Header = () => {
  const { role, token, user, isLoading, handleLogout } = useContext(authContext);
  console.log(user)
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [quickActions, setQuickActions] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();
  const notificationRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const [showSearchResults, setShowSearchResults] = useState(false);

  // Dynamic recent sections based on user activity
  useEffect(() => {
    const generateQuickActions = () => {
      const defaultActions = [
        {
          id: 1,
          title: 'Dashboard',
          icon: (
            <svg
              className="text-blue-500 w-3 h-3 sm:w-4 sm:h-4"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M10 2a8 8 0 00-8 8v6a2 2 0 002 2h12a2 2 0 002-2v-6a8 8 0 00-8-8zm0 12a4 4 0 110-8 4 4 0 010 8z" />
            </svg>
          ),
          path: `/${role}/dashboard/home`,
        },
        {
          id: 2,
          title: 'Issues',
          icon: (
            <svg
              className="text-purple-500 w-3 h-3 sm:w-4 sm:h-4"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M5 3a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V5a2 2 0 00-2-2H5zm4 12a3 3 0 110-6 3 3 0 010 6z" />
            </svg>
          ),
          path: `/${role}/dashboard/issues`,
        },
      ];
      setQuickActions([...defaultActions]);
    };

    if (role) {
      generateQuickActions();
    }
  }, [role]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !token) {
      navigate('/auth/login');
    }
  }, [token, isLoading, navigate]);

  // Search functionality
  const handleSearchFocus = () => {
    if (searchQuery.length > 0) setShowSearchResults(true);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setShowSearchResults(e.target.value.length > 0);
  };

  const handleSearchResultClick = (path) => {
    navigate(path);
    setShowSearchResults(false);
    setSearchQuery('');
  };

  const handleProfile = () => {
    navigate(`/${role}/dashboard/profile`);
    setShowProfileMenu(false);
  };

  const handleSettings = () => {
    navigate(`/${role}/dashboard/settings`);
    setShowProfileMenu(false);
  };

  const handleMarkAllRead = () => {
    toast.success('All notifications marked as read');
    setShowNotifications(false);
  };

  const handleViewAllNotifications = () => {
    navigate(`/${role}/dashboard/notifications`);
    setShowNotifications(false);
  };

  const handleLogoutClick = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    toast.promise(
      new Promise((resolve) => {
        setTimeout(() => {
          handleLogout();
          navigate('/auth/login');
          resolve('Logout successful');
        }, 1500);
      }),
      {
        loading: 'Logging out...',
        success: 'See you soon!',
        error: 'Logout failed',
      }
    );
    setShowLogoutModal(false);
  };

  const notifications = [
    { id: 1, text: 'New message from John', time: '5m ago', unread: true },
    { id: 2, text: 'Your report is ready', time: '1h ago', unread: true },
    { id: 3, text: 'Meeting in 30 minutes', time: '2h ago', unread: false },
  ];

  const searchResults = [
    { id: 1, title: 'Dashboard Overview', path: `/${role}/dashboard` },
    { id: 2, title: 'Recent Reports', path: `/${role}/dashboard/reports` },
    { id: 3, title: 'User Management', path: `/${role}/dashboard/users` },
  ];

  return (
    <>
      <header className="bg-white shadow-md px-4 sm:px-6 py-2 sm:py-3 border-b border-gray-200">
        <div className="max-w-full mx-0.5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-2 space-y-2 sm:space-y-0">
            <div className="flex items-center justify-between w-full sm:w-2/3">
              <ContextualInfoCard userData={user} />
              <div className="flex items-center sm:space-x-3 sm:hidden">
                <ProfileDropdown
                  userData={user}
                  role={role}
                  showProfileMenu={showProfileMenu}
                  setShowProfileMenu={setShowProfileMenu}
                  quickActions={quickActions}
                  handleSearchResultClick={handleSearchResultClick}
                  handleProfile={handleProfile}
                  handleSettings={handleSettings}
                  handleLogoutClick={handleLogoutClick}
                  profileRef={profileRef}
                />
              </div>
            </div>
            <SearchBar
              searchQuery={searchQuery}
              handleSearchChange={handleSearchChange}
              handleSearchFocus={handleSearchFocus}
              showSearchResults={showSearchResults}
              searchResults={searchResults}
              quickActions={quickActions}
              handleSearchResultClick={handleSearchResultClick}
              searchRef={searchRef}
            />
            <div className="hidden sm:flex items-center space-x-2 sm:space-x-3">
              <ProfileDropdown
                userData={user}
                role={role}
                showProfileMenu={showProfileMenu}
                setShowProfileMenu={setShowProfileMenu}
                quickActions={quickActions}
                handleSearchResultClick={handleSearchResultClick}
                handleProfile={handleProfile}
                handleSettings={handleSettings}
                handleLogoutClick={handleLogoutClick}
                profileRef={profileRef}
              />
            </div>
          </div>
          <BreadcrumbNavigation role={role} location={location} navigate={navigate} />
        </div>
      </header>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-md p-6 w-full max-w-md shadow-md">
            <h2 className="text-lg font-bold text-gray-800 mb-4">Confirm Logout</h2>
            <p className="text-gray-700 mb-6">Are you sure you want to log out?</p>
            <div className="flex justify-end gap-3">
              <Button title="Cancel" onClick={() => setShowLogoutModal(false)} variant="outline" />
              <Button title="Logout" onClick={confirmLogout} variant="danger" />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
