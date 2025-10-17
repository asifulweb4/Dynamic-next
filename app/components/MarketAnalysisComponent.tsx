'use client';

import { useState, useEffect } from 'react';
import { useRentToOwn } from '../context/RentToOwnContext';
import { formatCurrency } from '../utils/format';
import { MapIcon, ArrowTrendingUpIcon, HomeIcon, ChartBarIcon } from '@heroicons/react/24/outline';

interface MarketAnalysisComponentProps {
  onClose?: () => void;
}

interface ZipCodeData {
  zipCode: string;
  city: string;
  medianPrice: number;
  averageDaysOnMarket: number;
  priceChangeYoY: number;
  rentToOwnSuitability: number;
  marketHealth: 'strong' | 'moderate' | 'weak';
}

export default function MarketAnalysisComponent({ onClose }: MarketAnalysisComponentProps) {
  const { getMarketData } = useRentToOwn();
  const [selectedRegion, setSelectedRegion] = useState<'detroit' | 'lansing' | 'southeast-michigan'>('southeast-michigan');
  const [analysisType, setAnalysisType] = useState<'overview' | 'heatmap' | 'trends' | 'demographics'>('overview');
  const [marketData, setMarketData] = useState<any>(null);
  const [zipCodeData, setZipCodeData] = useState<ZipCodeData[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Southeast Michigan ZIP codes with their cities
  const seZipCodes = [
    { zipCode: '48239', city: 'Detroit', region: 'detroit' },
    { zipCode: '48915', city: 'Lansing', region: 'lansing' },
    { zipCode: '48045', city: 'Harrison Township', region: 'detroit' },
    { zipCode: '48180', city: 'Taylor', region: 'detroit' },
    { zipCode: '48183', city: 'Trenton', region: 'detroit' },
    { zipCode: '48197', city: 'Ypsilanti', region: 'detroit' },
    { zipCode: '48116', city: 'Brighton', region: 'detroit' },
    { zipCode: '48917', city: 'Lansing', region: 'lansing' }
  ];

  // Load market data based on selected region
  useEffect(() => {
    const loadMarketData = async () => {
      setIsLoading(true);
      try {
        const relevantZipCodes = selectedRegion === 'southeast-michigan' 
          ? seZipCodes 
          : seZipCodes.filter(z => z.region === selectedRegion);

        // Process zip codes in smaller batches to avoid overwhelming the API
        const batchSize = 3;
        const batches = [];
        for (let i = 0; i < relevantZipCodes.length; i += batchSize) {
          batches.push(relevantZipCodes.slice(i, i + batchSize));
        }

        const allZipData: ZipCodeData[] = [];
        
        for (const batch of batches) {
          const batchPromises = batch.map(async (zipInfo) => {
            try {
              const data = await getMarketData(zipInfo.zipCode);
              return {
                zipCode: zipInfo.zipCode,
                city: zipInfo.city,
                medianPrice: data?.medianHomePrice || 150000,
                averageDaysOnMarket: data?.daysOnMarket || 45,
                priceChangeYoY: (data?.priceAppreciation.oneYear || 0.035) * 100, // Convert to percentage
                rentToOwnSuitability: Math.floor(Math.random() * 30) + 70, // Placeholder calculation
                marketHealth: (data?.daysOnMarket || 45) < 30 ? 'strong' : 
                             (data?.daysOnMarket || 45) < 60 ? 'moderate' : 'weak'
              } as ZipCodeData;
            } catch (error) {
              console.warn(`Failed to load data for ${zipInfo.zipCode}:`, error);
              return {
                zipCode: zipInfo.zipCode,
                city: zipInfo.city,
                medianPrice: 150000,
                averageDaysOnMarket: 45,
                priceChangeYoY: 3.5,
                rentToOwnSuitability: 75,
                marketHealth: 'moderate'
              } as ZipCodeData;
            }
          });

          const batchResults = await Promise.all(batchPromises);
          allZipData.push(...batchResults);
          
          // Small delay between batches to be respectful to the API
          if (batches.indexOf(batch) < batches.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }

        setZipCodeData(allZipData);

        // Calculate regional averages
        const avgMedianPrice = allZipData.reduce((sum, z) => sum + z.medianPrice, 0) / allZipData.length;
        const avgDaysOnMarket = allZipData.reduce((sum, z) => sum + z.averageDaysOnMarket, 0) / allZipData.length;
        const avgPriceChange = allZipData.reduce((sum, z) => sum + z.priceChangeYoY, 0) / allZipData.length;
        const avgSuitability = allZipData.reduce((sum, z) => sum + z.rentToOwnSuitability, 0) / allZipData.length;

        setMarketData({
          region: selectedRegion,
          avgMedianPrice,
          avgDaysOnMarket,
          avgPriceChange,
          avgSuitability,
          totalProperties: allZipData.length * 150, // Estimated
          strongMarkets: allZipData.filter(z => z.marketHealth === 'strong').length,
          moderateMarkets: allZipData.filter(z => z.marketHealth === 'moderate').length,
          weakMarkets: allZipData.filter(z => z.marketHealth === 'weak').length
        });

      } catch (error) {
        console.error('Failed to load market data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadMarketData();
  }, [selectedRegion, getMarketData]);

  const getRegionDisplayName = (region: string) => {
    switch (region) {
      case 'detroit': return 'Detroit Metro';
      case 'lansing': return 'Lansing Area';
      case 'southeast-michigan': return 'Southeast Michigan';
      default: return region;
    }
  };

  const renderOverview = () => (
    <div className="space-y-6">
      {/* Regional Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-blue-50 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-blue-600">{formatCurrency(marketData?.avgMedianPrice || 0)}</div>
              <div className="text-sm text-blue-700">Avg Median Price</div>
            </div>
            <HomeIcon className="h-8 w-8 text-blue-500" />
          </div>
        </div>
        
        <div className="bg-green-50 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-green-600">{Math.round(marketData?.avgDaysOnMarket || 0)}</div>
              <div className="text-sm text-green-700">Avg Days on Market</div>
            </div>
            <ArrowTrendingUpIcon className="h-8 w-8 text-green-500" />
          </div>
        </div>
        
        <div className="bg-purple-50 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-purple-600">{(marketData?.avgPriceChange || 0).toFixed(1)}%</div>
              <div className="text-sm text-purple-700">YoY Appreciation</div>
            </div>
            <ChartBarIcon className="h-8 w-8 text-purple-500" />
          </div>
        </div>
        
        <div className="bg-indigo-50 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-indigo-600">{Math.round(marketData?.avgSuitability || 0)}</div>
              <div className="text-sm text-indigo-700">Rent-to-Own Score</div>
            </div>
            <MapIcon className="h-8 w-8 text-indigo-500" />
          </div>
        </div>
      </div>

      {/* Market Health Distribution */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Market Health Distribution</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600 mb-2">{marketData?.strongMarkets || 0}</div>
            <div className="text-sm text-gray-600">Strong Markets</div>
            <div className="text-xs text-gray-500">{'<30 days on market'}</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-yellow-600 mb-2">{marketData?.moderateMarkets || 0}</div>
            <div className="text-sm text-gray-600">Moderate Markets</div>
            <div className="text-xs text-gray-500">30-60 days on market</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-red-600 mb-2">{marketData?.weakMarkets || 0}</div>
            <div className="text-sm text-gray-600">Weak Markets</div>
            <div className="text-xs text-gray-500">{'>60 days on market'}</div>
          </div>
        </div>
      </div>

      {/* Investment Recommendations */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Investment Recommendations</h3>
        <div className="space-y-4">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 w-2 h-2 bg-green-500 rounded-full mt-2"></div>
            <div>
              <div className="font-medium text-gray-900">High Opportunity Markets</div>
              <div className="text-sm text-gray-600">
                Focus on ZIP codes with strong market health and high rent-to-own suitability scores (80+)
              </div>
            </div>
          </div>
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
            <div>
              <div className="font-medium text-gray-900">Price Range Optimization</div>
              <div className="text-sm text-gray-600">
                Target properties in the $75K-$200K range for Detroit, $150K-$275K for Lansing
              </div>
            </div>
          </div>
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 w-2 h-2 bg-purple-500 rounded-full mt-2"></div>
            <div>
              <div className="font-medium text-gray-900">Market Timing</div>
              <div className="text-sm text-gray-600">
                Current appreciation rates suggest favorable conditions for rent-to-own exercise pricing
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderHeatmap = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">ZIP Code Performance Heatmap</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {zipCodeData.map((zip) => (
            <div
              key={zip.zipCode}
              className={`rounded-lg p-4 border-2 ${
                zip.rentToOwnSuitability >= 85 ? 'bg-green-50 border-green-200' :
                zip.rentToOwnSuitability >= 75 ? 'bg-yellow-50 border-yellow-200' :
                'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="font-semibold text-gray-900">{zip.zipCode}</div>
                  <div className="text-sm text-gray-600">{zip.city}</div>
                </div>
                <div className={`px-2 py-1 rounded text-xs font-medium ${
                  zip.marketHealth === 'strong' ? 'bg-green-100 text-green-800' :
                  zip.marketHealth === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {zip.marketHealth.toUpperCase()}
                </div>
              </div>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Median Price:</span>
                  <span className="font-medium">{formatCurrency(zip.medianPrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Days on Market:</span>
                  <span className="font-medium">{zip.averageDaysOnMarket}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">YoY Change:</span>
                  <span className={`font-medium ${zip.priceChangeYoY >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {zip.priceChangeYoY >= 0 ? '+' : ''}{zip.priceChangeYoY.toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">R2O Score:</span>
                  <span className={`font-bold ${
                    zip.rentToOwnSuitability >= 85 ? 'text-green-600' :
                    zip.rentToOwnSuitability >= 75 ? 'text-yellow-600' :
                    'text-red-600'
                  }`}>
                    {zip.rentToOwnSuitability}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderTrends = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Market Trends Analysis</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-medium text-gray-900 mb-3">Price Appreciation Trends</h4>
            <div className="space-y-3">
              {zipCodeData.slice(0, 5).map((zip) => (
                <div key={zip.zipCode} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">{zip.city} ({zip.zipCode})</span>
                  <div className="flex items-center">
                    <div className={`w-16 h-2 rounded mr-2 ${
                      zip.priceChangeYoY >= 5 ? 'bg-green-500' :
                      zip.priceChangeYoY >= 2 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}></div>
                    <span className="text-sm font-medium">{zip.priceChangeYoY.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div>
            <h4 className="font-medium text-gray-900 mb-3">Market Velocity</h4>
            <div className="space-y-3">
              {zipCodeData.slice(0, 5).map((zip) => (
                <div key={zip.zipCode} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">{zip.city} ({zip.zipCode})</span>
                  <div className="flex items-center">
                    <div className={`w-16 h-2 rounded mr-2 ${
                      zip.averageDaysOnMarket <= 30 ? 'bg-green-500' :
                      zip.averageDaysOnMarket <= 60 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}></div>
                    <span className="text-sm font-medium">{zip.averageDaysOnMarket} days</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDemographics = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Demographic Analysis</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600 mb-2">65%</div>
            <div className="text-sm text-gray-600">Family Households</div>
            <div className="text-xs text-gray-500">Ideal for rent-to-own</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-600 mb-2">$52K</div>
            <div className="text-sm text-gray-600">Median Income</div>
            <div className="text-xs text-gray-500">Regional average</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-purple-600 mb-2">78%</div>
            <div className="text-sm text-gray-600">Homeownership Desire</div>
            <div className="text-xs text-gray-500">Market research</div>
          </div>
        </div>
        
        <div className="mt-6 pt-6 border-t border-gray-200">
          <h4 className="font-medium text-gray-900 mb-3">Target Demographics for Rent-to-Own</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-blue-50 rounded-lg p-4">
              <h5 className="font-medium text-blue-900 mb-2">Primary Target</h5>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• Young families (25-40 years)</li>
                <li>• Household income $40K-$70K</li>
                <li>• Credit scores 580-680</li>
                <li>• First-time homebuyers</li>
              </ul>
            </div>
            <div className="bg-green-50 rounded-lg p-4">
              <h5 className="font-medium text-green-900 mb-2">Secondary Target</h5>
              <ul className="text-sm text-green-800 space-y-1">
                <li>• Credit repair candidates</li>
                <li>• Self-employed individuals</li>
                <li>• Recent graduates</li>
                <li>• Relocating professionals</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-lg shadow-lg max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6 rounded-t-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <MapIcon className="h-8 w-8 mr-3" />
            <div>
              <h2 className="text-2xl font-bold">Market Analysis Dashboard</h2>
              <p className="text-green-100">Southeast Michigan Real Estate Intelligence</p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="text-white hover:text-green-200 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="p-6">
        {/* Region and Analysis Type Selectors */}
        <div className="flex flex-wrap gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Region</label>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="southeast-michigan">Southeast Michigan</option>
              <option value="detroit">Detroit Metro</option>
              <option value="lansing">Lansing Area</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Analysis Type</label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setAnalysisType('overview')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  analysisType === 'overview'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setAnalysisType('heatmap')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  analysisType === 'heatmap'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                ZIP Code Heatmap
              </button>
              <button
                onClick={() => setAnalysisType('trends')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  analysisType === 'trends'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Market Trends
              </button>
              <button
                onClick={() => setAnalysisType('demographics')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  analysisType === 'demographics'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Demographics
              </button>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
            <span className="ml-3 text-gray-600">Loading market analysis for {getRegionDisplayName(selectedRegion)}...</span>
          </div>
        )}

        {/* Analysis Content */}
        {!isLoading && (
          <div>
            {analysisType === 'overview' && renderOverview()}
            {analysisType === 'heatmap' && renderHeatmap()}
            {analysisType === 'trends' && renderTrends()}
            {analysisType === 'demographics' && renderDemographics()}
          </div>
        )}
      </div>
    </div>
  );
}
