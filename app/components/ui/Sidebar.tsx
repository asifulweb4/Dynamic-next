"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/app/context/AuthContext';
import { usePortfolio } from '@/app/context/PortfolioContext';
import { 
  HomeIcon, 
  ChartBarIcon, 
  FolderIcon, 
  ClockIcon, 
  CurrencyDollarIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline';

interface SidebarProps {
  activeView: string;
  setActiveView: (view: string) => void;
  userName: string;
  userEmail: string;
  userPhoto: string | null;
}

export default function Sidebar({ 
  activeView, 
  setActiveView, 
  userName, 
  userEmail, 
  userPhoto 
}: SidebarProps) {
  const [isMobileView, setIsMobileView] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { logout } = useAuth();
  const { portfolio } = usePortfolio();

  // Check for mobile view on component mount and window resize
  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobileView(window.innerWidth < 768);
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };

    // Set initial state
    checkScreenSize();

    // Add event listener for window resize
    window.addEventListener('resize', checkScreenSize);

    // Cleanup event listener on component unmount
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleMenuItemClick = (view: string) => {
    setActiveView(view);
    if (isMobileView) {
      setIsSidebarOpen(false);
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  return (
    <>
      {/* Mobile menu toggle button */}
      {isMobileView && (
        <button 
          onClick={toggleSidebar}
          className="fixed top-4 left-4 z-50 p-2 bg-white rounded-md shadow-md"
          aria-label={isSidebarOpen ? "Close menu" : "Open menu"}
        >
          {isSidebarOpen ? (
            <XMarkIcon className="h-6 w-6 text-blue-600" />
          ) : (
            <Bars3Icon className="h-6 w-6 text-blue-600" />
          )}
        </button>
      )}

      {/* Sidebar */}
      <div 
        className={`${
          isMobileView 
            ? 'fixed inset-y-0 left-0 z-40 transition-transform duration-300 transform ' + 
              (isSidebarOpen ? 'translate-x-0' : '-translate-x-full')
            : 'relative'
        } w-64 bg-white shadow-md h-screen flex flex-col`}
      >
        <div className="p-4">
          <div className="flex items-center mb-6">
            <div className="w-10 h-10 bg-blue-100 rounded p-2 flex items-center justify-center mr-2">
              <HomeIcon className="h-6 w-6 text-blue-600" />
            </div>
            <span className="text-xl font-bold text-blue-800">PropInvest</span>
          </div>
          
          {/* User profile section */}
          <div className="flex items-center mb-6 p-2 bg-gray-50 rounded-lg">
            {userPhoto ? (
              <img 
                src={userPhoto} 
                alt={userName}
                className="w-10 h-10 rounded-full mr-3 object-cover"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center mr-3">
                {userName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="overflow-hidden">
              <p className="font-medium text-gray-800 truncate">{userName}</p>
              <p className="text-xs text-gray-500 truncate">{userEmail}</p>
            </div>
          </div>
        </div>
        
        <nav className="flex-grow px-4">
          <ul className="space-y-2">
            <li>
              <button 
                onClick={() => handleMenuItemClick('landing')}
                className={`w-full flex items-center px-4 py-2 rounded-lg ${
                  activeView === 'landing' 
                    ? 'text-blue-600 bg-blue-50' 
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <ChartBarIcon className="h-5 w-5 mr-3" />
                Dashboard
              </button>
            </li>
            <li>
              <button 
                onClick={() => handleMenuItemClick('search')}
                className={`w-full flex items-center px-4 py-2 rounded-lg ${
                  activeView === 'search' 
                    ? 'text-blue-600 bg-blue-50' 
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <MagnifyingGlassIcon className="h-5 w-5 mr-3" />
                Search
              </button>
            </li>
            <li>
              <button 
                onClick={() => handleMenuItemClick('portfolio')}
                className={`w-full flex items-center px-4 py-2 rounded-lg ${
                  activeView === 'portfolio' 
                    ? 'text-blue-600 bg-blue-50' 
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <FolderIcon className="h-5 w-5 mr-3" />
                Portfolio
                {portfolio.length > 0 && (
                  <span className="ml-auto bg-blue-100 text-blue-800 text-xs font-semibold px-2 py-0.5 rounded-full">
                    {portfolio.length}
                  </span>
                )}
              </button>
            </li>
          </ul>
        </nav>
        
        <div className="p-4 mt-auto border-t border-gray-200">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5 mr-3" />
            Sign Out
          </button>
          
          <div className="text-center text-xs text-gray-500 mt-4">
            <Link href="#" className="text-blue-600">Help Center</Link>
          </div>
        </div>
      </div>

      {/* Overlay for mobile when sidebar is open */}
      {isMobileView && isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-30"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
}
