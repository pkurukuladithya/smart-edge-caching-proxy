import httpx
from fastapi import Request, Response
import logging

# Configure basic logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

async def forward_request(request: Request, client: httpx.AsyncClient, origin_url: str) -> Response:
    """
    Forwards the incoming request to the origin server.
    """
    target_url = f"{origin_url}{request.url.path}"
    if request.url.query:
        target_url += f"?{request.url.query}"
        
    logger.info(f"Forwarding request to origin: {target_url}")
        
    # Extract headers to forward (filtering out host and connection-specific headers)
    headers = {}
    for key, value in request.headers.items():
        if key.lower() not in ('host', 'connection', 'content-length'):
            headers[key] = value

    method = request.method
    body = await request.body()
    
    try:
        response = await client.request(
            method=method,
            url=target_url,
            headers=headers,
            content=body
        )
        
        # Prepare headers to return, excluding hop-by-hop headers
        response_headers = {}
        for key, value in response.headers.items():
            if key.lower() not in ('content-encoding', 'content-length', 'transfer-encoding', 'connection'):
                response_headers[key] = value
                
        return Response(
            content=response.content,
            status_code=response.status_code,
            headers=response_headers
        )
    except httpx.RequestError as exc:
        logger.error(f"Error forwarding request to {target_url}: {exc}")
        return Response(
            content=b'{"error": "Bad Gateway - Origin server unreachable"}',
            status_code=502,
            media_type="application/json"
        )
