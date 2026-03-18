import time
from collections import OrderedDict
from typing import Dict, Any, Optional

class CacheEntry:
    def __init__(self, value: Any, ttl: int):
        self.value = value
        self.created_at = time.time()
        self.expiry_time = self.created_at + ttl
        self.last_accessed = self.created_at

    def is_expired(self) -> bool:
        return time.time() > self.expiry_time

class ProxyCache:
    def __init__(self, max_size: int = 1000):
        # Using OrderedDict to prepare for LRU eviction if needed
        self.store: OrderedDict[str, CacheEntry] = OrderedDict()
        self.max_size = max_size

    def get(self, key: str) -> Optional[Any]:
        if key in self.store:
            entry = self.store[key]
            if not entry.is_expired():
                # Update last accessed time and move to end (for LRU)
                entry.last_accessed = time.time()
                self.store.move_to_end(key)
                return entry.value
            else:
                # Lazy eviction
                self.delete(key)
        return None

    def set(self, key: str, value: Any, ttl: int) -> None:
        # LRU eviction if at capacity
        if len(self.store) >= self.max_size and key not in self.store:
            self.store.popitem(last=False)
            
        self.store[key] = CacheEntry(value, ttl)
        self.store.move_to_end(key)

    def delete(self, key: str) -> None:
        if key in self.store:
            del self.store[key]
