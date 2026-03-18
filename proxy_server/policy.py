from typing import Tuple

def determine_cache_policy(method: str, path: str) -> Tuple[bool, int]:
    """
    Determines if a request is cacheable and returns the TTL.
    Returns: (is_cacheable, ttl_in_seconds)
    """
    # Rule 1: Only cache GET requests
    if method.upper() != "GET":
        return False, 0
        
    # Rule 2: Do NOT cache /health
    if path == "/health":
        return False, 0
        
    # Rule 3: Specific TTLs for different endpoints
    if path == "/api/products":
        return True, 30
    elif path == "/api/news":
        return True, 15
        
    # Default: Do not cache unknown routes
    return False, 0
