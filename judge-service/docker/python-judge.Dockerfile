# SIMULAR Hardened Hidden-Test Online Judge Worker Image
# Strictly separate from the interactive IDE sandbox image (UID 10002).
# Must run with:
#   --runtime=runsc --network=none --read-only --cap-drop=ALL
#   --security-opt=no-new-privileges:true --user=10002:10002
#   --pids-limit=16 --memory=128m --memory-swap=128m --cpus=1.0
#   --tmpfs /tmp:rw,noexec,nosuid,size=8m

FROM python:3.12-slim

RUN groupadd --gid 10002 judge \
 && useradd --uid 10002 --gid 10002 --no-create-home --shell /usr/sbin/nologin judge \
 && mkdir -p /judge \
 && chown 10002:10002 /judge \
 && chmod 0555 /judge

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONNOUSERSITE=1 \
    HOME=/tmp \
    PATH=/usr/local/bin:/usr/bin:/bin

WORKDIR /judge
USER 10002:10002

CMD ["python3", "-u", "-I", "/judge/runner.py"]
