import React, { createContext, useReducer, useContext, useEffect, useState } from 'react';
import { getAllTransactions, getBalance, parseTransactions } from '../utils/algorand';

// Calculate relative time (e.g., "5 mins ago", "1d ago")
const timeAgo = (dateStr) => {
  const d = new Date(dateStr);
  const diffMs = new Date() - d;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${Math.max(1, diffMins)}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

// Pure computation function based strictly on LIVE Algorand transactions
const computeStateFromAlgorand = (parsedTxns, currentBalance) => {
  let income = 0;
  let expenses = 0;
  
  let incomeTrendAccumulator = 0;
  let expenseTrendAccumulator = 0;
  
  const history = {
    incomeTrend: [],
    expenseTrend: []
  };

  // parsedTxns are ordered newest first from algorand.js, we should process oldest first for trend
  const chronologicalTxs = [...parsedTxns].reverse();

  chronologicalTxs.forEach(tx => {
    // tx amount is already in ALGO cleanly mapped from parseTransactions
    if (tx.isReceiver) {
      income += tx.amount;
      incomeTrendAccumulator += tx.amount;
      history.incomeTrend.push(incomeTrendAccumulator);
    } 
    if (tx.isSender) {
      // If Sender AND Receiver (self-send), the logic above counts income. Here we count expense (which includes fee).
      const outflow = tx.amount + tx.fee;
      expenses += outflow;
      expenseTrendAccumulator += outflow;
      history.expenseTrend.push(expenseTrendAccumulator);
    }
  });

  const savings = income - expenses;
  // Per prompt requirements: replace mathematical balance with ACTUAL ALGO WALLET BALANCE
  const balance = currentBalance > 0 ? currentBalance : 0; 
  
  // Strict check: if no transactions exist, ensure exactly 0.00 fallback
  if (parsedTxns.length === 0) {
    income = 0;
    expenses = 0;
  }

  // Dashboard Format Mapping
  const formattedTransactions = parsedTxns.map(tx => ({
    id: tx.id,
    type: tx.isSender ? "sent" : "received",
    amount: tx.isSender ? tx.amount + tx.fee : tx.amount,
    time: timeAgo(tx.date)
  }));

  // AI Logic Insights Engine
  const insights = [];
  
  if (parsedTxns.length === 0) {
    insights.push({ text: "No recent activity", type: "info", icon: "💤" });
  } else {
    // Rule: If high outgoing transactions
    if (expenses > income) {
      insights.push({ text: "High spending detected", type: "warning", icon: "🚨" });
    }

    // Rule: If incoming transactions increase
    if (history.incomeTrend.length > 1) {
      const firstInc = history.incomeTrend[0];
      const lastInc = history.incomeTrend[history.incomeTrend.length - 1];
      if (lastInc > firstInc) {
        insights.push({ text: "Revenue increasing", type: "success", icon: "📈" });
      }
    }

    // Rule: High-value transaction detected (>50% of total flow)
    const totalFlow = income + expenses;
    if (totalFlow > 0) {
      const hasLarge = formattedTransactions.some(tx => tx.amount > (totalFlow * 0.5));
      if (hasLarge) {
        insights.push({ text: "High-value transaction alert", type: "info", icon: "💎" });
      }
    }
  }

  return {
    transactions: formattedTransactions,
    dashboard: { 
      income: income || 0, 
      expenses: expenses || 0, 
      balance: balance || 0, 
      savings: savings || 0 
    },
    history,
    insights,
    // Add empty upcoming payments since this is purely blockchain data and there is no native scheduled payment context
    upcomingPayments: []
  };
};

const initialState = {
  transactions: [],
  dashboard: { income: 0, expenses: 0, balance: 0, savings: 0 },
  history: { incomeTrend: [], expenseTrend: [] },
  insights: [],
  upcomingPayments: [],
  isLoading: false,
  isWalletConnected: false
};

const finchainReducer = (state, action) => {
  switch (action.type) {
    case 'SYNC_ALGORAND_DATA': {
      const { parsedTxns, currentBalance } = action.payload;
      return { 
        ...state, 
        ...computeStateFromAlgorand(parsedTxns, currentBalance),
        isLoading: false,
        isWalletConnected: true
      };
    }
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'DISCONNECT':
      return initialState;
    default:
      return state;
  }
};

export const FinChainContext = createContext();

export const FinChainProvider = ({ children, accountAddress }) => {
  const [state, dispatch] = useReducer(finchainReducer, initialState);

  useEffect(() => {
    let intervalId;

    const fetchBlockchainData = async () => {
      if (!accountAddress) {
        dispatch({ type: 'DISCONNECT' });
        return;
      }

      dispatch({ type: 'SET_LOADING', payload: true });
      try {
        const bal = await getBalance(accountAddress);
        const rawTxs = await getAllTransactions(accountAddress);
        const parsedTxs = parseTransactions(rawTxs, accountAddress);
        
        dispatch({ 
          type: 'SYNC_ALGORAND_DATA', 
          payload: { parsedTxns: parsedTxs, currentBalance: bal } 
        });
      } catch (error) {
        console.error("FinChain Engine: Failed to synchronize Algorand data", error);
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    };

    fetchBlockchainData();

    // Setup Continuous Data Polling
    if (accountAddress) {
      intervalId = setInterval(() => {
        // Silent background fetch
        getBalance(accountAddress).then(bal => {
          getAllTransactions(accountAddress).then(rawTxs => {
            const parsedTxs = parseTransactions(rawTxs, accountAddress);
            dispatch({ 
              type: 'SYNC_ALGORAND_DATA', 
              payload: { parsedTxns: parsedTxs, currentBalance: bal } 
            });
          });
        });
      }, 10000); // Poll every 10s
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [accountAddress]);

  return (
    <FinChainContext.Provider value={{ state, dispatch }}>
      {children}
    </FinChainContext.Provider>
  );
};

export const useFinChain = () => {
  return useContext(FinChainContext);
};
