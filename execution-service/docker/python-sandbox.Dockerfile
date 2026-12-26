# SIMULAR Hardened Disposable Python 3.12 Sandbox Image
# Run strictly with:
#   --network=none --read-only --cap-drop=ALL --security-opt=no-new-privileges:true
#   --user=10001:10001 --pids-limit=32 --memory=128m --cpus=1.0
#   --tmpfs /tmp:rw,noexec,nosuid,size=16m
#   Prefer --runtime=runsc (gVisor) on production Linux hosts.

FROM python:3.12-slim

RUN groupadd --gid 10001 sandbox \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin sandbox \
 && mkdir -p /workspace \
 && chown 10001:10001 /workspace \
 && chmod 0555 /workspace

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONNOUSERSITE=1 \
    HOME=/tmp \
    PATH=/usr/local/bin:/usr/bin:/bin

WORKDIR /workspace
USER 10001:10001

CMD ["python3", "-u", "-I", "/workspace/main.py"]
