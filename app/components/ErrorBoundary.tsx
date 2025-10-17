'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ExclamationTriangleIcon, ArrowPathIcon, HomeIcon } from '@heroicons/react/24/outline';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  showDetails?: boolean;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  retryCount: number;
  isRetrying: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  private retryTimeoutId: NodeJS.Timeout | null = null;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      retryCount: 0,
      isRetrying: false
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error boundary caught an error:', error, errorInfo);
    
    this.setState({
      error,
      errorInfo
    });

    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // Report to error tracking service in production
    if (process.env.NODE_ENV === 'production') {
      this.reportError(error, errorInfo);
    }
  }

  componentWillUnmount() {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
    }
  }

  private reportError = (error: Error, errorInfo: ErrorInfo) => {
    // In a real application, you would send this to an error tracking service
    // like Sentry, LogRocket, or Bugsnag
    const errorReport = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      userId: this.getUserId(), // You would implement this
      sessionId: this.getSessionId() // You would implement this
    };

    // Example: Send to error tracking service
    // errorTrackingService.captureException(error, errorReport);
    
    console.log('Error report:', errorReport);
  };

  private getUserId = (): string | null => {
    // Implementation would depend on your auth system
    return null;
  };

  private getSessionId = (): string | null => {
    // Implementation would depend on your session management
    return sessionStorage.getItem('sessionId');
  };

  private handleRetry = () => {
    const { retryCount } = this.state;
    
    if (retryCount >= 3) {
      // Max retries reached, don't retry anymore
      return;
    }

    this.setState({ isRetrying: true });

    // Exponential backoff: 1s, 2s, 4s
    const delay = Math.pow(2, retryCount) * 1000;

    this.retryTimeoutId = setTimeout(() => {
      this.setState({
        hasError: false,
        error: undefined,
        errorInfo: undefined,
        retryCount: retryCount + 1,
        isRetrying: false
      });
    }, delay);
  };

  private handleReset = () => {
    this.setState({
      hasError: false,
      error: undefined,
      errorInfo: undefined,
      retryCount: 0,
      isRetrying: false
    });
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  private getErrorSeverity = (error: Error): 'low' | 'medium' | 'high' => {
    const errorMessage = error.message.toLowerCase();
    
    // High severity errors
    if (errorMessage.includes('network') || 
        errorMessage.includes('fetch') || 
        errorMessage.includes('timeout')) {
      return 'high';
    }
    
    // Medium severity errors
    if (errorMessage.includes('render') || 
        errorMessage.includes('component') || 
        errorMessage.includes('props')) {
      return 'medium';
    }
    
    // Default to low severity
    return 'low';
  };

  private getRecoveryInstructions = (error: Error): string[] => {
    const errorMessage = error.message.toLowerCase();
    const instructions: string[] = [];

    if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
      instructions.push('Check your internet connection');
      instructions.push('Try refreshing the page');
      instructions.push('Contact support if the problem persists');
    } else if (errorMessage.includes('render') || errorMessage.includes('component')) {
      instructions.push('Try navigating to a different page');
      instructions.push('Clear your browser cache');
      instructions.push('Update your browser to the latest version');
    } else {
      instructions.push('Try refreshing the page');
      instructions.push('Navigate back to the home page');
      instructions.push('Contact support if you continue to see this error');
    }

    return instructions;
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const { error, errorInfo, retryCount, isRetrying } = this.state;
      const severity = error ? this.getErrorSeverity(error) : 'low';
      const recoveryInstructions = error ? this.getRecoveryInstructions(error) : [];
      const canRetry = retryCount < 3;

      return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
          <div className="sm:mx-auto sm:w-full sm:max-w-md">
            <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
              <div className="text-center">
                <ExclamationTriangleIcon 
                  className={`mx-auto h-12 w-12 ${
                    severity === 'high' ? 'text-red-600' :
                    severity === 'medium' ? 'text-yellow-600' : 
                    'text-orange-600'
                  }`} 
                />
                <h2 className="mt-4 text-lg font-medium text-gray-900">
                  Something went wrong
                </h2>
                <p className="mt-2 text-sm text-gray-600">
                  We encountered an unexpected error. Don't worry, we're here to help you get back on track.
                </p>
              </div>

              {/* Error Details (Development/Debug Mode) */}
              {(process.env.NODE_ENV === 'development' || this.props.showDetails) && error && (
                <div className="mt-6">
                  <details className="group">
                    <summary className="cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900">
                      Error Details
                    </summary>
                    <div className="mt-2 p-3 bg-gray-100 rounded-md">
                      <p className="text-xs font-mono text-red-600 mb-2">
                        {error.name}: {error.message}
                      </p>
                      {error.stack && (
                        <pre className="text-xs text-gray-600 overflow-auto max-h-32">
                          {error.stack}
                        </pre>
                      )}
                      {errorInfo && (
                        <pre className="text-xs text-gray-600 overflow-auto max-h-32 mt-2">
                          {errorInfo.componentStack}
                        </pre>
                      )}
                    </div>
                  </details>
                </div>
              )}

              {/* Recovery Instructions */}
              <div className="mt-6">
                <h3 className="text-sm font-medium text-gray-900 mb-3">
                  What you can do:
                </h3>
                <ul className="text-sm text-gray-600 space-y-2">
                  {recoveryInstructions.map((instruction, index) => (
                    <li key={index} className="flex items-start">
                      <span className="flex-shrink-0 w-1.5 h-1.5 bg-gray-400 rounded-full mt-2 mr-3" />
                      {instruction}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 space-y-3">
                {canRetry && (
                  <button
                    onClick={this.handleRetry}
                    disabled={isRetrying}
                    className="w-full flex justify-center items-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isRetrying ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                        Retrying...
                      </>
                    ) : (
                      <>
                        <ArrowPathIcon className="w-4 h-4 mr-2" />
                        Try Again {retryCount > 0 && `(${3 - retryCount} attempts left)`}
                      </>
                    )}
                  </button>
                )}
                
                <button
                  onClick={this.handleReset}
                  className="w-full flex justify-center items-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <ArrowPathIcon className="w-4 h-4 mr-2" />
                  Reset Component
                </button>
                
                <button
                  onClick={this.handleGoHome}
                  className="w-full flex justify-center items-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <HomeIcon className="w-4 h-4 mr-2" />
                  Go to Home
                </button>
              </div>

              {/* Error ID for Support */}
              <div className="mt-6 pt-4 border-t border-gray-200">
                <p className="text-xs text-gray-500 text-center">
                  Error ID: {error?.name}-{Date.now().toString(36)}
                  <br />
                  Time: {new Date().toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Higher-order component for easier usage
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  errorBoundaryProps?: Omit<Props, 'children'>
) {
  const WrappedComponent = (props: P) => (
    <ErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </ErrorBoundary>
  );

  WrappedComponent.displayName = `withErrorBoundary(${Component.displayName || Component.name})`;
  
  return WrappedComponent;
}

// Hook for error reporting in functional components
export function useErrorHandler() {
  const reportError = (error: Error, context?: string) => {
    console.error('Manual error report:', error, context);
    
    if (process.env.NODE_ENV === 'production') {
      // Report to error tracking service
      // errorTrackingService.captureException(error, { context });
    }
  };

  return { reportError };
}

export default ErrorBoundary;
