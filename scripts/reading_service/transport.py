"""Bounded public HTTP transport with DNS pinning and per-hop SSRF checks."""
from __future__ import annotations

import http.client
import ipaddress
import socket
import ssl
from urllib.parse import urlsplit, urljoin

from scripts.intelligence.connectors.http import HttpResponse, HttpTransportError
from .catalog import load_catalog, safe_url

MAX_BODY = 3 * 1024 * 1024


def public_addresses(host: str, port: int) -> list:
    addresses = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    if not addresses or any(not ipaddress.ip_address(a[4][0]).is_global for a in addresses):
        raise ValueError("仅允许公网订阅地址")
    return addresses


class SafeTransport:
    def __init__(self, proxy_port: int | None = None, allow_partial: bool = False):
        # The fallback is deliberately loopback-only and never accepts a user-provided proxy URL.
        self.proxy_port=proxy_port
        self.allow_partial=allow_partial
        self.proxy_hosts={urlsplit(r['feed_url']).hostname for r in load_catalog() if r['selected']}
        self.proxy_hosts.update({'api2.openreview.net','huggingface.co','aclanthology.org','openaccess.thecvf.com'})
        self.proxy_hosts.add('api.github.com')

    def send(self, url: str, headers: dict, timeout: float) -> HttpResponse:
        for _ in range(5):
            safe_url(url)
            p = urlsplit(url)
            port = p.port or (443 if p.scheme == "https" else 80)
            if self.proxy_port:
                # A trusted laptop proxy may use Fake-IP DNS. Delegate resolution only for
                # explicitly reviewed catalog hosts, including every redirect hop.
                if p.hostname not in self.proxy_hosts:
                    raise ValueError('代理只允许已审核的订阅主机')
                addresses=[]
            else:
                addresses = public_addresses(p.hostname, port)
            connection = (http.client.HTTPSConnection(p.hostname, port, timeout=timeout, context=ssl.create_default_context())
                          if p.scheme == "https" else http.client.HTTPConnection(p.hostname, port, timeout=timeout))

            def connect_pinned(target, timeout=None, source_address=None, **kwargs):
                last = None
                for family, socktype, proto, _, sockaddr in addresses:
                    sock = socket.socket(family, socktype, proto)
                    sock.settimeout(timeout)
                    try:
                        sock.connect(sockaddr)
                        return sock
                    except OSError as exc:
                        last = exc
                        sock.close()
                raise last or OSError("connection failed")

            if not self.proxy_port:
                connection._create_connection = connect_pinned
            try:
                if self.proxy_port:
                    # CONNECT a reviewed hostname so local Fake-IP / domain routing works.
                    connection=http.client.HTTPConnection('127.0.0.1',self.proxy_port,timeout=timeout)
                    connection.set_tunnel(p.hostname,port)
                    connection.connect()
                    if p.scheme=='https':
                        connection.sock=ssl.create_default_context().wrap_socket(connection.sock,server_hostname=p.hostname)
                path = p.path or "/"
                if p.query:
                    path += "?" + p.query
                connection.request("GET", path, headers={**headers, "Host":p.netloc,"Accept-Encoding": "identity"})
                response = connection.getresponse()
                if response.status in {301, 302, 303, 307, 308}:
                    location = response.getheader("Location")
                    if not location:
                        raise ValueError("无效重定向")
                    url = urljoin(url, location)
                    continue
                body = response.read(MAX_BODY + 1)
                if len(body) > MAX_BODY:
                    if self.allow_partial and p.hostname in {'aclanthology.org','openaccess.thecvf.com'}:
                        body=body[:MAX_BODY]
                    else:
                        raise ValueError("订阅响应过大")
                return HttpResponse(response.status, dict(response.headers), body)
            except (OSError, TimeoutError, http.client.HTTPException):
                raise HttpTransportError("transport_other") from None
            finally:
                connection.close()
        raise ValueError("重定向次数过多")
