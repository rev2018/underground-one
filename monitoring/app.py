from flask import Flask, jsonify, render_template, request
from metrics import get_metrics
from logger import log_event, get_recent_logs
import time

app = Flask(__name__)

previous_status = {}
last_warning_time = {}
WARNING_INTERVAL = 300


def record_event_if_changed(key, value, event_type, description, success_value):
    old_value = previous_status.get(key)

    if old_value != value:
        status = "SUCCESS" if value == success_value else "FAILED"

        log_event(
            event_type,
            description,
            status,
            error=None if status == "SUCCESS" else f"Current status: {value}"
        )

        previous_status[key] = value


def check_resource_warnings(data):
    resources = {
        "CPU": data["cpu_percent"],
        "RAM": data["ram"]["percent"],
        "DISK": data["disk"]["percent"]
    }

    current_time = time.time()

    for name, usage in resources.items():
        if usage >= 90:
            last_time = last_warning_time.get(name, 0)

            if current_time - last_time >= WARNING_INTERVAL:
                log_event(
                    "RESOURCE_WARNING",
                    f"{name} usage is high: {usage}%",
                    "WARNING"
                )

                last_warning_time[name] = current_time


@app.route("/")
def dashboard():
    return render_template("index.html")


@app.route("/api/metrics")
def metrics():
    data = get_metrics()

    record_event_if_changed(
        "jenkins",
        data["jenkins_status"],
        "JENKINS",
        f"Jenkins service status changed to {data['jenkins_status']}",
        "active"
    )

    record_event_if_changed(
        "docker",
        data["docker_container_status"],
        "DOCKER",
        f"Underground One container status changed to {data['docker_container_status']}",
        "running"
    )

    record_event_if_changed(
        "application",
        data["application_status"],
        "APPLICATION",
        f"Underground One application status changed to {data['application_status']}",
        "healthy"
    )

    check_resource_warnings(data)

    return jsonify(data)


@app.route("/api/logs")
def logs():
    return jsonify(get_recent_logs(100))


@app.route("/api/events", methods=["POST"])
def receive_event():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid JSON event"}), 400

    event_type = data.get("event_type")
    description = data.get("description")
    status = data.get("status")

    if not all(
        isinstance(value, str) and value.strip()
        for value in [event_type, description, status]
    ):
        return jsonify({
            "error": "event_type, description and status are required"
        }), 400

    event = log_event(
        event_type=event_type,
        description=description,
        status=status,
        error=data.get("error"),
        details=data.get("details")
    )

    return jsonify({
        "message": "Event recorded",
        "event": event
    }), 201


log_event(
    "SYSTEM",
    "Monitoring dashboard started",
    "SUCCESS"
)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
