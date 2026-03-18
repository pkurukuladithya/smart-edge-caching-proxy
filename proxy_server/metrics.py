from typing import Dict, Any

class MetricsCollector:
    def __init__(self):
        self.total_requests = 0
        self.cache_hits = 0
        self.cache_misses = 0
        self.origin_requests = 0
        self.total_latency_ms = 0.0

    def record_request_timing(self, latency_ms: float):
        self.total_latency_ms += latency_ms

    def record_hit(self):
        self.total_requests += 1
        self.cache_hits += 1

    def record_miss(self):
        self.total_requests += 1
        self.cache_misses += 1

    def record_origin_request(self):
        self.origin_requests += 1

    def get_stats(self) -> Dict[str, Any]:
        avg_latency = self.total_latency_ms / self.total_requests if self.total_requests > 0 else 0
        
        hit_ratio = 0
        if self.total_requests > 0:
            hit_ratio = (self.cache_hits / self.total_requests) * 100
            
        return {
            "total_requests": self.total_requests,
            "cache_hits": self.cache_hits,
            "cache_misses": self.cache_misses,
            "hit_ratio_percent": round(hit_ratio, 2),
            "origin_requests": self.origin_requests,
            "average_latency_ms": round(avg_latency, 2)
        }

# Global singleton for metrics
metrics = MetricsCollector()
