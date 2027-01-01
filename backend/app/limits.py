"""How many requests one address may send. It keeps one person or a robot from filling the database
with accounts, guessing passwords and using up the free hours of the cloud.

The counters live in memory: the app runs as one process. Several would need a shared place."""

import time
from collections import Counter
from collections.abc import Callable
from ipaddress import IPv6Address, ip_address
from typing import NamedTuple

from fastapi import Request

# Nothing in the app sends more: the longest draft is several times shorter.
LARGEST_BODY = 200_000


class Limit(NamedTuple):
    name: str
    allowed: int
    seconds: int


# A screen needs about ten requests, and people in one house or one mobile network share an address.
EVERYTHING = Limit("everything", 600, 60)
PASSWORDS = Limit("passwords", 40, 15 * 60)
NEW_ACCOUNTS = Limit("new accounts", 10, 60 * 60)

# These come by themselves, without any password.
_QUIET = {"/api/auth/refresh", "/api/auth/sign-out"}


def limits_of(method: str, path: str) -> list[Limit]:
    limits = [EVERYTHING]
    if path.startswith("/api/auth/") and path not in _QUIET:
        limits.append(PASSWORDS)
    if method == "POST" and path == "/api/auth/sign-up":
        limits.append(NEW_ACCOUNTS)
    return limits


class Limiter:
    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        # For every limit: which window of time it is and how many requests each address has sent.
        self._windows: dict[str, tuple[int, Counter[str]]] = {}

    def wait(self, address: str, limits: list[Limit]) -> int | None:
        """Seconds to wait, or None: go on. Called on the event loop only, so no lock."""
        now = self._clock()
        waits = []
        for limit in limits:
            window = int(now // limit.seconds)
            current, counts = self._windows.get(limit.name, (window, Counter()))
            if current != window:
                # The old counters go at once, so the memory does not grow.
                counts = Counter()
            counts[address] += 1
            self._windows[limit.name] = (window, counts)
            if counts[address] > limit.allowed:
                waits.append(int((window + 1) * limit.seconds - now) + 1)
        return max(waits, default=None)


def address_of(request: Request, is_behind_proxy: bool) -> str:
    """Behind the proxy of the cloud, the last address in the header is the one the proxy saw.
    Everything before it was written by the visitor, who may write anything."""
    address = request.client.host if request.client else ""
    if is_behind_proxy:
        address = request.headers.get("x-forwarded-for", address).rsplit(",", 1)[-1].strip()
    try:
        read = ip_address(address)
    except ValueError:
        return "unknown"
    if isinstance(read, IPv6Address) and read.ipv4_mapped is None:
        # One home gets this many IPv6 addresses at once, so they count as one.
        return str(IPv6Address(int(read) >> 64 << 64))
    return str(read)


def is_body_too_large(request: Request) -> bool:
    length = request.headers.get("content-length")
    if length is None:
        # Sent in pieces, without saying how much there will be. A browser never does so here.
        return "transfer-encoding" in request.headers
    return not length.isdigit() or int(length) > LARGEST_BODY
