import psutil
import socket
import time
import subprocess
import urllib.request
from datetime import datetime

BOOT_TIME = psutil.boot_time()

previous_network = psutil.net_io_counters()
previous_network_time = time.monotonic()


def get_network_rates():
    global previous_network, previous_network_time

    current_network = psutil.net_io_counters()
    current_time = time.monotonic()

    elapsed = current_time - previous_network_time

    if elapsed > 0:
        sent_rate = max(
            0,
            current_network.bytes_sent - previous_network.bytes_sent
        ) / elapsed / (1024 ** 2)

        received_rate = max(
            0,
            current_network.bytes_recv - previous_network.bytes_recv
        ) / elapsed / (1024 ** 2)
    else:
        sent_rate = 0
        received_rate = 0

    previous_network = current_network
    previous_network_time = current_time

    return {
        "bytes_sent": current_network.bytes_sent,
        "bytes_received": current_network.bytes_recv,
        "sent_rate_mb_s": round(sent_rate, 3),
        "received_rate_mb_s": round(received_rate, 3)
    }


def check_jenkins():
    try:
        result = subprocess.run(
            ["systemctl", "is-active", "jenkins"],
            capture_output=True,
            text=True,
            timeout=5
        )
        return result.stdout.strip()

    except Exception:
        return "unknown"


def check_docker_container():
    try:
        result = subprocess.run(
            [
                "docker", "inspect",
                "--format={{.State.Status}}",
                "underground-one-container"
            ],
            capture_output=True,
            text=True,
            timeout=5
        )

        if result.returncode == 0:
            return result.stdout.strip()

        return "not found"

    except Exception:
        return "unknown"


def check_application():
    try:
        response = urllib.request.urlopen(
            "http://localhost:8080/",
            timeout=5
        )

        return "healthy" if response.status == 200 else "unhealthy"

    except Exception:
        return "unhealthy"


def get_metrics():
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage("/")

    uptime_seconds = time.time() - BOOT_TIME

    return {
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "hostname": socket.gethostname(),

        "cpu_percent": psutil.cpu_percent(interval=1),

        "ram": {
            "total": round(memory.total / (1024 ** 3), 2),
            "used": round(memory.used / (1024 ** 3), 2),
            "free": round(memory.available / (1024 ** 3), 2),
            "percent": memory.percent
        },

        "disk": {
            "total": round(disk.total / (1024 ** 3), 2),
            "used": round(disk.used / (1024 ** 3), 2),
            "free": round(disk.free / (1024 ** 3), 2),
            "percent": disk.percent
        },

        "network": get_network_rates(),

        "uptime_seconds": round(uptime_seconds, 2),

        "jenkins_status": check_jenkins(),

        "docker_container_status": check_docker_container(),

        "application_status": check_application()
    }
