import { useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useFinChain } from '../context/FinChainContext';
import './Dashboard.css';

const Dashboard = () => {
  const { state } = useFinChain();
  const { isWalletConnected, isLoading } = state;

  // 1. METRICS (Auto-calculated from context)
  const { balance, income, expenses, savings } = state.dashboard;

  // 2. CASH FLOW TREND (Auto-generated from transactions)
  const chartData = useMemo(() => {
    const inc = state.history.incomeTrend;
    const exp = state.history.expenseTrend;
    const length = Math.max(inc.length, exp.length);
    const formatted = [];
    for (let i = 0; i < length; i++) {
       formatted.push({ 
         name: `T${i+1}`,
         income: inc[i] || (i > 0 ? inc[inc.length-1] : 0),
         expense: exp[i] || (i > 0 ? exp[exp.length-1] : 0)
       });
    }
    return formatted;
  }, [state.history]);

  // 3. RECENT TRANSACTIONS (DYNAMIC)
  const recentTransactions = state.transactions;

  // 4. SMART INSIGHTS
  const insights = state.insights;

  // Render UI States
  if (!isWalletConnected) {
    return (
      <div className="page-container empty-container">
        <div className="empty-state-card card" style={{textAlign: 'center', padding: '4rem 1rem'}}>
          <span className="empty-icon" style={{fontSize: '3rem', display: 'block', marginBottom: '1rem'}}>🔌</span>
          <h2>Wallet Not Connected</h2>
          <p className="text-muted">Please connect your Pera Wallet to view your live financial dashboard.</p>
        </div>
      </div>
    );
  }

  if (isLoading && recentTransactions.length === 0) {
    return (
      <div className="dashboard loading-dashboard">
        <div className="finchain-header">
           <h2>Synchronizing with Algorand...</h2>
        </div>
        <div className="top-cards">
           {[...Array(4)].map((_, i) => (
             <div key={i} className="card skeleton-card" style={{height: '100px', background: 'var(--bg-color)', opacity: 0.5, animation: 'pulse 1.5s infinite'}}></div>
           ))}
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="finchain-header">
        <div className="greeting">
          <h1>Live Blockchain Overview 🌐</h1>
          <p>Powered by real-time Algorand indexing.</p>
        </div>
      </div>
      
      {/* 1. METRICS */}
      <div className="top-cards">
        <div className="card balance-card" style={{background: 'var(--gradient-main)'}}>
          <div className="card-lbl" style={{color: 'rgba(255,255,255,0.8)'}}>Live Balance</div>
          <div className="card-val" style={{color: 'white'}}>${balance.toFixed(2)}</div>
        </div>
        
        <div className="card stat-card">
          <div className="stat-header">
            <div className="card-icon income-icon" style={{background:'var(--success-light)', color:'var(--success)'}}>↗</div>
          </div>
          <div className="card-lbl">Total Received</div>
          <div className="card-val" style={{color:'var(--success)'}}>${income.toFixed(2)}</div>
        </div>

        <div className="card stat-card">
          <div className="stat-header">
            <div className="card-icon expense-icon" style={{background:'var(--danger-light)', color:'var(--danger)'}}>↘</div>
          </div>
          <div className="card-lbl">Total Sent</div>
          <div className="card-val" style={{color:'var(--danger)'}}>${expenses.toFixed(2)}</div>
        </div>

        <div className="card stat-card">
          <div className="stat-header">
             <div className="card-icon savings-icon" style={{background:'var(--primary-light)', color:'var(--primary)'}}>💰</div>
          </div>
          <div className="card-lbl">Net Savings</div>
          <div className="card-val">${savings.toFixed(2)}</div>
        </div>
      </div>

      <div className="middle-section">
        {/* 2. CASH FLOW TREND */}
        <div className="card cash-flow-panel">
          <div className="panel-header">
            <h3>On-Chain Flow</h3>
            <p>Accumulated volume over transactions</p>
          </div>
          <div className="cfr" style={{ width: '100%', height: 320 }}>
            {chartData.length > 0 ? (
              <ResponsiveContainer>
                <AreaChart data={chartData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cfInc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--success)" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="var(--success)" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="cfExp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--danger)" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="var(--danger)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" axisLine={false} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: 'var(--shadow-md)' }} />
                  <Area type="monotone" dataKey="income" stroke="var(--success)" strokeWidth={3} fillOpacity={1} fill="url(#cfInc)" animationDuration={500} />
                  <Area type="monotone" dataKey="expense" stroke="var(--danger)" strokeWidth={3} fillOpacity={1} fill="url(#cfExp)" animationDuration={500} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p style={{padding:'2rem', color:'var(--text-muted)'}}>No graph data derived yet. Awaiting transactions.</p>
            )}
          </div>
        </div>

        {/* 3. RECENT TRANSACTIONS */}
        <div className="card recent-tx-panel">
          <div className="panel-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <h3>Recent Activity</h3>
            {isLoading && <span style={{fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 'bold'}}>Polling...</span>}
          </div>
          <div className="recent-list">
            {recentTransactions.slice(0, 5).map((tx, idx) => (
              <div className="recent-item" key={tx.id || idx} style={{display:'flex', justifyContent:'space-between', padding:'1rem 0', borderBottom:'1px solid var(--border-color)'}}>
                <div style={{display:'flex', gap:'1rem', alignItems:'center'}}>
                  <div style={{fontSize:'1.5rem'}}>{tx.type === 'sent' ? '💸' : '💰'}</div>
                  <div>
                    <h4 style={{textTransform:'capitalize', fontSize:'1rem', marginBottom:'0.2rem'}}>{tx.type}</h4>
                    <span style={{color:'var(--text-muted)', fontSize:'0.85rem'}}>{tx.time}</span>
                  </div>
                </div>
                <div style={{fontWeight:'700', color: tx.type === 'sent' ? 'var(--danger)' : 'var(--success)'}}>
                  {tx.type === 'sent' ? '-' : '+'}${tx.amount.toFixed(4)}
                </div>
              </div>
            ))}
            {recentTransactions.length === 0 && <p style={{color:'var(--text-muted)'}}>No transactions found on-chain.</p>}
          </div>
        </div>
      </div>

      <div className="bottom-section" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginTop: '1.5rem'}}>
        {/* 4. SMART INSIGHTS */}
        <div className="card bottom-card smart-insights">
          <h3>AI Web3 Insights</h3>
          {insights.map((ins, i) => (
             <div key={i} className={`insight-item ${ins.type}`} style={{
                display: 'flex', gap: '1rem', alignItems: 'center', padding: '1rem',
                marginTop: '1rem', borderRadius: '12px',
                background: ins.type === 'danger' ? 'var(--danger-light)' : (ins.type === 'warning' ? 'var(--warning-light)' : (ins.type === 'success' ? 'var(--success-light)' : 'var(--primary-light)')),
                color: ins.type === 'danger' ? 'var(--danger)' : (ins.type === 'warning' ? 'var(--warning)' : (ins.type === 'success' ? 'var(--success)' : 'var(--primary)')),
                transition: 'all 0.3s ease'
             }}>
               <span style={{fontSize:'1.5rem'}}>{ins.icon}</span>
               <span style={{fontWeight:'600', fontSize:'0.9rem'}}>{ins.text}</span>
             </div>
          ))}
          {insights.length === 0 && <p style={{color:'var(--text-muted)'}}>No critical insights generated at this time.</p>}
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
