# Smart Edge Caching Proxy

A high-performance caching reverse proxy built with Python and FastAPI. This project demonstrates core distributed systems concepts such as API proxying, in-memory TTL caching, cache hit/miss tracking, and request latency reduction.

## 🧱 Architecture Overview

1. **Origin Server**: A simulated backend service providing product and news APIs with artificial latency.
2. **Proxy Server**: The edge node. It intercepts requests, checks if they match cache policies, and delivers them from a local in-memory store if possible. Otherwise, it forwards the request to the origin, caches the result, and returns the response.

### Components
- `cache.py`: Provides quick TTL-based storage using an `OrderedDict` (LRU-ready structure).
- `policy.py`: Rules engine deciding what endpoints to cache and for how long.
- `metrics.py`: Singleton tracking hits, misses, latencies, and total request counts.
- `forwarder.py`: Handles HTTP translation and forwarding to the exact same URI on the Origin server.

## 🚀 Running the System

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Run the Origin Server
The origin server will run on `http://127.0.0.1:9000`.
Open a terminal and run:
```bash
cd origin_server
python app.py
```

### 3. Run the Proxy Server
The proxy server will run on `http://127.0.0.1:8000`.
Open a new terminal and run:
```bash
cd proxy_server
python app.py
```

## 🧪 Testing and Benchmarking

You can manually test using `curl` or a browser:
- Proxy API Endpoint: `http://127.0.0.1:8000/api/products` (First load: ~800ms [MISS], Second Load: ~5ms [HIT])
- Health Endpoint (Bypassed): `http://127.0.0.1:8000/health` (Always hits origin)
- Metrics Endpoint: `http://127.0.0.1:8000/proxy-metrics`

### Running the Automated Benchmark
We provide a Python script that makes multiple requests to clearly show cache improvement.

Open a third terminal and run:
```bash
cd tests
python benchmark.py
```

**Expected Output:**
```
Benchmarking proxy at http://127.0.0.1:8000 for /api/products
--------------------------------------------------
Request 1: 812.34 ms | Cache Status: MISS
Request 2: 4.56 ms | Cache Status: HIT
Request 3: 4.21 ms | Cache Status: HIT
Request 4: 4.30 ms | Cache Status: HIT
Request 5: 3.99 ms | Cache Status: HIT
--------------------------------------------------
Average cached response time (Reqs 2-5): 4.26 ms
```
