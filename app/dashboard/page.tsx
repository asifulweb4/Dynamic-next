// app/dashboard/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/ui/Sidebar';
import Dashboard from '../components/Dashboard';
import SearchTab from '../components/SearchTab';
import PropertyDetail from '../components/PropertyDetail';
import PortfolioTab from '../components/PortfolioTab';
import LoadingScreen from '../components/ui/LoadingScreen';
import { properties } from '../data/properties';
import { Property } from '../types/property';

export default function DashboardPage() {
  const [currentView, setCurrentView] = useState('landing');
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { user, loading } = useAuth();
  const router = useRouter();
  
  useEffect(() => {
    // Redirect to login page if not authenticated
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  // If auth is still loading or user is not authenticated, show loading screen
  if (loading || !user) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
      </div>
    );
  }
  
  // Handle property selection
  const handleSelectProperty = (property: Property) => {
    setIsLoading(true);
    // Simulate API loading
    setTimeout(() => {
      setSelectedProperty(property);
      setCurrentView('details');
      setIsLoading(false);
    }, 800);
  };
  
  const handleBackToLanding = () => {
    setCurrentView('landing');
    setSelectedProperty(null);
  };
  
  return (
    <div className="flex min-h-screen bg-gray-100">
      <Sidebar 
        activeView={currentView} 
        setActiveView={setCurrentView} 
        userName={user.displayName || 'User'} 
        userEmail={user.email || ''} 
        userPhoto={user.photoURL}
      />
      
      <div className="flex-1 md:ml-auto">
        {isLoading && <LoadingScreen />}
        
        {!isLoading && currentView === 'landing' && (
          <Dashboard 
            properties={properties} 
            onSelectProperty={handleSelectProperty}
            onNavigateToSearch={() => setCurrentView('search')}
          />
        )}
        
        {!isLoading && currentView === 'search' && (
          <SearchTab
            onSelectProperty={handleSelectProperty}
          />
        )}
        
        {!isLoading && currentView === 'portfolio' && (
          <PortfolioTab
            onSelectProperty={handleSelectProperty}
            onNavigateToSearch={() => setCurrentView('search')}
          />
        )}
        
        {!isLoading && currentView === 'details' && selectedProperty && (
          <PropertyDetail 
            property={selectedProperty} 
            onBack={handleBackToLanding} 
          />
        )}
      </div>
    </div>
  );
}