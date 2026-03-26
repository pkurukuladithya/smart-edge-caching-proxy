import React, { useState, useEffect } from 'react';
import './index.css';

const API_BASE = 'http://127.0.0.1:8000';

const PRESET_URLS = [
  { path: '/api/products', desc: 'Products (Cacheable, 10s TTL)' },
  { path: '/api/news', desc: 'News (Cacheable, Fast TTL)' },
  { path: '/health', desc: 'Health (Bypass Cache)' }
];

function App() {
  const [metrics, setMetrics] = useState({
    total_requests: 0,
    hits: 0,
    misses: 0,
    average_latency_ms: 0,
    hit_ratio: 0
  });
  
  const [testEndpoint, setTestEndpoint] = useState('/api/products');
  const [testResult, setTestResult] = useState(null);
  
  // Animation States: idle -> client-to-proxy -> processing -> proxy-to-origin -> origin-to-proxy -> proxy-to-client
  const [animState, setAnimState] = useState('idle');
  const [isHit, setIsHit] = useState(false);
  
  // Simulation Step Log
  const [simSteps, setSimSteps] = useState([]);

  const addStep = (msg) => {
    setSimSteps(prev => [...prev, msg]);
  };

  const fetchMetrics = async () => {
    try {
      const res = await fetch(`${API_BASE}/proxy-metrics`);
      const data = await res.json();
      setMetrics(data);
    } catch (err) {}
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 1500);
    return () => clearInterval(interval);
  }, []);

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  const handleClearCache = async () => {
    try {
      await fetch(`${API_BASE}/proxy-cache`, { method: 'DELETE' });
      addStep("🗑️ Cache cleared by user.");
      fetchMetrics();
    } catch (err) {
      console.error("Failed to clear cache", err);
    }
  };

  const handleTestRequest = async (e) => {
    if (e) e.preventDefault();
    if (!testEndpoint || animState !== 'idle') return;
    
    setTestResult(null);
    setIsHit(false);
    setSimSteps([]);
    
    // 1. Client to Proxy
    addStep(`🚀 [CLIENT] Initiating GET request for ${testEndpoint}...`);
    setAnimState('client-to-proxy');
    await sleep(600);
    
    // 2. Proxy processing (checking cache)
    addStep(`🛡️ [PROXY] Received request. Checking in-memory cache...`);
    setAnimState('processing');
    
    try {
      const targetUrl = testEndpoint.startsWith('http') 
        ? testEndpoint 
        : `${API_BASE}${testEndpoint.startsWith('/') ? '' : '/'}${testEndpoint}`;
        
      const start = performance.now();
      const res = await fetch(targetUrl);
      const end = performance.now();
      
      const cacheStatus = res.headers.get('x-cache') || 'UNKNOWN';
      const latency = res.headers.get('x-proxy-latency-ms') || (end - start).toFixed(2);
      
      const resultHit = cacheStatus === 'HIT';
      setIsHit(resultHit);
      
      await sleep(500); // Simulate processing time visually
      
      if (resultHit) {
        addStep(`✅ [PROXY] Cache HIT! Content found in cache.`);
        addStep(`📦 [PROXY] Returning cached response to client immediately.`);
        // Cache Hit! Packet flies immediately back to client
        setAnimState('proxy-to-client');
        await sleep(600);
      } else {
        if (cacheStatus === 'BYPASS') {
           addStep(`⚠️ [PROXY] Endpoint is strictly uncacheable (BYPASS policy).`);
        } else {
           addStep(`❌ [PROXY] Cache MISS! Content not found or expired.`);
        }
        addStep(`📡 [PROXY] Forwarding request to Origin Server...`);
        // Cache Miss! Packet goes to Origin Server
        setAnimState('proxy-to-origin');
        await sleep(600);
        
        addStep(`🗄️ [ORIGIN] Computing response... Sending data back to Proxy.`);
        // Origin processes and sends back to Proxy
        setAnimState('origin-to-proxy');
        await sleep(600);
        
        if (cacheStatus !== 'BYPASS') {
             addStep(`💾 [PROXY] Received response from Origin. Saving to Cache...`);
        }
        addStep(`📦 [PROXY] Returning response to client.`);
        // Proxy caches and sends back to Client
        setAnimState('proxy-to-client');
        await sleep(600);
      }
      
      addStep(`🎉 [CLIENT] Request completed in ${latency}ms.`);
      setAnimState('idle');
      setTestResult({
        status: cacheStatus,
        latency: parseFloat(latency),
        code: res.status
      });
      fetchMetrics();
      
    } catch (err) {
      console.error("Test request failed", err);
      addStep(`💥 [ERROR] Failed to execute request!`);
      setTestResult({ error: true });
      setAnimState('idle');
    }
  };

  return (
    <div className="app-container">
      <header>
        <h1>Smart Edge Proxy</h1>
        <p className="subtitle">Interactive Caching Visualizer</p>
      </header>

      <main>
        {/* INTERACTIVE VISUALIZER */}
        <section className="glass-panel visualizer-section">
          <div className="visualizer-header" style={{display: 'flex', justifyContent: 'space-between'}}>
            <div>
              <h2>Live Request Flow</h2>
              <p className="subtitle" style={{fontSize: '0.9rem'}}>Watch the journey of your HTTP request in real-time.</p>
            </div>
            <button 
                onClick={handleClearCache}
                disabled={animState !== 'idle'}
                style={{background: 'rgba(248, 113, 113, 0.2)', border: '1px solid var(--accent-red)', color: 'var(--accent-red)', padding: '0.5rem 1rem'}}
             >
                🗑️ Clear Cache
            </button>
          </div>

          <div className="network-diagram">
            
            {/* NODES */}
            <div className={`node client ${animState === 'idle' ? 'glow' : ''}`}>
              <div className="node-icon">💻</div>
              <div className="node-label">Client</div>
            </div>

            <div className="connection client-proxy"></div>

            <div className={`node proxy ${animState.includes('proxy') || animState === 'processing' ? 'glow-active' : ''}`}>
              <div className="node-icon">🛡️</div>
              <div className="node-label">Edge Proxy</div>
              
              <div className={`cache-box ${isHit && animState === 'processing' ? 'cache-hit-glow' : ''}`}>
                 🗄️ Cache memory
              </div>
            </div>

            <div className={`connection proxy-origin ${(animState === 'proxy-to-origin' || animState === 'origin-to-proxy') ? 'active-line' : ''}`}></div>

            <div className={`node origin ${animState.includes('origin') ? 'glow-active' : ''}`}>
              <div className="node-icon">🗄️</div>
              <div className="node-label">Origin Server</div>
            </div>

            {/* ANIMATED PACKET */}
            {animState !== 'idle' && (
              <div className={`packet packet-${animState} ${isHit ? 'packet-hit' : ''}`}></div>
            )}
          </div>

          {/* SIMULATOR CONTROLS */}
          <div style={{marginTop: '2rem', display: 'flex', gap: '1rem', flexDirection: 'column'}}>
             <div className="preset-buttons" style={{display: 'flex', gap: '0.5rem', flexWrap: 'wrap'}}>
                {PRESET_URLS.map(preset => (
                    <button 
                        key={preset.path}
                        className={`preset-btn ${testEndpoint === preset.path ? 'active' : ''}`}
                        onClick={() => setTestEndpoint(preset.path)}
                        disabled={animState !== 'idle'}
                    >
                        {preset.path}
                    </button>
                ))}
             </div>
             
            <form onSubmit={handleTestRequest} className="input-group">
                <input 
                type="text" 
                value={testEndpoint}
                onChange={(e) => setTestEndpoint(e.target.value)}
                placeholder="e.g. /api/products"
                disabled={animState !== 'idle'}
                />
                <button type="submit" disabled={animState !== 'idle'}>
                {animState === 'idle' ? 'Send Request' : 'Simulating Flow...'}
                </button>
            </form>
          </div>
          
          {/* SIMULATION LOG WINDOW */}
          {simSteps.length > 0 && (
              <div className="simulation-log glass-panel" style={{marginTop: '1.5rem', padding: '1rem', background: 'rgba(0,0,0,0.3)'}}>
                  <h3 style={{fontSize: '1rem', marginBottom: '0.5rem', color: 'var(--accent-cyan)'}}>Real-time Simulation Log</h3>
                  <ul style={{listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)'}}>
                      {simSteps.map((step, idx) => (
                          <li key={idx} className="log-entry" style={{animation: 'slideUp 0.3s ease-out'}}>{step}</li>
                      ))}
                  </ul>
              </div>
          )}

        </section>

        {/* METRICS DASHBOARD */}
        <section className="dashboard-grid" style={{marginTop: '2rem'}}>
          <div className="glass-panel stat-card hit-ratio">
            <div className="stat-value">{(metrics.hit_ratio * 100).toFixed(1)}%</div>
            <div className="stat-label">Hit Ratio</div>
          </div>
          <div className="glass-panel stat-card hits">
            <div className="stat-value">{metrics.hits}</div>
            <div className="stat-label">Cache Hits</div>
          </div>
          <div className="glass-panel stat-card misses">
            <div className="stat-value">{metrics.misses}</div>
            <div className="stat-label">Cache Misses</div>
          </div>
          <div className="glass-panel stat-card">
            <div className="stat-value">{metrics.average_latency_ms ? metrics.average_latency_ms.toFixed(2) : '0.00'}<span style={{fontSize: '1.2rem', marginLeft: '4px'}}>ms</span></div>
            <div className="stat-label">Avg Latency</div>
          </div>
        </section>

        {/* RESULTS */}
        {testResult && !testResult.error && animState === 'idle' && (
          <div className="result-card">
            <div className="result-stat">
              <span className="result-label">Status Code</span>
              <span className="result-val">{testResult.code}</span>
            </div>
            <div className="result-stat">
              <span className="result-label">Proxy Latency</span>
              <span className="result-val">{testResult.latency} ms</span>
            </div>
            <div className="result-stat">
              <span className="result-label">Cache Status</span>
              <span className={`result-val badge-${testResult.status.toLowerCase()}`}>
                {testResult.status}
              </span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
