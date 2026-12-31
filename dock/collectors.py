"""Read CPU, GPU, memory, disk and network metrics on the PC."""

from __future__ import annotations

import subprocess
import time
from collections import deque

import psutil

HISTORY_LEN = 60

_NVIDIA_QUERY = (
    "name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,power.limit"
)


def _cpu_temp() -> float | None:
    try:
        sensors = psutil.sensors_temperatures()
    except (AttributeError, OSError):
        return None
    if not sensors:
        return None
    preferred = ("coretemp", "k10temp", "zenpower", "cpu_thermal", "cpu-thermal", "acpitz")
    chips = [sensors[name] for name in preferred if name in sensors] or list(sensors.values())
    values = []
    for entries in chips:
        for entry in entries:
            if entry.current is not None and entry.current > 0:
                values.append(float(entry.current))
    return round(max(values), 1) if values else None


def _gpu_info(name_cache: dict) -> dict | None:
    try:
        out = subprocess.run(
            [
                "nvidia-smi",
                f"--query-gpu={_NVIDIA_QUERY}",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=1.5,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    line = (out.stdout or "").strip().splitlines()
    if out.returncode != 0 or not line:
        return None
    parts = [p.strip() for p in line[0].split(",")]
    if len(parts) < 7:
        return None

    def num(text):
        try:
            return round(float(text), 1)
        except ValueError:
            return None

    used = num(parts[2])
    total = num(parts[3])
    return {
        "name": parts[0],
        "util": num(parts[1]),
        "mem_used_mb": used,
        "mem_total_mb": total,
        "mem_percent": round(used / total * 100, 1) if used is not None and total else None,
        "temp": num(parts[4]),
        "power": num(parts[5]),
        "power_limit": num(parts[6]),
    }


def _disks() -> list[dict]:
    result = []
    seen = set()
    try:
        parts = psutil.disk_partitions(all=False)
    except OSError:
        parts = []
    wanted = ("/", "/dados", "/games", "/home")
    for part in parts:
        mp = part.mountpoint
        if mp not in wanted or mp in seen:
            continue
        if part.fstype in ("tmpfs", "devtmpfs", "squashfs", "overlay", "vfat"):
            continue
        try:
            usage = psutil.disk_usage(mp)
        except OSError:
            continue
        seen.add(mp)
        result.append(
            {
                "mount": mp,
                "total_gb": round(usage.total / 1e9, 1),
                "used_gb": round(usage.used / 1e9, 1),
                "percent": round(usage.percent, 1),
            }
        )
    if not result:
        try:
            usage = psutil.disk_usage("/")
            result.append(
                {
                    "mount": "/",
                    "total_gb": round(usage.total / 1e9, 1),
                    "used_gb": round(usage.used / 1e9, 1),
                    "percent": round(usage.percent, 1),
                }
            )
        except OSError:
            pass
    return result[:4]


class Collector:
    """Keeps short history so a new screen shows graphs right away."""

    def __init__(self):
        self.history: dict[str, deque] = {
            "cpu": deque(maxlen=HISTORY_LEN),
            "ram": deque(maxlen=HISTORY_LEN),
            "gpu": deque(maxlen=HISTORY_LEN),
            "temp": deque(maxlen=HISTORY_LEN),
            "down": deque(maxlen=HISTORY_LEN),
            "up": deque(maxlen=HISTORY_LEN),
        }
        self._last_net = psutil.net_io_counters()
        self._last_net_time = time.monotonic()
        self._gpu_cache: dict = {}
        # First call primes psutil counters.
        psutil.cpu_percent(interval=None, percpu=True)
        self._cpu_freq_warned = False

    def sample(self) -> dict:
        now = time.monotonic()
        per_cpu = psutil.cpu_percent(interval=None, percpu=True)
        cpu_total = round(sum(per_cpu) / len(per_cpu), 1) if per_cpu else 0.0

        ram = psutil.virtual_memory()
        swap = psutil.swap_memory()

        freq_mhz = None
        try:
            freq = psutil.cpu_freq()
            if freq and freq.current:
                freq_mhz = round(freq.current, 0)
        except (AttributeError, OSError):
            freq_mhz = None

        temp = _cpu_temp()
        gpu = _gpu_info(self._gpu_cache)

        net = psutil.net_io_counters()
        dt = max(now - self._last_net_time, 0.001)
        down_bps = max(0.0, (net.bytes_recv - self._last_net.bytes_recv) / dt)
        up_bps = max(0.0, (net.bytes_sent - self._last_net.bytes_sent) / dt)
        self._last_net = net
        self._last_net_time = now

        try:
            load = [round(x, 2) for x in psutil.getloadavg()]
        except (AttributeError, OSError):
            load = None

        uptime = max(0, int(time.time() - psutil.boot_time()))

        self.history["cpu"].append(cpu_total)
        self.history["ram"].append(round(ram.percent, 1))
        self.history["gpu"].append(gpu["util"] if gpu and gpu["util"] is not None else 0.0)
        self.history["temp"].append(temp if temp is not None else 0.0)
        self.history["down"].append(round(down_bps / 1e6, 3))
        self.history["up"].append(round(up_bps / 1e6, 3))

        return {
            "cpu": {
                "percent": cpu_total,
                "per_core": [round(v, 1) for v in per_cpu],
                "cores": len(per_cpu),
                "temp": temp,
                "freq_mhz": freq_mhz,
                "load": load,
            },
            "ram": {
                "percent": round(ram.percent, 1),
                "used_gb": round(ram.used / 1e9, 1),
                "total_gb": round(ram.total / 1e9, 1),
                "swap_percent": round(swap.percent, 1),
            },
            "gpu": gpu,
            "disks": _disks(),
            "net": {
                "down_mbps": round(down_bps / 1e6, 2),
                "up_mbps": round(up_bps / 1e6, 2),
            },
            "uptime": uptime,
            "processes": len(psutil.pids()),
        }

    def history_snapshot(self) -> dict:
        return {key: list(values) for key, values in self.history.items()}
