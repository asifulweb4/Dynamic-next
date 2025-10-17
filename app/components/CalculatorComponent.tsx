'use client';

import { useState, useEffect } from 'react';
import { Property } from '../types/property';
import { useRentToOwn } from '../context/RentToOwnContext';
import { formatCurrency, formatNumber } from '../utils/format';
import { CalculatorIcon, ChartBarIcon, ArrowTrendingUpIcon } from '@heroicons/react/24/outline';

interface CalculatorComponentProps {
  property?: Property;
  onClose?: () => void;
}

interface CalculationInputs {
  purchasePrice: number;
  downPayment: number;
  interestRate: number;
  loanTerm: number;
  monthlyRent: number;
  propertyTaxes: number;
  insurance: number;
  maintenance: number;
  vacancy: number;
  propertyManagement: number;
}

interface RentToOwnInputs {
  optionFee: number;
  premiumRentPercentage: number;
  exercisePrice: number;
  termLength: number;
  exerciseProbability: number;
}

export default function CalculatorComponent({ property, onClose }: CalculatorComponentProps) {
  const { generateRentToOwnTerms, calculateSuitabilityScore } = useRentToOwn();
  const [calculationType, setCalculationType] = useState<'traditional' | 'rent-to-own' | 'comparative'>('traditional');
  
  // Traditional investment inputs
  const [inputs, setInputs] = useState<CalculationInputs>({
    purchasePrice: property?.financialData?.currentValue || property?.price || 150000,
    downPayment: 20,
    interestRate: 7.5,
    loanTerm: 30,
    monthlyRent: property?.financialData?.estimatedRent || property?.estimatedRent || 1500,
    propertyTaxes: 1.2,
    insurance: 0.5,
    maintenance: 1.0,
    vacancy: 5,
    propertyManagement: 8
  });

  // Rent-to-own specific inputs
  const [rentToOwnInputs, setRentToOwnInputs] = useState<RentToOwnInputs>({
    optionFee: 5,
    premiumRentPercentage: 15,
    exercisePrice: 0,
    termLength: 36,
    exerciseProbability: 70
  });

  // Auto-generate rent-to-own terms when property changes
  useEffect(() => {
    if (property) {
      const terms = generateRentToOwnTerms(property);
      setRentToOwnInputs(prev => ({
        ...prev,
        optionFee: (terms.optionFee / inputs.purchasePrice) * 100,
        premiumRentPercentage: ((terms.premiumRent - inputs.monthlyRent) / inputs.monthlyRent) * 100,
        exercisePrice: terms.exercisePrice
      }));
    }
  }, [property, generateRentToOwnTerms, inputs.purchasePrice, inputs.monthlyRent]);

  // Calculate traditional investment metrics
  const calculateTraditional = () => {
    const loanAmount = inputs.purchasePrice * (1 - inputs.downPayment / 100);
    const monthlyInterestRate = inputs.interestRate / 100 / 12;
    const numberOfPayments = inputs.loanTerm * 12;
    
    // Monthly mortgage payment
    const monthlyMortgage = loanAmount * 
      (monthlyInterestRate * Math.pow(1 + monthlyInterestRate, numberOfPayments)) /
      (Math.pow(1 + monthlyInterestRate, numberOfPayments) - 1);

    // Monthly expenses
    const monthlyPropertyTax = (inputs.purchasePrice * inputs.propertyTaxes / 100) / 12;
    const monthlyInsurance = (inputs.purchasePrice * inputs.insurance / 100) / 12;
    const monthlyMaintenance = (inputs.purchasePrice * inputs.maintenance / 100) / 12;
    const monthlyVacancy = inputs.monthlyRent * (inputs.vacancy / 100);
    const monthlyPropMgmt = inputs.monthlyRent * (inputs.propertyManagement / 100);

    const totalMonthlyExpenses = monthlyMortgage + monthlyPropertyTax + monthlyInsurance + 
                                monthlyMaintenance + monthlyVacancy + monthlyPropMgmt;

    const monthlyCashFlow = inputs.monthlyRent - totalMonthlyExpenses;
    const annualCashFlow = monthlyCashFlow * 12;
    const initialInvestment = inputs.purchasePrice * (inputs.downPayment / 100);
    const cashOnCashReturn = (annualCashFlow / initialInvestment) * 100;
    const capRate = ((inputs.monthlyRent * 12 - (totalMonthlyExpenses - monthlyMortgage) * 12) / inputs.purchasePrice) * 100;

    return {
      monthlyMortgage,
      monthlyPropertyTax,
      monthlyInsurance,
      monthlyMaintenance,
      monthlyVacancy,
      monthlyPropMgmt,
      totalMonthlyExpenses,
      monthlyCashFlow,
      annualCashFlow,
      initialInvestment,
      cashOnCashReturn,
      capRate
    };
  };

  // Calculate rent-to-own metrics
  const calculateRentToOwn = () => {
    const traditional = calculateTraditional();
    const optionFeeAmount = inputs.purchasePrice * (rentToOwnInputs.optionFee / 100);
    const premiumRent = inputs.monthlyRent * (1 + rentToOwnInputs.premiumRentPercentage / 100);
    const additionalMonthlyIncome = premiumRent - inputs.monthlyRent;
    
    // Scenario 1: Tenant exercises option
    const exercisedScenario = {
      totalOptionFee: optionFeeAmount,
      monthlyPremiumIncome: additionalMonthlyIncome * rentToOwnInputs.termLength,
      exerciseProfit: rentToOwnInputs.exercisePrice - inputs.purchasePrice,
      totalReturn: optionFeeAmount + (additionalMonthlyIncome * rentToOwnInputs.termLength) + 
                  (rentToOwnInputs.exercisePrice - inputs.purchasePrice)
    };

    // Scenario 2: Tenant doesn't exercise
    const notExercisedScenario = {
      totalOptionFee: optionFeeAmount,
      monthlyPremiumIncome: additionalMonthlyIncome * rentToOwnInputs.termLength,
      totalReturn: optionFeeAmount + (additionalMonthlyIncome * rentToOwnInputs.termLength)
    };

    // Weighted average based on exercise probability
    const weightedReturn = 
      (exercisedScenario.totalReturn * (rentToOwnInputs.exerciseProbability / 100)) +
      (notExercisedScenario.totalReturn * (1 - rentToOwnInputs.exerciseProbability / 100));

    const weightedROI = traditional.initialInvestment > 0
      ? (weightedReturn / traditional.initialInvestment) * 100
      : 0;

    return {
      premiumRent,
      additionalMonthlyIncome,
      exercisedScenario,
      notExercisedScenario,
      weightedReturn,
      weightedROI,
      traditional
    };
  };

  const traditionalResults = calculateTraditional();
  const rentToOwnResults = calculateRentToOwn();

  return (
    <div className="bg-white rounded-lg shadow-lg max-w-6xl mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6 rounded-t-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <CalculatorIcon className="h-8 w-8 mr-3" />
            <div>
              <h2 className="text-2xl font-bold">Investment Calculator</h2>
              <p className="text-blue-100">Traditional vs Rent-to-Own Analysis</p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="text-white hover:text-blue-200 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="p-6">
        {/* Calculator Type Selector */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setCalculationType('traditional')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              calculationType === 'traditional'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Traditional Rental
          </button>
          <button
            onClick={() => setCalculationType('rent-to-own')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              calculationType === 'rent-to-own'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Rent-to-Own
          </button>
          <button
            onClick={() => setCalculationType('comparative')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              calculationType === 'comparative'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Comparative Analysis
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Input Panel */}
          <div>
            <h3 className="text-xl font-semibold text-gray-900 mb-4">Property Details</h3>
            
            {/* Basic Property Inputs */}
            <div className="space-y-4 mb-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Price</label>
                  <input
                    type="number"
                    value={inputs.purchasePrice}
                    onChange={(e) => setInputs(prev => ({ ...prev, purchasePrice: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Down Payment (%)</label>
                  <input
                    type="number"
                    value={inputs.downPayment}
                    onChange={(e) => setInputs(prev => ({ ...prev, downPayment: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Interest Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={inputs.interestRate}
                    onChange={(e) => setInputs(prev => ({ ...prev, interestRate: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Loan Term (years)</label>
                  <input
                    type="number"
                    value={inputs.loanTerm}
                    onChange={(e) => setInputs(prev => ({ ...prev, loanTerm: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Monthly Rent</label>
                <input
                  type="number"
                  value={inputs.monthlyRent}
                  onChange={(e) => setInputs(prev => ({ ...prev, monthlyRent: Number(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Operating Expenses */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Property Taxes (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={inputs.propertyTaxes}
                    onChange={(e) => setInputs(prev => ({ ...prev, propertyTaxes: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Insurance (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={inputs.insurance}
                    onChange={(e) => setInputs(prev => ({ ...prev, insurance: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Maintenance (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={inputs.maintenance}
                    onChange={(e) => setInputs(prev => ({ ...prev, maintenance: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Vacancy (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={inputs.vacancy}
                    onChange={(e) => setInputs(prev => ({ ...prev, vacancy: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Rent-to-Own Specific Inputs */}
            {(calculationType === 'rent-to-own' || calculationType === 'comparative') && (
              <div>
                <h4 className="text-lg font-semibold text-gray-900 mb-4">Rent-to-Own Terms</h4>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Option Fee (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={rentToOwnInputs.optionFee}
                        onChange={(e) => setRentToOwnInputs(prev => ({ ...prev, optionFee: Number(e.target.value) }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Premium Rent (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={rentToOwnInputs.premiumRentPercentage}
                        onChange={(e) => setRentToOwnInputs(prev => ({ ...prev, premiumRentPercentage: Number(e.target.value) }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Exercise Price</label>
                      <input
                        type="number"
                        value={rentToOwnInputs.exercisePrice}
                        onChange={(e) => setRentToOwnInputs(prev => ({ ...prev, exercisePrice: Number(e.target.value) }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Term (months)</label>
                      <input
                        type="number"
                        value={rentToOwnInputs.termLength}
                        onChange={(e) => setRentToOwnInputs(prev => ({ ...prev, termLength: Number(e.target.value) }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Exercise Probability (%)</label>
                    <input
                      type="number"
                      value={rentToOwnInputs.exerciseProbability}
                      onChange={(e) => setRentToOwnInputs(prev => ({ ...prev, exerciseProbability: Number(e.target.value) }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Results Panel */}
          <div>
            <h3 className="text-xl font-semibold text-gray-900 mb-4">Analysis Results</h3>

            {calculationType === 'traditional' && (
              <div className="space-y-4">
                <div className="bg-blue-50 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-3">Traditional Rental Analysis</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Monthly Cash Flow:</span>
                      <span className={`font-semibold ${traditionalResults.monthlyCashFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(traditionalResults.monthlyCashFlow)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Annual Cash Flow:</span>
                      <span className={`font-semibold ${traditionalResults.annualCashFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(traditionalResults.annualCashFlow)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Cash-on-Cash Return:</span>
                      <span className="font-semibold text-blue-600">{traditionalResults.cashOnCashReturn.toFixed(2)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Cap Rate:</span>
                      <span className="font-semibold text-blue-600">{traditionalResults.capRate.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {calculationType === 'rent-to-own' && (
              <div className="space-y-4">
                <div className="bg-green-50 rounded-lg p-4">
                  <h4 className="font-semibold text-green-900 mb-3">Rent-to-Own Analysis</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Premium Monthly Rent:</span>
                      <span className="font-semibold text-green-600">{formatCurrency(rentToOwnResults.premiumRent)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Additional Monthly Income:</span>
                      <span className="font-semibold text-green-600">{formatCurrency(rentToOwnResults.additionalMonthlyIncome)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Option Fee:</span>
                      <span className="font-semibold text-green-600">{formatCurrency(inputs.purchasePrice * (rentToOwnInputs.optionFee / 100))}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Weighted ROI:</span>
                      <span className="font-semibold text-green-600">{rentToOwnResults.weightedROI.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h5 className="font-medium text-gray-900 mb-2">If Exercised ({rentToOwnInputs.exerciseProbability}%)</h5>
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span>Total Return:</span>
                        <span className="font-semibold">{formatCurrency(rentToOwnResults.exercisedScenario.totalReturn)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h5 className="font-medium text-gray-900 mb-2">If Not Exercised ({100 - rentToOwnInputs.exerciseProbability}%)</h5>
                    <div className="text-sm space-y-1">
                      <div className="flex justify-between">
                        <span>Total Return:</span>
                        <span className="font-semibold">{formatCurrency(rentToOwnResults.notExercisedScenario.totalReturn)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {calculationType === 'comparative' && (
              <div className="space-y-4">
                <div className="bg-blue-50 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                    <ChartBarIcon className="h-5 w-5 mr-2" />
                    Traditional vs Rent-to-Own
                  </h4>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Monthly Cash Flow:</span>
                      <div className="flex gap-4">
                        <span className="text-sm">
                          Traditional: <span className={`font-semibold ${traditionalResults.monthlyCashFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {formatCurrency(traditionalResults.monthlyCashFlow)}
                          </span>
                        </span>
                        <span className="text-sm">
                          Rent-to-Own: <span className="font-semibold text-green-600">
                            {formatCurrency(rentToOwnResults.additionalMonthlyIncome + traditionalResults.monthlyCashFlow)}
                          </span>
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">ROI Comparison:</span>
                      <div className="flex gap-4">
                        <span className="text-sm">
                          Traditional: <span className="font-semibold text-blue-600">{traditionalResults.cashOnCashReturn.toFixed(1)}%</span>
                        </span>
                        <span className="text-sm">
                          Rent-to-Own: <span className="font-semibold text-green-600">{rentToOwnResults.weightedROI.toFixed(1)}%</span>
                        </span>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-blue-200">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-900">Advantage:</span>
                        <span className={`font-bold ${rentToOwnResults.weightedROI > traditionalResults.cashOnCashReturn ? 'text-green-600' : 'text-blue-600'}`}>
                          {rentToOwnResults.weightedROI > traditionalResults.cashOnCashReturn ? 'Rent-to-Own' : 'Traditional'} 
                          (+{Math.abs(rentToOwnResults.weightedROI - traditionalResults.cashOnCashReturn).toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
