const PROXY_URL = 'http://127.0.0.1:8000';

// Format numbers
function formatNumber(num) {
    return new Intl.NumberFormat('en-US').format(num);
}

// Fetch metrics every 2 seconds
async function fetchMetrics() {
    try {
        const response = await fetch(`${PROXY_URL}/proxy-metrics`);
        const data = await response.json();
        
        // Ensure accurate updates with animations for changes
        updateMetric('total-requests', formatNumber(data.total_requests));
        updateMetric('cache-hits', formatNumber(data.cache_hits));
        updateMetric('cache-misses', formatNumber(data.cache_misses));
        updateMetric('hit-ratio', `${data.hit_ratio_percent}%`);
        updateMetric('avg-latency', `${data.average_latency_ms} ms`);
    } catch (error) {
        console.error('Error fetching metrics:', error);
    }
}

function updateMetric(id, value) {
    const el = document.getElementById(id);
    if (el.innerText !== value) {
        el.innerText = value;
        // Trigger generic brief pulse animation on change
        el.style.transform = 'scale(1.1)';
        el.style.color = 'var(--primary)';
        setTimeout(() => {
            el.style.transform = 'scale(1)';
            el.style.color = '#fff';
        }, 200);
    }
}

// Run benchmark interactive tool
async function runBenchmark(endpoint) {
    const resultsBody = document.getElementById('results-body');
    const buttons = document.querySelectorAll('.action-buttons button');
    
    // Disable inputs
    buttons.forEach(b => b.disabled = true);
    
    // Clear initial state if it says "No benchmark data"
    if (resultsBody.querySelector('.empty-state')) {
        resultsBody.innerHTML = '';
    }

    const testId = Date.now(); // unique ID for class animation stagger if needed
    
    for (let i = 1; i <= 5; i++) {
        const startTime = performance.now();
        let cacheStatus = "UNKNOWN";
        
        try {
            // Using a unique timestamp query param ensures the browser doesn't cache it, 
            // but we MUST NOT do this because we want to test our backend Proxy cache. 
            // So we explicitly use cache: 'no-store' in fetch headers to bypass BROWSER cache
            const response = await fetch(`${PROXY_URL}${endpoint}`, {
                cache: 'no-store'
            });
            
            // Wait for body parsing just to simulate real usage
            await response.json();
            
            const endTime = performance.now();
            let latencyMs = endTime - startTime;
            
            // X-Cache header should be read if exposed. CORS might block reading custom headers
            // if not explicitly exposed, but since we are on same origin it shouldn't be an issue
            // However, latency gives it away clearly.
            cacheStatus = response.headers.get("x-cache") || (latencyMs < 50 ? "HIT" : "MISS");
            
            addResultRow(i, endpoint, latencyMs, cacheStatus);
            
            // Tiny delay between requests to visualize sequential pacing
            await new Promise(resolve => setTimeout(resolve, 300));
            
        } catch (error) {
            console.error('Benchmark request failed:', error);
            addResultRow(i, endpoint, 0, "ERROR");
        }
    }
    
    // Force a metrics update immediately after benchmark
    fetchMetrics();
    
    // Re-enable inputs
    buttons.forEach(b => b.disabled = false);
}

function addResultRow(reqNum, endpoint, latency, status) {
    const resultsBody = document.getElementById('results-body');
    const isHit = status === "HIT";
    
    // Normalize bar width (1000ms = 100%)
    const maxLatency = 1000; 
    let percentage = (latency / maxLatency) * 100;
    if (percentage > 100) percentage = 100;
    if (percentage < 1 && latency > 0) percentage = 1; // min visual width
    
    const row = document.createElement('div');
    row.className = 'result-row';
    
    row.innerHTML = `
        <div style="font-weight:600">Req ${reqNum}</div>
        <div>${latency.toFixed(1)} ms</div>
        <div><span class="badge ${isHit ? 'hit' : 'miss'}">${status}</span></div>
        <div class="visual-bar-container">
            <div class="visual-bar ${isHit ? 'bar-hit' : 'bar-miss'}" style="width: 0%"></div>
        </div>
    `;
    
    resultsBody.appendChild(row);
    
    // Auto scroll
    const container = document.querySelector('.results-container');
    container.scrollTop = container.scrollHeight;
    
    // Animate bar width
    setTimeout(() => {
        const bar = row.querySelector('.visual-bar');
        bar.style.width = `${percentage}%`;
    }, 50);
}

function clearResults() {
    document.getElementById('results-body').innerHTML = '<div class="empty-state">No benchmark data yet. Click a test button above.</div>';
}

// Start polling
setInterval(fetchMetrics, 2000);
fetchMetrics();
