import { useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FaEnvelope, FaEye, FaEyeSlash, FaLock, FaUserCircle } from 'react-icons/fa';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import HashLoader from 'react-spinners/HashLoader';

import { Button } from '../../components/UI/Button.jsx';
import { BASE_URL } from '../../config.js';
import { authContext } from '../../context/AuthContext.jsx';

const Login = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const { dispatch, token, role, isLoading } = useContext(authContext);
  const location = useLocation();
  const redirectToDashboard = (role) => {
    const rolePaths = {
      doctor: '/doctor/dashboard/home',
      admin: '/admin/dashboard/home',
      receptionist: '/receptionist/dashboard/home',
      pharmacist: '/pharmacist/dashboard/home',
      labtechnician: '/lab-technician/dashboard/home',
    };

    const redirectPath = rolePaths[role] || '/';
    navigate(redirectPath, { replace: true });
  };

  useEffect(() => {
    if (!isLoading && token && role) {
      const currentPath = location.pathname;
      if (currentPath.startsWith('/auth')) {
        redirectToDashboard(role);
      }
    }
  }, [isLoading, token, role]);

  const handleInputChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const submitHandler = async (event) => {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    
    try {
      dispatch({ type: 'LOGIN_START' });
      const res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
        credentials: 'include',
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        toast.error(errorData.message || 'Login failed');
        throw new Error(errorData.message || 'Login failed');
      }

      const data = await res.json();

      // Extract token from response if available
      const authToken = data.token || data.data?.token;
      const userRole = data.data?.role || data.role;

      if (!authToken && !userRole) {
        throw new Error('No token or role information found in response');
      }

      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: { role: userRole, token },
      });

      toast.success('Login successful!');
      setTimeout(() => redirectToDashboard(userRole), 2000);
    } catch (err) {
      toast.error(err.message || 'Login failed');
      dispatch({ type: 'LOGOUT' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 px-4 py-12 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-b from-blue-300 to-indigo-400 rounded-full filter blur-3xl transform translate-x-1/2 -translate-y-1/2 opacity-20 animate-pulse"></div>
        <div
          className="absolute bottom-0 left-0 w-96 h-96 bg-gradient-to-t from-purple-300 to-indigo-400 rounded-full filter blur-3xl transform -translate-x-1/2 translate-y-1/2 opacity-20 animate-pulse"
          style={{ animationDelay: '2s' }}
        ></div>

        <div
          className="absolute top-1/3 left-1/4 w-72 h-72 bg-gradient-to-tr from-indigo-200 to-blue-300 rounded-full filter blur-3xl opacity-10 animate-pulse"
          style={{ animationDelay: '1s' }}
        ></div>
        <div
          className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-gradient-to-bl from-purple-200 to-indigo-300 rounded-full filter blur-3xl opacity-10 animate-pulse"
          style={{ animationDelay: '3s' }}
        ></div>

        <div className="absolute top-0 left-1/3 w-1/3 h-screen bg-gradient-to-b from-white/30 to-transparent opacity-20 transform -rotate-15"></div>
        <div className="absolute top-0 right-1/4 w-1/4 h-screen bg-gradient-to-b from-white/20 to-transparent opacity-10 transform rotate-15"></div>

        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage:
              'linear-gradient(0deg, transparent 24%, rgba(255, 255, 255, .3) 25%, rgba(255, 255, 255, .3) 26%, transparent 27%, transparent 74%, rgba(255, 255, 255, .3) 75%, rgba(255, 255, 255, .3) 76%, transparent 77%, transparent), linear-gradient(90deg, transparent 24%, rgba(255, 255, 255, .3) 25%, rgba(255, 255, 255, .3) 26%, transparent 27%, transparent 74%, rgba(255, 255, 255, .3) 75%, rgba(255, 255, 255, .3) 76%, transparent 77%, transparent)',
            backgroundSize: '50px 50px',
          }}
        ></div>
      </div>

      <div className="max-w-md w-full relative z-10">
        <div className="bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl overflow-hidden border border-gray-100">
          <div className="bg-gradient-to-r from-primaryColor/10 to-primaryColor/20 px-8 py-6">
            <div className="flex justify-center mb-4">
              <div className="bg-gradient-to-br from-primaryColor to-primaryColor/70 rounded-full p-3 shadow-md">
                <FaUserCircle className="w-12 h-12 text-white" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-center text-gray-800">Welcome Back</h2>
            <p className="text-center text-gray-600 mt-2 text-sm">Please sign in to your account</p>
          </div>

          <div className="p-8">
            <form onSubmit={submitHandler} className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 block">Email Address</label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <FaEnvelope className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    autoFocus
                    className="block w-full pl-11 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-primaryColor focus:outline-none transition-colors text-gray-900 placeholder:text-gray-500"
                    placeholder="Enter your email"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 block">Password</label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <FaLock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    required
                    className="block w-full pl-11 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-primaryColor focus:outline-none transition-colors text-gray-900 placeholder:text-gray-500"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-3 flex items-center text-gray-500"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <FaEyeSlash className="w-5 h-5" />
                    ) : (
                      <FaEye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <Link
                  to="/auth/forgot-password"
                  className="text-sm text-primaryColor hover:text-primaryColor/80 font-medium transition-colors"
                >
                  Forgot password?
                </Link>
                <Link
                  to="/auth/login-with-otp"
                  className="text-sm text-primaryColor hover:text-primaryColor/80 font-medium transition-colors"
                >
                  Login with OTP
                </Link>
              </div>
              <Button
                type="submit"
                title={loading ? <HashLoader size={20} color="#fff" /> : 'Login'}
                variant="primary"
                className="w-full"
                disabled={loading}
              />
            </form>
          </div>
        </div>

        <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 w-4/5 h-16 bg-indigo-300/20 filter blur-xl rounded-full"></div>
      </div>
    </section>
  );
};

export default Login;
