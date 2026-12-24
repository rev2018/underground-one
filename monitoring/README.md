# Underground One – Server Monitoring Dashboard

A Python-based monitoring system integrated with the Underground One application and Jenkins CI/CD pipeline.

## Features

- Live CPU usage monitoring.
- RAM usage (used, free and total).
- Disk usage (used, free and total).
- Network traffic and transfer rates.
- Server uptime monitoring.
- Jenkins service status.
- Docker container status.
- Underground One application health checks.
- Flask-based monitoring dashboard.
- Automatic dashboard refresh every 5 seconds.
- Centralised event and deployment logging.
- Jenkins build and deployment monitoring.
- Failure detection and automatic rollback tracking.

## Technologies Used

- Python
- Flask
- psutil
- HTML, CSS and JavaScript
- Docker
- Jenkins
- JSON / JSONL

## Project Structure

```text
monitoring/
├── app.py
├── metrics.py
├── logger.py
├── requirements.txt
└── templates/
    └── index.html
```

## Setup Instructions

### 1. Navigate to the monitoring directory

```bash
cd monitoring
```

### 2. Create a virtual environment

```bash
python3 -m venv venv
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Start the monitoring dashboard

```bash
python app.py
```

### 5. Open the dashboard

Visit: http://localhost:5000

The dashboard monitors the local Ubuntu environment.

## Jenkins Integration

The monitoring system receives build and deployment events from the Jenkins pipeline through the Flask API endpoint:

`POST /api/events`

Events include build status, deployment status, health-check results, failures and rollback information.

## Logging

Monitoring and deployment events are stored in JSON Lines format, including timestamps, event types, descriptions, statuses and available error details.

## Failure and Rollback Monitoring

The Jenkins pipeline records deployment failures and rollback events. It also tracks the previous Docker image restored and verifies application health after recovery.

## Note

This monitoring setup currently runs in the Ubuntu WSL environment and monitors the local Jenkins, Docker and Underground One application environment.

## Dashboard Preview

The monitoring dashboard provides a live overview of system resources, infrastructure health and deployment activity.

### Sample Monitoring Snapshot

| Metric    | Value |
| CPU Usage | 20.4% |
| RAM Usage | 43.5% |
| Disk Usage | 0.9% |
| Server Uptime | 3h 20m |
| Jenkins | ACTIVE |
| Docker | RUNNING |
| Application | HEALTHY |

### Monitoring Capabilities
- Automatic refresh every 5 seconds.
- Live infrastructure health checks.
- Jenkins build and deployment tracking.
- Failure detection and rollback monitoring.
- Centralised event history.

*Note: The values above are an example snapshot from the local Ubuntu WSL environment, not live GitHub-hosted metrics.*


