from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import httpx
import time
import logging
import os

from cache import ProxyCache
from policy import determine_cache_policy
from metrics import metrics
from forwarder import forward_request

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ProxyServer")

app = FastAPI(title="Smart Edge Caching Proxy")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Configuration
ORIGIN_URL = "http://127.0.0.1:9000"
cache = ProxyCache(max_size=1000)

# Create httpx client
# Note: httpx client is initialized outside dependency injection for simplicity
http_client = None

@app.on_event("startup")
async def startup_event():
    global http_client
    http_client = httpx.AsyncClient(timeout=10.0)

@app.on_event("shutdown")
async def shutdown_event():
    global http_client
    if http_client:
        await http_client.aclose()

@app.get("/proxy-metrics")
async def get_metrics():
    """Endpoint to view proxy performance metrics"""
    return JSONResponse(content=metrics.get_stats())

@app.delete("/proxy-cache")
async def clear_cache():
    """Endpoint to clear the proxy's in-memory cache"""
    cache.store.clear()
    return JSONResponse(content={"status": "success", "message": "Cache cleared"})

@app.get("/dashboard", include_in_schema=False)
async def dashboard_redirect():
    return RedirectResponse(url="/dashboard/index.html")

# Mount frontend dashboard MUST BE BEFORE catch-all
app.mount("/dashboard", StaticFiles(directory=os.path.join(os.path.dirname(__file__), "static"), html=True), name="static")

@app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"])
async def catch_all(request: Request, path: str):
    start_time = time.time()
    
    method = request.method
    req_path = request.url.path
    
    # 1. Determine cacheability
    is_cacheable, ttl = determine_cache_policy(method, req_path)
    
    # 2. Build Cache Key
    cache_key = f"{method}:{req_path}"
    if request.url.query:
        cache_key += f"?{request.url.query}"
        
    response = None
    
    if is_cacheable:
        # 3. Check Cache
        cached_response = cache.get(cache_key)
        if cached_response is not None:
            # Cache HIT
            logger.info(f"CACHE HIT: {cache_key}")
            metrics.record_hit()
            
            # Reconstruct response from cached data
            response = Response(
                content=cached_response["body"],
                status_code=cached_response["status_code"],
                headers=cached_response["headers"]
            )
            # Add cache status header
            response.headers["X-Cache"] = "HIT"
        else:
            # Cache MISS
            logger.info(f"CACHE MISS: {cache_key}")
            metrics.record_miss()
            metrics.record_origin_request()
            
            # Forward to origin
            response = await forward_request(request, http_client, ORIGIN_URL)
            
            # Store in cache if successful
            if response.status_code == 200:
                cache_data = {
                    "body": response.body,
                    "status_code": response.status_code,
                    "headers": dict(response.headers)
                }
                cache.set(cache_key, cache_data, ttl)
                logger.info(f"Stored in cache: {cache_key} (TTL: {ttl}s)")
                
            response.headers["X-Cache"] = "MISS"
    else:
        # Uncacheable request (e.g., POST, or /health)
        logger.info(f"UNCACHEABLE: {cache_key}")
        metrics.record_origin_request()
        metrics.total_requests += 1 
        
        response = await forward_request(request, http_client, ORIGIN_URL)
        response.headers["X-Cache"] = "BYPASS"
        
    # Record timing
    latency_ms = (time.time() - start_time) * 1000
    metrics.record_request_timing(latency_ms)
    
    # Add timing header
    response.headers["X-Proxy-Latency-Ms"] = str(round(latency_ms, 2))
    
    return response

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
