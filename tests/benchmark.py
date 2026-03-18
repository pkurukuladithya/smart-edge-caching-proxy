import httpx
import time
import sys

PROXY_URL = "http://127.0.0.1:8000"
TARGET_ENDPOINT = "/api/products"
ITERATIONS = 5

def run_benchmark():
    print(f"Benchmarking proxy at {PROXY_URL} for {TARGET_ENDPOINT}")
    print("-" * 50)
    
    with httpx.Client() as client:
        # Check if proxy is up
        try:
            client.get(f"{PROXY_URL}/health", timeout=2.0)
        except httpx.RequestError:
            print("Error: Could not connect to proxy. Make sure it's running on port 8000.")
            print("Also, make sure the origin server is running on port 9000.")
            sys.exit(1)
            
        total_time = 0
        
        for i in range(1, ITERATIONS + 1):
            start = time.time()
            response = client.get(f"{PROXY_URL}{TARGET_ENDPOINT}")
            end = time.time()
            
            latency_ms = (end - start) * 1000
            cache_status = response.headers.get("X-Cache", "UNKNOWN")
            
            if i > 1:
                total_time += latency_ms
                
            print(f"Request {i}: {latency_ms:.2f} ms | Cache Status: {cache_status}")
            
            # Wait a tiny bit between requests to ensure ordering
            time.sleep(0.1)
            
        print("-" * 50)
        if ITERATIONS > 1:
            avg_cached_time = total_time / (ITERATIONS - 1)
            print(f"Average cached response time (Reqs 2-{ITERATIONS}): {avg_cached_time:.2f} ms")
            
        # Get metrics
        print("\nFetching Proxy Metrics:")
        metrics_response = client.get(f"{PROXY_URL}/proxy-metrics")
        if metrics_response.status_code == 200:
            import json
            print(json.dumps(metrics_response.json(), indent=2))

if __name__ == "__main__":
    run_benchmark()
