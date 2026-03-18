from fastapi import FastAPI
import asyncio
from datetime import datetime

app = FastAPI(title="Origin Server")

@app.get("/health")
async def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}

@app.get("/api/products")
async def get_products():
    # Simulate backend latency
    await asyncio.sleep(0.8)
    return {
        "data": [
            {"id": 1, "name": "Laptop", "price": 999.99},
            {"id": 2, "name": "Smartphone", "price": 499.99}
        ],
        "generated_at": datetime.utcnow().isoformat(),
        "source": "origin"
    }

@app.get("/api/news")
async def get_news():
    # Simulate backend latency
    await asyncio.sleep(0.5)
    return {
        "articles": [
            {"title": "Tech Conference 2026", "content": "New innovations announced..."},
            {"title": "AI Breakthrough", "content": "New models are getting smarter..."}
        ],
        "generated_at": datetime.utcnow().isoformat(),
        "source": "origin"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="127.0.0.1", port=9000, reload=True)
